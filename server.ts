import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { SERVER_CONFIG, ensureProtectedStorageDirs } from './server/config.ts';
import { closeDb, getDb } from './server/db/database.ts';
import { recoverInterruptedRunsOnStartup } from './server/jobs/jobOrchestrator.ts';
import { createApiRouter } from './server/api/routes.ts';
import { logEvent } from './server/logger.ts';
import { redactSecrets } from './server/security/secretRedactor.ts';
import { isAuthEnabled, purgeExpiredSessions, userForToken } from './server/auth/authService.ts';
import { pruneFileAnalysisCache } from './server/analysis/analysisCache.ts';

declare module 'express-serve-static-core' {
  interface Request {
    requestId?: string;
  }
}

async function bootstrap() {
  if (SERVER_CONFIG.host !== '127.0.0.1') throw Error('Only private loopback deployment supported');
  ensureProtectedStorageDirs();
  const db = getDb();
  recoverInterruptedRunsOnStartup(db);
  purgeExpiredSessions(db);
  const prunedCache = pruneFileAnalysisCache(db);
  if (prunedCache) logEvent({ level: 'info', event: 'file_analysis_cache_pruned', detail: `${prunedCache} expired entry/entries removed` });

  // A rejected promise or thrown exception outside a request handler must be
  // logged (redacted) and end the process cleanly, never leave it half alive.
  process.on('unhandledRejection', (reason) => {
    logEvent({ level: 'error', event: 'unhandled_rejection', detail: redactSecrets(reason instanceof Error ? reason.message : String(reason), 'process').redactedText.slice(0, 300) });
  });
  process.on('uncaughtException', (cause) => {
    logEvent({ level: 'error', event: 'uncaught_exception', detail: redactSecrets(cause.message, 'process').redactedText.slice(0, 300) });
    closeDb();
    process.exit(1);
  });

  const app = express();
  app.disable('x-powered-by');
  let reset = 0, requests = 0, writes = 0;
  app.use((req,res,next)=>{
    const host=req.get('host');
    const origin=req.get('origin');
    if (!['localhost','127.0.0.1'].some(h=>host===h+':'+SERVER_CONFIG.port) ||
        (origin && origin!=='http://'+host) || req.get('sec-fetch-site')==='cross-site') {
      res.status(403).json({error:'Local same-origin requests only'}); return;
    }
    if (req.path.toLowerCase().startsWith('/api')) {
      res.set('Cache-Control','no-store');
      if(Date.now()>=reset){reset=Date.now()+60000;requests=writes=0}
      if(++requests>900 || (req.method!=='GET' && ++writes>60)){
        res.set('Retry-After',String(Math.ceil((reset-Date.now())/1000))).status(429).json({error:'Local request limit exceeded'});return;
      }
    }
    next();
  });
  app.use((_req,res,next)=>{
    res.set('X-Frame-Options','DENY');
    res.set('Cross-Origin-Resource-Policy','same-origin');
    next();
  });
  app.use(express.json({ limit: '2mb' }));
  // A malformed JSON body is a client error, not a server fault.
  app.use((cause: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (cause instanceof SyntaxError && 'body' in cause) {
      res.status(400).json({ error: 'Malformed JSON body.' });
      return;
    }
    next(cause);
  });

  // Basic security headers + M04 Request ID correlation + HTTP lifecycle logging
  app.use((req, res, next) => {
    const incomingId = String(req.get('x-request-id') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
    const requestId = incomingId || `req_${crypto.randomBytes(6).toString('hex')}`;
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (SERVER_CONFIG.isProduction) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self'",
      );
    }

    const start = Date.now();
    res.on('finish', () => {
      // Avoid noisy high-frequency status polling logs unless errored
      const isPollingGet = req.method === 'GET' && /^\/api\/analyses\/[^/]+$/.test(req.originalUrl);
      if (req.originalUrl.startsWith('/api/') && (!isPollingGet || res.statusCode >= 400)) {
        logEvent({
          level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
          requestId,
          event: 'http_request_completed',
          durationMs: Date.now() - start,
          detail: `${req.method} ${req.originalUrl.split('?')[0]} -> ${res.statusCode}`,
        });
      }
    });
    next();
  });

  // Optional local authentication: every API request except auth/health needs
  // a valid session token when login is enabled.
  app.use('/api', (req, res, next) => {
    if (!isAuthEnabled(db) || req.path.startsWith('/auth/') || req.path === '/health') { next(); return; }
    const user = userForToken(db, String(req.get('x-aegis-token') || ''));
    if (!user) { res.status(401).json({ error: 'Sign in required.' }); return; }
    next();
  });

  // Mount API routes
  app.use('/api', createApiRouter(db));

  // API 404 fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((_err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logEvent({
      level: 'error',
      requestId: req.requestId,
      event: 'unhandled_http_error',
      errorCategory: 'HTTP_500',
      detail: redactSecrets(_err instanceof Error ? _err.message : String(_err), 'server-error').redactedText.slice(0, 300),
    });
    res.status(500).json({ error: 'Internal server error.' });
  });

  const server = http.createServer({requestTimeout:120000,headersTimeout:15000},app);

  if (!SERVER_CONFIG.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { cors:false, fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/aegis-data/**','**/*.sqlite*']}, middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if(!fs.existsSync(path.join(distDir,'index.html')))throw Error('Run npm run build before production startup');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(SERVER_CONFIG.port, SERVER_CONFIG.host, () => {
    logEvent({
      level: 'info',
      event: 'server_started',
      detail: `AEGIS AI listening on http://${SERVER_CONFIG.host}:${SERVER_CONFIG.port} (mode=${SERVER_CONFIG.isProduction ? 'production' : 'development'})`,
    });
  });

  const shutdown = (signal: string) => {
    logEvent({ level: 'info', event: 'server_shutdown', detail: `Received ${signal}` });
    server.close(() => {
      closeDb();
      process.exit(0);
    });
    setTimeout(() => {
      closeDb();
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('Failed to start AEGIS AI server:', err);
  process.exit(1);
});
