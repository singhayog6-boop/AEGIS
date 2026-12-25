// Live browser verification of the analyzed snapshot.
// Serves the snapshot source locally and renders pages in headless Chrome/Edge,
// then records what actually loaded. This is backend evidence for the AI
// cross-verification step — the model evaluates it, it does not operate Chrome.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface BrowserPageRecord {
  path: string;
  status: number;
  title: string;
  hasContent: boolean;
}

export interface BrowserVerificationRecord {
  tested: boolean;
  entry: string | null;
  pages: BrowserPageRecord[];
  brokenLinks: string[];
  note: string;
}

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function findEntry(paths: string[]): string | null {
  const normalized = paths.map((p) => p.replace(/\\/g, '/'));
  if (normalized.includes('index.html')) return 'index.html';
  if (normalized.includes('public/index.html')) return 'public/index.html';
  const nested = normalized.filter((p) => p.endsWith('/index.html')).sort();
  return nested[0] ?? null;
}

function findChrome(): string | null {
  const fromEnv = process.env.AEGIS_BROWSER_PATH?.trim();
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  const local = process.env.LOCALAPPDATA;
  if (local) candidates.push(path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  return candidates.find((c) => fs.existsSync(c)) ?? null;
}

function serveStatic(root: string): Promise<{ base: string; close: () => Promise<void> }> {
  const server = http.createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname);
      const target = path.resolve(root, `.${urlPath}`);
      if (!target.startsWith(root + path.sep) && path.resolve(target) !== root) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      const file = fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
      const body = fs.readFileSync(file);
      res.writeHead(200, { 'Content-Type': CONTENT_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        base: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((done) => {
          server.closeAllConnections?.();
          server.close(() => done());
        }),
      });
    });
  });
}

async function renderDom(chrome: string, url: string): Promise<string> {
  const { stdout } = await execFileAsync(chrome, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--virtual-time-budget=5000', '--dump-dom', url,
  ], { timeout: 25000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  return stdout;
}

function parsePage(dom: string): { title: string; hasContent: boolean; links: string[] } {
  const title = dom.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || '';
  const text = dom.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const links = [...dom.matchAll(/href\s*=\s*"([^"]+)"/gi)].map((m) => m[1]);
  return { title, hasContent: text.length > 20 || dom.includes('id="root"'), links };
}

export async function runBrowserVerification(
  sourceRootDir: string,
  relativePaths: string[],
): Promise<BrowserVerificationRecord> {
  const skipped = (note: string): BrowserVerificationRecord => ({ tested: false, entry: null, pages: [], brokenLinks: [], note });
  if (process.env.AEGIS_BROWSER_VERIFICATION === 'off' || process.env.VITEST) {
    return skipped('Browser verification disabled for this environment.');
  }
  const entry = findEntry(relativePaths);
  if (!entry) return skipped('No index.html entry found; browser verification skipped.');
  const chrome = findChrome();
  if (!chrome) return skipped('No Chrome or Edge browser found; browser verification skipped.');

  const served = await serveStatic(path.resolve(sourceRootDir));
  const pages: BrowserPageRecord[] = [];
  const brokenLinks: string[] = [];
  try {
    const queue = [entry];
    const visited = new Set<string>();
    while (queue.length && pages.length < 5) {
      const rel = queue.shift() as string;
      const key = rel.split('?')[0];
      if (visited.has(key)) continue;
      visited.add(key);
      const url = `${served.base}/${key.replace(/^\/+/, '')}`;
      let status = 0;
      try {
        status = (await fetch(url, { signal: AbortSignal.timeout(8000) })).status;
      } catch {
        status = 0;
      }
      if (status >= 400 || status === 0) {
        brokenLinks.push(rel);
        continue;
      }
      let dom = '';
      try {
        dom = await renderDom(chrome, url);
      } catch {
        dom = '';
      }
      const parsed = parsePage(dom);
      pages.push({ path: rel, status, title: parsed.title, hasContent: parsed.hasContent });
      for (const href of parsed.links) {
        if (href.startsWith('#') || /^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
        let target: string;
        try {
          target = new URL(href, url).pathname.replace(/^\/+/, '');
        } catch {
          continue;
        }
        if (!target || target === key) continue;
        const looksLikePage = /\.(html?|php)$/i.test(target) || !/\.[a-z0-9]+$/i.test(target);
        if (looksLikePage && !visited.has(target)) queue.push(target);
      }
    }
    const note = pages.length
      ? `Rendered ${pages.length} page(s) in local Chrome from ${entry}; ${brokenLinks.length} broken link(s).`
      : `Entry ${entry} did not render any page; check broken links.`;
    return { tested: pages.length > 0, entry, pages, brokenLinks, note };
  } finally {
    await served.close();
  }
}
