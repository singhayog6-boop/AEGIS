import { ruleModel } from '../ai/cloudRules.ts';
import {mayTransfer} from '../security/consent.ts';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync } from 'node:sqlite';
import type { Archiver } from 'archiver';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';

const require = createRequire(import.meta.url);
const { ZipArchive } = require('archiver') as unknown as {
  ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
};
import {
  UpdateSettingsSchema,
  type AnalysisStatus,
  type DependencyEdgeRecord,
  type ProjectSummary,
  type TechDetectionRecord,
} from '../../shared/contracts.ts';
import { ARCHIVE_LIMITS, STORAGE_PATHS } from '../config.ts';
import { getSystemSettings, updateSystemSettings } from '../db/database.ts';
import {
  cancelAnalysisRun,
  createAnalysisRun,
  getAnalysisRunById,
  importProjectFromZip,
  loadCapabilitiesForRun,
  loadEvidenceForSnapshot,
  loadFileIntelList,
  loadFindingsForRun,
  loadImportedFiles,
  loadLegalForRun,
  loadPromptsForRun,
  loadSnapshotRecord,
  retryAnalysisRun,
  RetryLimitError,
} from '../jobs/jobOrchestrator.ts';
import { ArchiveSecurityError, safeCleanupTempFile } from '../security/archiveSecurity.ts';
import { cleanUploadsTemp, storageReport } from '../storage/diagnostics.ts';
import { EVIDENCE_NODE_KINDS, loadEvidenceGraph, type EvidenceNodeKind } from '../analysis/evidenceGraph.ts';
import { listBaseline, parseBaseline, removeBaseline, replaceBaseline, upsertBaseline } from '../analysis/baselines.ts';
import { deleteProjectRulePack, readProjectRulePack, saveProjectRulePack } from '../analysis/rulePacks.ts';
import { compareRuns } from '../analysis/runComparison.ts';
import {
  engineeringBoardViaOpenRouter,
  isOpenRouterActive,
  isOpenRouterKeyConfigured,
  rescueViaOpenRouter,
} from '../ai/openRouterService.ts';
import {
  engineeringBoardViaFreeLlmApi,
  getFreeLlmApiStatus,
  isFreeLlmApiActive,
  rescueViaFreeLlmApi,
} from '../ai/freeLlmApiService.ts';
import { listAuditLog } from '../auth/auditQuery.ts';
import { canAccessRoute } from '../auth/routePolicy.ts';
import { getSystemStatus } from '../system/status.ts';
import { getWebhook, parseWebhookUrl, setWebhook } from '../notifications/webhook.ts';
import { assertPublicHost, isLoopbackHostname } from '../security/networkTarget.ts';
import { assertPublicGitUrl, cloneRepository, parseBranch, parseGitUrl, removeSymlinks } from '../git/gitImport.ts';
import { exportIssuesToGitHub } from '../integrations/issueTracker.ts';
import { zipDirectory } from '../cli/headless.ts';
import { registerProviderRoutes } from './providerRoutes.ts';
import { registerConversationRoutes } from './conversationRoutes.ts';
import { registerReportRoutes } from './reportRoutes.ts';
import { readVerifiedSource } from '../security/verifiedSource.ts';
import { buildProjectExportManifest, reportExportPath } from '../documents/projectExport.ts';
import {
  buildDeterministicBoard,
  buildEngineeringBoardPrompt,
  mergeAiBoard,
  type BoardInput,
} from '../../shared/engineeringBoard.ts';
import {
  buildRescueAiPrompt,
  buildRescueFacts,
  buildRescueReport,
  mergeRescueAi,
} from '../../shared/rescuePlaybook.ts';
import { logEvent } from '../logger.ts';
import {
  audit,
  can,
  canAccessProject,
  createUser,
  deleteUser,
  isAuthEnabled,
  listUsers,
  loginWithProtection,
  logout as authLogout,
  ROLE_PANELS,
  setAuthEnabled,
  userCount,
  userForToken,
  type AuthUser,
  type Role,
} from '../auth/authService.ts';

