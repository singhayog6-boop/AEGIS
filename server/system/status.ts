import fs from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import { AEGIS_VERSION, SERVER_CONFIG, STORAGE_PATHS } from '../config.ts';
import { redactSecrets } from '../security/secretRedactor.ts';

// Operational snapshot for the local admin: queue state, active stages and
// recent failures. Read-only, and error text is redacted before it leaves the
// database even though it was already stored locally.
export interface SystemStatus {
  version: string;
  nodeVersion: string;
  uptimeSeconds: number;
  memoryRssMb: number;
  port: number;
  production: boolean;
  databaseFileBytes: number;
  runsByStatus: Record<string, number>;
  activeStages: number;
  recentFailures: Array<{
    id: string;
    projectId: string;
    status: string;
    errorMessage: string | null;
    completedAt: string | null;
  }>;
}

export function getSystemStatus(db: DatabaseSync): SystemStatus {
  const runsByStatus: Record<string, number> = {};
  for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM analysis_runs GROUP BY status ORDER BY status').all() as Array<{ status: string; n: number }>) {
    runsByStatus[row.status] = Number(row.n);
  }
  const activeStages = Number(
    (db.prepare("SELECT COUNT(*) AS n FROM analysis_stages WHERE status IN ('QUEUED','RUNNING')").get() as { n: number }).n,
  );
  const failures = db.prepare(
    `SELECT id, project_id, status, error_message, completed_at FROM analysis_runs
     WHERE status IN ('FAILED','BLOCKED') ORDER BY created_at DESC LIMIT 5`,
  ).all() as Array<{ id: string; project_id: string; status: string; error_message: string | null; completed_at: string | null }>;

  return {
    version: AEGIS_VERSION,
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    port: SERVER_CONFIG.port,
    production: SERVER_CONFIG.isProduction,
    databaseFileBytes: fs.existsSync(STORAGE_PATHS.dbFile) ? fs.statSync(STORAGE_PATHS.dbFile).size : 0,
    runsByStatus,
    activeStages,
    recentFailures: failures.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      status: row.status,
      errorMessage: row.error_message ? redactSecrets(row.error_message).redactedText.slice(0, 300) : null,
      completedAt: row.completed_at,
    })),
  };
}
