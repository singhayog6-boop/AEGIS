import type { DatabaseSync } from 'node:sqlite';
import { AEGIS_VERSION } from '../config.ts';

// Manifest for the compliance export: everything an administrator needs to
// answer "what data exists for this project" without opening the database.
// Provider keys, sessions and the audit log are deliberately not included.
export interface ProjectExportManifest {
  tool: { name: 'AEGIS'; version: string };
  format: 'aegis-project-export/1';
  exportedAt: string;
  project: {
    id: string;
    name: string;
    originalFilename: string;
    archiveSizeBytes: number;
    fingerprintSha256: string;
    cloudAiAuthorized: boolean;
    createdAt: string;
    updatedAt: string;
  };
  snapshots: Array<{
    id: string;
    storageRelPath: string;
    totalEntries: number;
    meaningfulFileCount: number;
    excludedFileCount: number;
    totalBytes: number;
    filesWithRedactedSecrets: number;
  }>;
  runs: Array<{ id: string; status: string; selectedModel: string; createdAt: string; completedAt: string | null; findings: number }>;
  reports: Array<{ id: string; runId: string; filename: string; status: string; storageRelPath: string; fileSizeBytes: number; sha256: string }>;
  conversations: Array<{ id: string; title: string; messages: number }>;
  authorizations: Array<{ id: string; providerName: string | null; scopeStaticAnalysis: boolean; scopeCloudAi: boolean; authorizedAt: string; revokedAt: string | null }>;
  redaction: { filesWithRedactedSecrets: number; evidenceItems: number; findings: number };
}

// Report filenames repeat across runs (01/02/03 per run), so the archive entry
// must be namespaced by run or extraction would overwrite files.
export function reportExportPath(report: { runId: string; filename: string }): string {
  const safeRun = report.runId.replace(/[^A-Za-z0-9_-]/g, '_');
  const safeName = report.filename.replace(/[\\/:*?"<>|]/g, '_');
  return `reports/${safeRun}/${safeName}`;
}

export function buildProjectExportManifest(db: DatabaseSync, projectId: string, now = new Date()): ProjectExportManifest {
  const project = db.prepare('SELECT * FROM projects WHERE id=?').get(projectId) as Record<string, unknown> | undefined;
  if (!project) throw new Error('Project not found.');

  const snapshots = db.prepare('SELECT * FROM snapshots WHERE project_id=? ORDER BY created_at').all(projectId) as Array<Record<string, unknown>>;
  const snapshotIds = snapshots.map((row) => String(row.id));
  const placeholders = snapshotIds.map(() => '?').join(',') || "''";
  const redactedFiles = snapshotIds.length
    ? Number((db.prepare(`SELECT COUNT(*) AS n FROM imported_files WHERE snapshot_id IN (${placeholders}) AND has_secrets_redacted=1`)
        .get(...snapshotIds) as { n: number }).n)
    : 0;
  const evidenceItems = snapshotIds.length
    ? Number((db.prepare(`SELECT COUNT(*) AS n FROM evidence WHERE snapshot_id IN (${placeholders})`)
        .get(...snapshotIds) as { n: number }).n)
    : 0;

  const findingsByRun = new Map(
    (db.prepare('SELECT run_id, COUNT(*) AS n FROM findings GROUP BY run_id').all() as Array<{ run_id: string; n: number }>)
      .map((row) => [row.run_id, Number(row.n)]),
  );
  const runs = db.prepare('SELECT id, status, selected_model, created_at, completed_at FROM analysis_runs WHERE project_id=? ORDER BY created_at')
    .all(projectId) as Array<{ id: string; status: string; selected_model: string; created_at: string; completed_at: string | null }>;

  const reports = db.prepare(
    `SELECT r.id, r.run_id, r.filename, r.status, r.storage_rel_path, r.file_size_bytes, r.sha256
     FROM reports r JOIN analysis_runs a ON a.id=r.run_id WHERE a.project_id=? ORDER BY r.report_number`,
  ).all(projectId) as Array<{ id: string; run_id: string; filename: string; status: string; storage_rel_path: string; file_size_bytes: number; sha256: string }>;

  const conversations = db.prepare(
    `SELECT c.id, c.title, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id) AS n
     FROM conversations c WHERE c.project_id=? ORDER BY c.updated_at DESC`,
  ).all(projectId) as Array<{ id: string; title: string; n: number }>;

  const authorizations = db.prepare(
    'SELECT id, provider_name, scope_static_analysis, scope_cloud_ai, authorized_at, revoked_at FROM authorizations WHERE project_id=? ORDER BY authorized_at',
  ).all(projectId) as Array<Record<string, unknown>>;

  return {
    tool: { name: 'AEGIS', version: AEGIS_VERSION },
    format: 'aegis-project-export/1',
    exportedAt: now.toISOString(),
    project: {
      id: String(project.id),
      name: String(project.name),
      originalFilename: String(project.original_filename),
      archiveSizeBytes: Number(project.archive_size_bytes),
      fingerprintSha256: String(project.fingerprint_sha256),
      cloudAiAuthorized: Number(project.cloud_ai_authorized) === 1,
      createdAt: String(project.created_at),
      updatedAt: String(project.updated_at),
    },
    snapshots: snapshots.map((row) => ({
      id: String(row.id),
      storageRelPath: String(row.storage_rel_path),
      totalEntries: Number(row.total_entries),
      meaningfulFileCount: Number(row.meaningful_file_count),
      excludedFileCount: Number(row.excluded_file_count),
      totalBytes: Number(row.total_bytes),
      filesWithRedactedSecrets: Number((db.prepare('SELECT COUNT(*) AS n FROM imported_files WHERE snapshot_id=? AND has_secrets_redacted=1')
        .get(String(row.id)) as { n: number }).n),
    })),
    runs: runs.map((row) => ({
      id: row.id,
      status: row.status,
      selectedModel: row.selected_model,
      createdAt: row.created_at,
      completedAt: row.completed_at,
      findings: findingsByRun.get(row.id) ?? 0,
    })),
    reports: reports.map((row) => ({
      id: row.id,
      runId: row.run_id,
      filename: row.filename,
      status: row.status,
      storageRelPath: row.storage_rel_path,
      fileSizeBytes: Number(row.file_size_bytes),
      sha256: row.sha256,
    })),
    conversations: conversations.map((row) => ({ id: row.id, title: row.title, messages: Number(row.n) })),
    authorizations: authorizations.map((row) => ({
      id: String(row.id),
      providerName: row.provider_name ? String(row.provider_name) : null,
      scopeStaticAnalysis: Number(row.scope_static_analysis) === 1,
      scopeCloudAi: Number(row.scope_cloud_ai) === 1,
      authorizedAt: String(row.authorized_at),
      revokedAt: row.revoked_at ? String(row.revoked_at) : null,
    })),
    redaction: {
      filesWithRedactedSecrets: redactedFiles,
      evidenceItems,
      findings: [...findingsByRun.values()].reduce((sum, count) => sum + count, 0),
    },
  };
}