export function createApiRouter(db: DatabaseSync): express.Router {
  const router = express.Router();

  const readAiArtifact = (key: string): unknown | null => {
    const row = db.prepare('SELECT value_json FROM settings WHERE key=?').get(key) as { value_json: string } | undefined;
    if (!row) return null;
    try { return JSON.parse(row.value_json) as unknown; } catch { return null; }
  };
  const writeAiArtifact = (key: string, value: unknown): void => {
    db.prepare('INSERT OR REPLACE INTO settings (key,value_json) VALUES (?,?)')
      .run(key, JSON.stringify(value));
  };

  // Board and Rescue need a configured cloud AI provider and project consent.
  const aiUnavailableMessage = async (run: { projectId: string; snapshotId: string }): Promise<string> => {
    if (!mayTransfer(db, run.projectId, run.snapshotId)) {
      return 'Cloud AI transfer is not allowed for this project. Turn on AI transfer consent for this project, then try again.';
    }
    if (isFreeLlmApiActive()) {
      return 'FreeLLMAPI is connected, but it could not generate this result right now. Please try again in a moment.';
    }
    if (isOpenRouterActive()) {
      return 'OpenRouter is connected, but all free models are rate-limited or unavailable right now. Please try again in a moment.';
    }
    // Configured but not active (for example test failed / provider down)
    const fl = await getFreeLlmApiStatus(db);
    if (fl.configured && !fl.operational) {
      return `FreeLLMAPI key is saved, but the connection test failed${fl.lastError ? `: ${String(fl.lastError).slice(0, 160)}` : ''}. Go to AI Setup and test again when the provider is available.`;
    }
    if (isOpenRouterKeyConfigured()) {
      return 'An OpenRouter key is saved, but no free model passed the connection test. Go to AI Setup, test the connection, then try again.';
    }
    return 'No AI provider is connected. Go to AI Setup, connect FreeLLMAPI (unified key) or OpenRouter, then try again.';
  };

  const currentUser = (req: Request): AuthUser | null =>
    isAuthEnabled(db) ? userForToken(db, String(req.get('x-aegis-token') || '')) : null;
  const tokenOf = (req: Request) => String(req.get('x-aegis-token') || '');
  const requireUser = (req: Request, res: Response, action: 'read' | 'write' | 'admin'): AuthUser | null => {
    if (!isAuthEnabled(db)) return null;
    const user = currentUser(req);
    if (!user || !can(user, action)) {
      res.status(user ? 403 : 401).json({ error: user ? 'Insufficient role for this action.' : 'Sign in required.' });
      return null;
    }
    return user;
  };

  // Project-level scoping applies to every route that carries :projectId.
  router.param('projectId', (req, res, next, value) => {
    if (!isAuthEnabled(db)) { next(); return; }
    const user = currentUser(req);
    if (!user) { res.status(401).json({ error: 'Sign in required.' }); return; }
    const row = db.prepare('SELECT owner_id FROM projects WHERE id=?').get(String(value)) as { owner_id: string | null } | undefined;
    if (!row) { next(); return; } // route returns 404
    if (!canAccessProject(user, row.owner_id)) {
      audit(db, user.id, 'project.access_denied', String(value), { role: user.role });
      res.status(403).json({ error: 'This project belongs to another customer.' });
      return;
    }
    next();
  });

  // Router-wide guard: with auth enabled, every endpoint except the public
  // auth/health endpoints needs a session. What a role may do is decided by
  // server/auth/routePolicy.ts (read / write / admin / analyst triage).
  const PUBLIC_ROUTES = new Set(['/auth/status', '/auth/setup', '/auth/login', '/auth/logout', '/health']);
  router.use((req, res, next) => {
    if (!isAuthEnabled(db)) { next(); return; }
    // Express matches routes case-insensitively and tolerates trailing
    // slashes, so the guard must use the same normalised form.
    const routePath = req.path.replace(/\/+$/, '').toLowerCase() || '/';
    if (PUBLIC_ROUTES.has(routePath)) { next(); return; }
    const user = currentUser(req);
    if (!user) { res.status(401).json({ error: 'Sign in required.' }); return; }
    if (!canAccessRoute(user, req.method, routePath)) {
      audit(db, user.id, 'action.access_denied', `${req.method} ${routePath}`, { role: user.role });
      res.status(403).json({ error: 'Insufficient role for this action.' });
      return;
    }
    next();
  });

  // Ownership scoping for every resource ID, not just :projectId. Operators
  // see only their own projects; viewers and admins may read across projects.
  const enforceOwnership = (
    req: Request,
    res: Response,
    next: NextFunction,
    ownerId: string | null | undefined,
    param: string,
    value: string,
  ): void => {
    if (!isAuthEnabled(db)) { next(); return; }
    const user = currentUser(req);
    if (!user) { res.status(401).json({ error: 'Sign in required.' }); return; }
    if (!ownerId) { next(); return; } // missing resource - the route returns 404
    if (!canAccessProject(user, ownerId)) {
      audit(db, user.id, 'resource.access_denied', `${param}:${value}`, { role: user.role });
      res.status(403).json({ error: 'This resource belongs to another customer.' });
      return;
    }
    next();
  };
  router.param('runId', (req, res, next, value) => {
    const row = db.prepare(`
      SELECT p.owner_id FROM analysis_runs r JOIN projects p ON p.id=r.project_id WHERE r.id=?
    `).get(String(value)) as { owner_id: string | null } | undefined;
    enforceOwnership(req, res, next, row?.owner_id, 'runId', String(value));
  });
  router.param('snapshotId', (req, res, next, value) => {
    const row = db.prepare(`
      SELECT p.owner_id FROM snapshots s JOIN projects p ON p.id=s.project_id WHERE s.id=?
    `).get(String(value)) as { owner_id: string | null } | undefined;
    enforceOwnership(req, res, next, row?.owner_id, 'snapshotId', String(value));
  });
  router.param('reportId', (req, res, next, value) => {
    const row = db.prepare(`
      SELECT p.owner_id FROM reports rep JOIN analysis_runs r ON r.id=rep.run_id
      JOIN projects p ON p.id=r.project_id WHERE rep.id=?
    `).get(String(value)) as { owner_id: string | null } | undefined;
    enforceOwnership(req, res, next, row?.owner_id, 'reportId', String(value));
  });
  router.param('conversationId', (req, res, next, value) => {
    const row = db.prepare(`
      SELECT p.owner_id FROM conversations c JOIN projects p ON p.id=c.project_id WHERE c.id=?
    `).get(String(value)) as { owner_id: string | null } | undefined;
    enforceOwnership(req, res, next, row?.owner_id, 'conversationId', String(value));
  });

  // Local authentication (opt-in; disabled keeps the single-user workflow).
  router.get('/auth/status', (req, res) => {
    const user = currentUser(req);
    res.json({
      enabled: isAuthEnabled(db),
      hasUsers: userCount(db) > 0,
      user,
      rolePanels: ROLE_PANELS,
      users: user?.role === 'admin' ? listUsers(db) : [],
    });
  });

  router.post('/auth/setup', (req, res) => {
    if (userCount(db) > 0) { res.status(409).json({ error: 'Local users already exist.' }); return; }
    const { username, password } = req.body ?? {};
    try {
      const user = createUser(db, String(username ?? ''), String(password ?? ''), 'admin');
      setAuthEnabled(db, true);
      audit(db, user.id, 'auth.setup', 'users', { username: user.username });
      res.json({ created: true, username: user.username });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Setup failed.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    const { username, password } = req.body ?? {};
    const client = String(req.ip || req.socket.remoteAddress || '');
    const result = await loginWithProtection(db, String(username ?? ''), String(password ?? ''), client);
    if (!result.ok) { res.status(result.status).json({ error: result.error }); return; }
    audit(db, result.user.id, 'auth.login', result.user.username, {});
    res.json({ token: result.token, user: result.user });
  });

  router.post('/auth/logout', (req, res) => {
    authLogout(db, tokenOf(req));
    res.json({ ok: true });
  });

  router.post('/auth/users', (req, res) => {
    if (!requireUser(req, res, 'admin')) return;
    const { username, password, role } = req.body ?? {};
    try {
      const user = createUser(db, String(username ?? ''), String(password ?? ''), String(role ?? 'viewer') as Role);
      audit(db, currentUser(req)?.id ?? null, 'user.created', user.username, { role: user.role });
      res.json({ user });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create user.' });
    }
  });

  router.delete('/auth/users/:userId', (req, res) => {
    const actor = requireUser(req, res, 'admin');
    if (!actor) return;
    if (actor.id === req.params.userId) { res.status(400).json({ error: 'Cannot remove your own account.' }); return; }
    deleteUser(db, req.params.userId);
    audit(db, actor.id, 'user.deleted', req.params.userId, {});
    res.sendStatus(204);
  });

  router.post('/auth/enable', (req, res) => {
    if (!requireUser(req, res, 'admin')) return;
    if (userCount(db) === 0) { res.status(400).json({ error: 'Create an administrator first.' }); return; }
    setAuthEnabled(db, true);
    res.json({ enabled: true });
  });

  router.post('/auth/disable', (req, res) => {
    if (!requireUser(req, res, 'admin')) return;
    setAuthEnabled(db, false);
    res.json({ enabled: false });
  });

  // Audit trail. Sensitive, so it is admin-only when auth is enabled (the
  // router-wide guard alone would allow any signed-in role to read it).
  router.get('/audit-log', (req, res) => {
    const actor = requireUser(req, res, 'admin');
    if (!actor && isAuthEnabled(db)) return;
    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);
    const action = typeof req.query.action === 'string' ? req.query.action : '';
    res.json({ entries: listAuditLog(db, { limit: Number.isFinite(limit) ? limit : 50, offset: Number.isFinite(offset) ? offset : 0, action }) });
  });

  const upload = multer({
    dest: STORAGE_PATHS.uploadsTemp,
    limits: {
      fileSize: ARCHIVE_LIMITS.maxUploadBytes,
      files: 1, fields: 6, fieldSize:4096, parts:8,
    },
  });

  router.delete('/projects/:projectId/consent',(req,res)=>{
    const id=req.params.projectId;
    db.prepare('UPDATE authorizations SET revoked_at=CURRENT_TIMESTAMP WHERE project_id=?').run(id);
    db.prepare('UPDATE projects SET cloud_ai_authorized=0 WHERE id=?').run(id);
    res.sendStatus(204);
  });

  // Baseline dispositions. They annotate findings at read/report time and never
  // delete or hide a finding row.
  router.get('/projects/:projectId/baseline', (req, res) => {
    res.json({ version: 1, entries: listBaseline(db, req.params.projectId) });
  });
  router.put('/projects/:projectId/baseline', (req, res) => {
    try {
      const entries = parseBaseline(req.body);
      res.json({ version: 1, entries: replaceBaseline(db, req.params.projectId, entries) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid baseline.' });
    }
  });
  router.post('/projects/:projectId/baseline', (req, res) => {
    try {
      const [entry] = parseBaseline({ entries: [req.body] });
      res.json({ version: 1, entries: upsertBaseline(db, req.params.projectId, entry) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid baseline entry.' });
    }
  });
  router.delete('/projects/:projectId/baseline/:fingerprint', (req, res) => {
    const removed = removeBaseline(db, req.params.projectId, req.params.fingerprint);
    if (!removed) { res.status(404).json({ error: 'Baseline entry not found.' }); return; }
    res.json({ version: 1, entries: listBaseline(db, req.params.projectId) });
  });

  // Project rule packs: validated declarative regex rules used by the next run.
  router.get('/projects/:projectId/rule-pack', (req, res) => {
    const pack = readProjectRulePack(req.params.projectId);
    if (pack.error) { res.status(422).json({ error: pack.error }); return; }
    res.json({ version: 1, rules: pack.rules });
  });
  router.put('/projects/:projectId/rule-pack', (req, res) => {
    try {
      res.json({ version: 1, rules: saveProjectRulePack(req.params.projectId, req.body) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid rule pack.' });
    }
  });
  router.delete('/projects/:projectId/rule-pack', (req, res) => {
    deleteProjectRulePack(req.params.projectId);
    res.json({ version: 1, rules: [] });
  });

  // Compare two runs of the same project by finding fingerprint.
  router.get('/projects/:projectId/compare-runs', (req, res) => {
    const base = typeof req.query.base === 'string' ? req.query.base : '';
    const head = typeof req.query.head === 'string' ? req.query.head : '';
    if (!base || !head) { res.status(400).json({ error: 'Provide both base and head run ids.' }); return; }
    try {
      const comparison = compareRuns(db, base, head);
      if (comparison.projectId !== req.params.projectId) {
        res.status(404).json({ error: 'Analysis run not found in this project.' });
        return;
      }
      res.json(comparison);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(/not found/i.test(message) ? 404 : 400).json({ error: message });
    }
  });
  // Health Check
  router.get('/health', (_req, res) => {
    try {
      const row = db.prepare('SELECT COUNT(*) as cnt FROM projects').get() as { cnt: number };
      res.json({
        status: 'ok',
        database: 'connected',
        projectsCount: row.cnt,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ status: 'error', error: (err as Error).message });
    }
  });

  // Operational snapshot for the local admin console.
  router.get('/system/status', (_req, res) => {
    res.json(getSystemStatus(db));
  });

  // Projects List
  router.get('/projects', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'updated_desc');

    const requestingUser = currentUser(req);
    const scopedToOwner = isAuthEnabled(db) && requestingUser?.role === 'operator';
    const rows = (scopedToOwner
      ? db.prepare('SELECT * FROM projects WHERE owner_id=? ORDER BY updated_at DESC').all(requestingUser!.id)
      : db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all()) as Array<{
      id: string;
      name: string;
      original_filename: string;
      archive_size_bytes: number;
      fingerprint_sha256: string;
      cloud_ai_authorized: number;
      created_at: string;
      updated_at: string;
    }>;

    let summaries: ProjectSummary[] = rows.map((p) => {
      const snap = db
        .prepare('SELECT * FROM snapshots WHERE project_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(p.id) as
        | {
            id: string;
            meaningful_file_count: number;
            detected_stack_json: string;
          }
        | undefined;

      const run = db
        .prepare('SELECT id, status, completed_at FROM analysis_runs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(p.id) as
        | { id: string; status: AnalysisStatus; completed_at: string | null }
        | undefined;

      let findingCount = 0;
      let confirmedFindingCount = 0;
      let reportsReadyCount = 0;

      if (run) {
        const fRow = db
          .prepare(
            `SELECT COUNT(*) as total, SUM(CASE WHEN confidence = 'Confirmed' THEN 1 ELSE 0 END) as confirmed
             FROM findings WHERE run_id = ?`,
          )
          .get(run.id) as { total: number; confirmed: number | null };
        findingCount = fRow.total || 0;
        confirmedFindingCount = fRow.confirmed || 0;

        const rRow = db
          .prepare(`SELECT COUNT(*) as ready FROM reports WHERE run_id = ? AND status = 'READY'`)
          .get(run.id) as { ready: number };
        reportsReadyCount = rRow.ready || 0;
      }

      return {
        id: p.id,
        name: p.name,
        originalFilename: p.original_filename,
        archiveSizeBytes: p.archive_size_bytes,
        fingerprintSha256: p.fingerprint_sha256,
        latestSnapshotId: snap?.id || null,
        latestRunId: run?.id || null,
        latestRunStatus: run?.status || null,
        detectedStack: snap ? JSON.parse(snap.detected_stack_json || '[]') : [],
        meaningfulFileCount: snap?.meaningful_file_count || 0,
        findingCount,
        confirmedFindingCount,
        reportsReadyCount,
        cloudAiAuthorized: p.cloud_ai_authorized === 1,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        lastAnalyzedAt: run?.completed_at || null,
      };
    });

    if (search) {
      summaries = summaries.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.originalFilename.toLowerCase().includes(search) ||
          s.detectedStack.some((t) => t.toLowerCase().includes(search)),
      );
    }

    if (sort === 'name_asc') summaries.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'findings_desc') summaries.sort((a, b) => b.findingCount - a.findingCount);
    else if (sort === 'created_desc') summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ projects: summaries });
  });

  // Project Import (ZIP Upload)
  router.post('/projects/import', (req: Request, res: Response) => {
    const actor = requireUser(req, res, 'write');
    if (!actor && isAuthEnabled(db)) return;
    const startMs = Date.now();
    if(Number(db.prepare('SELECT count(*) AS n FROM projects').get()?.n)>=100){res.status(429).json({error:'Local project quota reached'});return}
    upload.single('archive')(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: `Archive exceeds maximum upload limit of ${Math.round(ARCHIVE_LIMITS.maxUploadBytes / 1024 / 1024)} MB.`,
          });
          return;
        }
        res.status(400).json({ error: uploadErr.message || 'Upload failed.' });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No ZIP archive file provided.' });
        return;
      }

      try {
        const authorizeAnalysis = String(req.body?.authorizeAnalysis) === 'true';
        if (!authorizeAnalysis) {
          safeCleanupTempFile(file.path);
          res.status(400).json({
            error: 'Project analysis authorization is required before archive inspection.',
          });
          return;
        }

        const cloudAiAuthorized = String(req.body?.cloudAiAuthorized) === 'true';
        const rawName = String(req.body?.projectName || '').trim();
        const fallbackName = file.originalname.replace(/\.zip$/i, '') || 'Imported Project';
        const projectName = (rawName || fallbackName).slice(0, 120);
        const settings = getSystemSettings(db);

        const result = await importProjectFromZip(db, {
          uploadedZipPath: file.path,
          originalFilename: file.originalname,
          archiveSizeBytes: file.size,
          projectName,
          cloudAiAuthorized,
          ownerId: actor?.id ?? null,
          selectedModel: settings.selectedModel,
          uploadDurationMs: Date.now() - startMs,
        });

        res.status(201).json(result);
      } catch (err) {
        safeCleanupTempFile(file.path);
        if (err instanceof ArchiveSecurityError) {
          res.status(400).json({ error: err.message, code: err.code });
          return;
        }
        logEvent({
          level: 'error',
          requestId: req.requestId,
          event: 'project_import_failed',
          errorCategory: 'IMPORT_ERROR',
          detail: (err as Error).message,
        });
        res.status(500).json({ error: (err as Error).message || 'Failed to import project archive.' });
      }
    });
  });

  // Project Detail
  router.get('/projects/:projectId', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId) as
      | Record<string, unknown>
      | undefined;
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const snapshots = db
      .prepare('SELECT * FROM snapshots WHERE project_id = ? ORDER BY created_at DESC')
      .all(req.params.projectId) as Array<Record<string, unknown>>;

    const runs = db
      .prepare('SELECT id FROM analysis_runs WHERE project_id = ? ORDER BY created_at DESC')
      .all(req.params.projectId) as Array<{ id: string }>;

    res.json({
      project: {
        id: project.id,
        name: project.name,
        originalFilename: project.original_filename,
        archiveSizeBytes: project.archive_size_bytes,
        fingerprintSha256: project.fingerprint_sha256,
        cloudAiAuthorized: Number(project.cloud_ai_authorized) === 1,
        createdAt: project.created_at,
        updatedAt: project.updated_at,
      },
      snapshots: snapshots.map((s) => ({
        ...loadSnapshotRecord(db, String(s.id)),
        detectedStack: JSON.parse(String(s.detected_stack_json || '[]')),
        technologies: JSON.parse(String(s.tech_detections_json || '[]')) as TechDetectionRecord[],
      })),
      runs: runs.map((r) => getAnalysisRunById(db, r.id)).filter(Boolean),
    });
  });

  // Delete Project (plus protected disk snapshot & reports cleanup)
  router.delete('/projects/:projectId', (req, res) => {
    const actor = requireUser(req, res, 'admin');
    if (!actor && isAuthEnabled(db)) return;
    const projectId = req.params.projectId;
    const project = db.prepare('SELECT name FROM projects WHERE id=?').get(projectId) as { name?: string } | undefined;
    const snapshots = db
      .prepare('SELECT storage_rel_path FROM snapshots WHERE project_id = ?')
      .all(projectId) as Array<{ storage_rel_path: string }>;
    const runs = db
      .prepare('SELECT id FROM analysis_runs WHERE project_id = ?')
      .all(projectId) as Array<{ id: string }>;

    for (const r of runs) {
      cancelAnalysisRun(db, r.id);
    }

    if (actor) {
      db.prepare('UPDATE projects SET auditor_id=?, updated_at=? WHERE id=?')
        .run(actor.id, new Date().toISOString(), projectId);
      audit(db, actor.id, 'project.deleted', projectId, { name: project?.name ?? '' });
    }
    const info = db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    for (const s of snapshots) {
      const target = path.resolve(STORAGE_PATHS.root, s.storage_rel_path);
      if (target.startsWith(path.resolve(STORAGE_PATHS.snapshotsDir))) {
        fs.rmSync(target, { recursive: true, force: true });
      }
    }
    for (const r of runs) {
      const rDir = path.resolve(STORAGE_PATHS.reportsDir, r.id);
      if (rDir.startsWith(path.resolve(STORAGE_PATHS.reportsDir))) {
        fs.rmSync(rDir, { recursive: true, force: true });
      }
    }

    res.json({ deleted: true });
  });

  // Compliance export for one project: manifest, report files and the original
  // imported archives. Keys, sessions and the audit log are never included.
  router.get('/projects/:projectId/export', (req, res) => {
    const actor = requireUser(req, res, 'admin');
    if (!actor && isAuthEnabled(db)) return;
    const projectId = req.params.projectId;
    let manifest;
    try {
      manifest = buildProjectExportManifest(db, projectId);
    } catch {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (actor) audit(db, actor.id, 'project.export', projectId, { reports: manifest.reports.length, snapshots: manifest.snapshots.length });

    res.attachment(`AEGIS_Project_${projectId}.zip`).type('application/zip');
    const archive = new ZipArchive({ zlib: { level: 6 } });
    archive.on('error', (err: Error) => {
      if (!res.headersSent) res.status(500).json({ error: err.message });
    });
    archive.pipe(res);
    archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });
    archive.append(
      [
        'AEGIS project data export',
        `Project: ${manifest.project.name} (${manifest.project.id})`,
        `Generated: ${manifest.exportedAt} by AEGIS ${manifest.tool.version}`,
        '',
        'Contents',
        '- manifest.json: metadata, runs, finding counts, reports, conversations, consent records and a redaction summary.',
        '- reports/: generated DOCX reports that exist on disk.',
        '- snapshots/<id>/original.zip: the imported source archive exactly as received.',
        '',
        'Not included: provider API keys, session tokens, the audit log, or any other project.',
        'Exporting never modifies the stored data.',
        '',
      ].join('\n'),
      { name: 'README.txt' },
    );
    for (const report of manifest.reports) {
      const abs = path.resolve(STORAGE_PATHS.root, report.storageRelPath);
      if (abs.startsWith(path.resolve(STORAGE_PATHS.reportsDir)) && fs.existsSync(abs)) {
        archive.file(abs, { name: reportExportPath(report) });
      }
    }
    for (const snapshot of manifest.snapshots) {
      const abs = path.resolve(STORAGE_PATHS.root, snapshot.storageRelPath, 'original.zip');
      if (abs.startsWith(path.resolve(STORAGE_PATHS.snapshotsDir)) && fs.existsSync(abs)) {
        archive.file(abs, { name: `snapshots/${snapshot.id}/original.zip` });
      }
    }
    void archive.finalize();
  });

  // Project Import from a Git repository (http(s) only, no credentials,
  // private/loopback hosts rejected). The clone is archived and then follows
  // the exact same safety checks as a ZIP upload.
  router.post('/projects/import/git', async (req, res) => {
    const actor = requireUser(req, res, 'write');
    if (!actor && isAuthEnabled(db)) return;
    if (Number(db.prepare('SELECT count(*) AS n FROM projects').get()?.n) >= 100) {
      res.status(429).json({ error: 'Local project quota reached' });
      return;
    }
    const startMs = Date.now();
    const workDir = fs.mkdtempSync(path.join(STORAGE_PATHS.uploadsTemp, 'git-'));
    try {
      const url = parseGitUrl(req.body?.url);
      await assertPublicGitUrl(url);
      const branch = parseBranch(req.body?.branch);
      const cloneDir = path.join(workDir, 'repo');
      await cloneRepository({ url, branch, targetDir: cloneDir });
      removeSymlinks(cloneDir);
      const zipPath = path.join(workDir, 'repo.zip');
      await zipDirectory(cloneDir, zipPath);
      const settings = getSystemSettings(db);
      const fallbackName = path.basename(url.replace(/\/+$/, '').replace(/\.git$/i, '')) || 'Imported Project';
      const projectName = (String(req.body?.projectName || '').trim() || fallbackName).slice(0, 120);
      const result = await importProjectFromZip(db, {
        uploadedZipPath: zipPath,
        originalFilename: `${projectName}.zip`,
        archiveSizeBytes: fs.statSync(zipPath).size,
        projectName,
        cloudAiAuthorized: String(req.body?.cloudAiAuthorized) === 'true',
        ownerId: actor?.id ?? null,
        selectedModel: settings.selectedModel,
        uploadDurationMs: Date.now() - startMs,
      });
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof ArchiveSecurityError) {
        res.status(400).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      const gitMissing = /ENOENT|not recognized|not found/i.test(message);
      logEvent({
        level: gitMissing ? 'warn' : 'error',
        requestId: req.requestId,
        event: 'git_import_failed',
        errorCategory: 'IMPORT_ERROR',
        detail: message.slice(0, 300),
      });
      res.status(gitMissing ? 503 : 400).json({
        error: gitMissing ? 'Git is not installed on this machine, so repository import is unavailable.' : message,
      });
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  });

  // GitHub Issues export. Dry run unless explicitly disabled; the token lives
  // only in this request and is never stored.
  router.post('/projects/:projectId/export/issues', async (req, res) => {
    try {
      const result = await exportIssuesToGitHub(db, {
        projectId: req.params.projectId,
        runId: String(req.body?.runId || ''),
        repository: String(req.body?.repository || ''),
        token: typeof req.body?.token === 'string' ? req.body.token : '',
        dryRun: req.body?.dryRun !== false,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Issue export failed.' });
    }
  });

  // Snapshot Details
  router.get('/snapshots/:snapshotId', (req, res) => {
    const row = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(req.params.snapshotId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Snapshot not found.' });
      return;
    }
    res.json({
      snapshot: loadSnapshotRecord(db, req.params.snapshotId),
      detectedStack: JSON.parse(String(row.detected_stack_json || '[]')),
      technologies: JSON.parse(String(row.tech_detections_json || '[]')),
    });
  });

  // Create new analysis run for existing snapshot
  router.post('/projects/:projectId/analyses', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId) as
      | { id: string; cloud_ai_authorized: number }
      | undefined;
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const snap = db
      .prepare('SELECT id FROM snapshots WHERE project_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(project.id) as { id: string } | undefined;
    if (!snap) {
      res.status(400).json({ error: 'No snapshot available for this project.' });
      return;
    }

    const settings = getSystemSettings(db);
    const allowed=mayTransfer(db,project.id,snap.id);
    if(req.body?.cloudAiAuthorized && !allowed){res.status(403).json({error:'No cloud consent'});return}
    const run = createAnalysisRun(db, {
      projectId: project.id,
      snapshotId: snap.id,
      cloudAiEnabled: allowed && req.body?.cloudAiAuthorized!==false,
      selectedModel: settings.selectedModel,
    });
    res.status(201).json({ run });
  });

  router.post('/projects/:projectId/cloud-rule-match', (req, res) => {
    const { token, consent, snapshotId } = req.body ?? {};
    if (consent !== true || typeof token !== 'string' || !/^hf_[A-Za-z0-9]{12,200}$/.test(token) || typeof snapshotId !== 'string') {
      res.status(400).json({error:'A Hugging Face token and explicit consent for this snapshot are required.'});
      return;
    }
    const projectId = req.params.projectId;
    if (!db.prepare('SELECT 1 FROM snapshots WHERE project_id=? AND id=?').get(projectId, snapshotId)) {
      res.status(404).json({error:'Snapshot unavailable.'});
      return;
    }
    try {
      const run = createAnalysisRun(db, {projectId, snapshotId, selectedModel:ruleModel, cloudAiEnabled:false, ruleToken:token});
      res.status(201).json({run});
    } catch (error) {
      if (!(error instanceof RetryLimitError)) throw error;
      res.status(409).json({error:error.message});
    }
  });

  // Analysis Status
  router.get('/analyses/:runId', (req, res) => {
    const run = getAnalysisRunById(db, req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Analysis run not found.' });
      return;
    }
    res.json({ run });
  });

  // Cancel Analysis
  router.post('/analyses/:runId/cancel', (req, res) => {
    const run = getAnalysisRunById(db, req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Analysis run not found.' });
      return;
    }
    cancelAnalysisRun(db, req.params.runId);
    res.json({ run: getAnalysisRunById(db, req.params.runId) });
  });

  // Retry Analysis
  router.post('/analyses/:runId/retry', (req, res) => {
    try {
      const old=getAnalysisRunById(db,req.params.runId);
      if(old?.cloudAiEnabled && !mayTransfer(db,old.projectId,old.snapshotId)){res.status(403).json({error:'Consent revoked'});return}
      const run = retryAnalysisRun(db, req.params.runId);
      if (!run) {
        res.status(404).json({ error: 'Analysis run not found.' });
        return;
      }
      res.json({ run });
    } catch (err) {
      if (err instanceof RetryLimitError) {
        res.status(409).json({ error: err.message });
        return;
      }
      throw err;
    }
  });

  // File Inventory (Paginated)
  router.get('/snapshots/:snapshotId/files', (req, res) => {
    const snapshotId = req.params.snapshotId;
    const page=Math.max(1,Math.min(100000,Math.floor(Number(req.query.page)||1)));
    const pageSize=Math.max(10,Math.min(2000,Math.floor(Number(req.query.pageSize)||100)));
    const category=String(req.query.category||'ALL');
    const filter=String(req.query.search||'').trim().toLowerCase();
    const where=' FROM imported_files f JOIN file_classifications c ON c.file_id=f.id WHERE f.snapshot_id=? AND (? OR f.excluded=0) AND (?=\'ALL\' OR c.category=?) AND instr(lower(f.relative_path),?)>0';
    const args=[snapshotId,Number(req.query.includeExcluded==='true'),category,category,filter];
    const total=Number(db.prepare('SELECT count(*) AS n'+where).get(...args)?.n);
    const ids=db.prepare('SELECT f.id'+where+' ORDER BY f.excluded,f.relative_path LIMIT ? OFFSET ?').all(...args,pageSize,(page-1)*pageSize).map(r=>String(r.id));
    const items=loadImportedFiles(db,snapshotId,ids).sort((a,b)=>Number(a.excluded)-Number(b.excluded));
    const counts=db.prepare('SELECT count(*) n,coalesce(sum(excluded),0) ex FROM imported_files WHERE snapshot_id=?').get(snapshotId)!;
    res.json({items,total,page,pageSize,excludedCount:Number(counts.ex),meaningfulCount:Number(counts.n)-Number(counts.ex),fileIntel:loadFileIntelList(db,snapshotId,ids)});
  });

  // Read-only Source Inspection (Secrets redacted; path-traversal guarded)
  router.get('/snapshots/:snapshotId/source', (req, res) => {
    const snapshotId = req.params.snapshotId;
    const relPath = String(req.query.path || '');
    if (!relPath) {
      res.status(400).json({ error: 'Missing file path parameter.' });
      return;
    }

    const snap = db
      .prepare('SELECT storage_rel_path FROM snapshots WHERE id = ?')
      .get(snapshotId) as { storage_rel_path: string } | undefined;
    if (!snap) {
      res.status(404).json({ error: 'Snapshot not found.' });
      return;
    }

    const fileRow = db
      .prepare('SELECT id, excluded, exclusion_reason, language, line_count, size_bytes, sha256 FROM imported_files WHERE snapshot_id = ? AND relative_path = ?')
      .get(snapshotId, relPath) as
      | {
          id: string;
          excluded: number;
          exclusion_reason: string | null;
          language: string;
          line_count: number;
          size_bytes: number;
          sha256: string;
        }
      | undefined;

    if (!fileRow) {
      res.status(404).json({ error: 'File not found in snapshot.' });
      return;
    }

    if (fileRow.excluded === 1) {
      res.json({
        relativePath: relPath,
        language: fileRow.language,
        excluded: true,
        exclusionReason: fileRow.exclusion_reason,
        content: `// File excluded from source indexing: ${fileRow.exclusion_reason || 'Binary or excluded directory'}`,
        hasSecretsRedacted: false,
      });
      return;
    }

    const sourceRoot = path.resolve(STORAGE_PATHS.root, snap.storage_rel_path, 'source');
    const targetPath = path.resolve(sourceRoot, relPath);
    if (!targetPath.startsWith(sourceRoot + path.sep) || !fs.existsSync(targetPath)) {
      res.status(403).json({ error: 'Invalid snapshot file path.' });
      return;
    }

    let redaction;
    try { redaction=readVerifiedSource(sourceRoot,relPath,fileRow.size_bytes,fileRow.sha256); }
    catch {
      res.status(409).json({error:'Stored source failed inspection or integrity validation.'});return;
    }
    const intel = loadFileIntelList(db, snapshotId,[fileRow.id])[0] || null;

    res.json({
      relativePath: relPath,
      language: fileRow.language,
      lineCount: fileRow.line_count,
      sizeBytes: fileRow.size_bytes,
      excluded: false,
      content: redaction.redactedText,
      hasSecretsRedacted: redaction.hasSecrets,
      intel,
    });
  });

  // Architecture Graph
  router.get('/snapshots/:snapshotId/architecture', (req, res) => {
    const snapshotId = req.params.snapshotId;
    const runId=typeof req.query.runId==='string'?req.query.runId:undefined;
    if(runId){
      const match=db.prepare('SELECT id FROM analysis_runs WHERE id=? AND snapshot_id=?').get(runId,snapshotId);
      if(!match){res.status(404).json({error:'Run does not match this snapshot.'});return}
      const saved=db.prepare('SELECT context_json FROM report_context WHERE run_id=?').get(runId);
      if(saved){
        const {files,fileIntel,edges,snapshot,technologies}=JSON.parse(String(saved.context_json));
        res.json({files,fileIntel,edges,snapshot:{...snapshot,technologies}});
        return;
      }
    }
    const files = loadImportedFiles(db, snapshotId);
    const fileIntel = loadFileIntelList(db, snapshotId);
    const edgeRows = db
      .prepare('SELECT * FROM dependency_edges WHERE snapshot_id = ?')
      .all(snapshotId) as Array<{
      id: string;
      snapshot_id: string;
      source_file_id: string | null;
      source_path: string;
      target_file_id: string | null;
      target_path: string;
      edge_type: DependencyEdgeRecord['edgeType'];
      certainty: DependencyEdgeRecord['certainty'];
      evidence_ref: string;
      label: string;
    }>;

    const edges: DependencyEdgeRecord[] = edgeRows.map((e) => ({
      id: e.id,
      snapshotId: e.snapshot_id,
      sourceFileId: e.source_file_id,
      sourcePath: e.source_path,
      targetFileId: e.target_file_id,
      targetPath: e.target_path,
      edgeType: e.edge_type,
      certainty: e.certainty,
      evidenceRef: e.evidence_ref,
      label: e.label,
    }));

    res.json({ files, fileIntel, edges });
  });

  // Read only the archived assessment for the run selected in the workspace.
  router.get('/analyses/:runId/product',(req,res)=>{
    const stored=db.prepare('SELECT context_json FROM report_context WHERE run_id=?').get(req.params.runId);
    if(!stored){res.status(404).json({error:'No saved product assessment for this run.'});return}
    const {product}=JSON.parse(String(stored.context_json));
    res.json({product:product??null});
  });

  // Vibe -> Pro guide: live browser verification + route review summary.
  // Read-only view of the same saved evidence the documents use.
  router.get('/analyses/:runId/vibe', (req, res) => {
    const run = getAnalysisRunById(db, req.params.runId);
    const empty = {
      browser: null,
      routeReview: null,
      purpose: null,
      intendedUsers: null,
      coverageNotes: run?.coverageNotes ?? [],
    };
    const saved = db.prepare('SELECT context_json FROM report_context WHERE run_id=?').get(req.params.runId);
    if (!saved) {
      res.json(empty);
      return;
    }
    try {
      const ctx = JSON.parse(String(saved.context_json)) as {
        routeReview?: {
          state?: string;
          modelDiagnostic?: string;
          coverage?: Record<string, unknown>;
          routes?: Array<{ label: string; outcome: string; checks: string[] }>;
          rules?: unknown[];
          browserVerification?: unknown;
        };
        snapshot?: { projectPurpose?: string; intendedUsers?: string };
      };
      const rr = ctx.routeReview;
      res.json({
        browser: rr?.browserVerification ?? null,
        routeReview: rr
          ? {
              state: rr.state ?? '',
              modelDiagnostic: rr.modelDiagnostic ?? null,
              coverage: rr.coverage ?? null,
              routes: (rr.routes ?? []).slice(0, 30).map((route) => ({
                label: route.label,
                outcome: route.outcome,
                checks: (route.checks ?? []).slice(0, 10),
              })),
              ruleCount: (rr.rules ?? []).length,
            }
          : null,
        purpose: ctx.snapshot?.projectPurpose ?? null,
        intendedUsers: ctx.snapshot?.intendedUsers ?? null,
        coverageNotes: run?.coverageNotes ?? [],
      });
    } catch {
      res.json(empty);
    }
  });

  // AI Engineering Board - autonomous specialist planning from saved evidence.
  router.get('/analyses/:runId/board', async (req, res) => {
    const run = getAnalysisRunById(db, req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Analysis run not found.' });
      return;
    }
    const project = db.prepare('SELECT name FROM projects WHERE id=?').get(run.projectId) as { name?: string } | undefined;
    const snap = loadSnapshotRecord(db, run.snapshotId);
    const saved = db.prepare('SELECT context_json FROM report_context WHERE run_id=?').get(run.id) as { context_json: string } | undefined;
    let ctx!: Record<string, unknown>;
    try { ctx = saved ? JSON.parse(String(saved.context_json)) as Record<string, unknown> : {}; } catch { ctx = {}; }
    const routeReview = ctx.routeReview as { browserVerification?: { note?: string } } | undefined;
    const input: BoardInput = {
      projectName: project?.name || 'Project',
      category: snap?.applicationType || 'Software project',
      purpose: snap?.projectPurpose || '',
      capabilities: loadCapabilitiesForRun(db, run.id),
      findings: loadFindingsForRun(db, run.id),
      files: loadImportedFiles(db, run.snapshotId),
      product: (ctx.product as BoardInput['product']) ?? null,
      browserNote: routeReview?.browserVerification?.note ?? null,
    };
    const cacheKey = `engineering_board:${run.id}`;
    const cached = readAiArtifact(cacheKey);
    if (cached) { res.json({ board: cached }); return; }
    // A professional plan needs the connected AI brain; deterministic output
    // is not presented as a plan.
    const scaffold = buildDeterministicBoard(input);
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    try {
      const prompt = buildEngineeringBoardPrompt(input);
      let ai = null as { text: string; model: string } | null;
      if (isFreeLlmApiActive()) {
        ai = await engineeringBoardViaFreeLlmApi(db, run, prompt);
      }
      if (!ai && isOpenRouterActive()) {
        ai = await engineeringBoardViaOpenRouter(db, run, prompt, controller.signal);
      }
      if (ai) {
        const parsed: unknown = JSON.parse(ai.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
        const board = mergeAiBoard(scaffold, parsed, ai.model);
        writeAiArtifact(cacheKey, board);
        res.json({ board });
        return;
      }
    } catch (err) {
      logEvent({ level: 'warn', event: 'engineering_board_ai_unavailable', detail: err instanceof Error ? err.message : String(err) });
    }
    res.status(503).json({ error: await aiUnavailableMessage(run) });
  });

  // Vibe Rescue playbook - Phase 0-13, ROADMAP and executable task prompts.
  router.get('/analyses/:runId/rescue', async (req, res) => {
    const run = getAnalysisRunById(db, req.params.runId);
    if (!run) { res.status(404).json({ error: 'Analysis run not found.' }); return; }
    const project = db.prepare('SELECT name FROM projects WHERE id=?').get(run.projectId) as { name?: string } | undefined;
    const snap = loadSnapshotRecord(db, run.snapshotId);
    const saved = db.prepare('SELECT context_json FROM report_context WHERE run_id=?').get(run.id) as { context_json: string } | undefined;
    let ctx!: Record<string, unknown>;
    try { ctx = saved ? JSON.parse(String(saved.context_json)) as Record<string, unknown> : {}; } catch { ctx = {}; }
    const routeReview = ctx.routeReview as { browserVerification?: { note?: string } } | undefined;
    const techRows = Array.isArray(ctx.technologies) ? ctx.technologies as Array<{ name?: string } | string> : [];
    const technologies = techRows.map((t) => (typeof t === 'string' ? t : String(t.name || ''))).filter(Boolean);
    const facts = buildRescueFacts({
      projectName: project?.name || 'Project',
      category: snap?.applicationType || 'Software project',
      purpose: snap?.projectPurpose || '',
      technologies,
      files: loadImportedFiles(db, run.snapshotId),
      capabilities: loadCapabilitiesForRun(db, run.id),
      findings: loadFindingsForRun(db, run.id),
      legal: loadLegalForRun(db, run.id),
      product: (ctx.product as Parameters<typeof buildRescueFacts>[0]['product']) ?? null,
      browserNote: routeReview?.browserVerification?.note ?? null,
      coverageNotes: run.coverageNotes ?? [],
    });
    // A previously AI-built playbook stays viewable when the free-tier pool
    // is temporarily exhausted.
    const cacheKey = `rescue_report:${run.id}`;
    const cached = readAiArtifact(cacheKey);
    if (cached) { res.json({ report: cached }); return; }
    // The playbook requires a connected AI brain. The deterministic structure
    // is only a merge scaffold; it is never presented as a playbook.
    const scaffold = buildRescueReport(facts);
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    try {
      const prompt = buildRescueAiPrompt(facts);
      let ai = null as { text: string; model: string } | null;
      if (isFreeLlmApiActive()) {
        ai = await rescueViaFreeLlmApi(db, run, prompt);
      }
      if (!ai && isOpenRouterActive()) {
        ai = await rescueViaOpenRouter(db, run, prompt, controller.signal);
      }
      if (ai) {
        const parsed: unknown = JSON.parse(ai.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
        const report = mergeRescueAi(scaffold, parsed, ai.model);
        writeAiArtifact(cacheKey, report);
        res.json({ report });
        return;
      }
    } catch (err) {
      logEvent({ level: 'warn', event: 'rescue_playbook_ai_unavailable', detail: err instanceof Error ? err.message : String(err) });
    }
    res.status(503).json({ error: await aiUnavailableMessage(run) });
  });

  // Findings & Evidence
  // Provenance graph for one run. Read-only and derived; kind filters the
  // node set, and edges are returned only when both endpoints are in the page.
  router.get('/analyses/:runId/evidence-graph', (req, res) => {
    const kind = typeof req.query.kind === 'string' ? req.query.kind : '';
    if (kind && !EVIDENCE_NODE_KINDS.includes(kind as EvidenceNodeKind)) {
      res.status(400).json({ error: `Unknown node kind. Use one of: ${EVIDENCE_NODE_KINDS.join(', ')}.` });
      return;
    }
    const limit = Number(req.query.limit ?? 200);
    res.json(loadEvidenceGraph(db, req.params.runId, kind ? kind as EvidenceNodeKind : undefined, Number.isFinite(limit) ? limit : 200));
  });

  router.get('/analyses/:runId/findings', (req, res) => {
    const findings = loadFindingsForRun(db, req.params.runId);
    const run = getAnalysisRunById(db, req.params.runId);
    const saved=db.prepare('SELECT evidence_json FROM report_context WHERE run_id=?').get(req.params.runId);
    const evidence=saved?JSON.parse(String(saved.evidence_json)):run?loadEvidenceForSnapshot(db,run.snapshotId):[];
    res.json({ findings, evidence });
  });

  // Capabilities & Legal
  router.get('/analyses/:runId/capabilities', (req, res) => {
    res.json({ capabilities: loadCapabilitiesForRun(db, req.params.runId) });
  });

  router.get('/analyses/:runId/legal', (req, res) => {
    res.json({ legalAssessments: loadLegalForRun(db, req.params.runId) });
  });

  // Prompts
  router.get('/analyses/:runId/prompts', (req, res) => {
    res.json({ prompts: loadPromptsForRun(db, req.params.runId) });
  });

  // Reports List
  registerReportRoutes(router, db);
  registerConversationRoutes(router, db);

  registerProviderRoutes(router, db);

  // Settings & Storage Diagnostics
  router.get('/settings', (_req, res) => {
    const settings = getSystemSettings(db);
    const dbSize = fs.existsSync(STORAGE_PATHS.dbFile) ? fs.statSync(STORAGE_PATHS.dbFile).size : 0;
    const projectsCount = (db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number }).c;
    const snapshotsCount = (db.prepare('SELECT COUNT(*) as c FROM snapshots').get() as { c: number }).c;
    const reportsCount = (db.prepare('SELECT COUNT(*) as c FROM reports').get() as { c: number }).c;

    res.json({
      settings,
      diagnostics: {
        storageMode: 'SQLite (node:sqlite DatabaseSync, WAL)',
        dbFileSizeBytes: dbSize,
        projectsCount,
        snapshotsCount,
        reportsCount,
        nodeVersion: process.version,
        uptimeSeconds: Math.round(process.uptime()),
        memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      },
    });
  });

  router.patch('/settings', (req, res) => {
    const parsed = UpdateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings payload' });
      return;
    }
    const updated = updateSystemSettings(db, parsed.data);
    res.json({ settings: updated });
  });

  // Completion webhook. The URL may embed a token, so reading it is admin-only
  // too, not just changing it.
  router.get('/settings/webhook', (req, res) => {
    const actor = requireUser(req, res, 'admin');
    if (!actor && isAuthEnabled(db)) return;
    const url = getWebhook(db);
    res.json({ webhook: { configured: Boolean(url), url } });
  });
  router.put('/settings/webhook', async (req, res) => {
    try {
      const candidate = parseWebhookUrl(req.body?.url);
      if (candidate && !isLoopbackHostname(new URL(candidate).hostname)) {
        await assertPublicHost(new URL(candidate).hostname);
      }
      const url = setWebhook(db, candidate);
      res.json({ webhook: { configured: Boolean(url), url } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid webhook URL.' });
    }
  });
  router.delete('/settings/webhook', (_req, res) => {
    setWebhook(db, null);
    res.json({ webhook: { configured: false, url: null } });
  });

  // Storage diagnostics: sizes and orphan detection are read-only; only stale
  // upload temp files are ever cleaned, and every deletion is returned.
  router.get('/settings/storage', (_req, res) => {
    res.json(storageReport(db));
  });
  router.post('/settings/storage/clean', (_req, res) => {
    const result = cleanUploadsTemp();
    logEvent({ level: 'info', event: 'storage_upload_temp_cleaned', detail: `${result.deleted.length} file(s), ${result.bytes} bytes` });
    res.json(result);
  });

  return router;
}
