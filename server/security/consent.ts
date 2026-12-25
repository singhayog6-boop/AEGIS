import type {DatabaseSync} from 'node:sqlite';

export function mayTransfer(db:DatabaseSync, project:string, snapshot:string) {
  return !!db.prepare(`SELECT 1 FROM authorizations a
    JOIN snapshots s ON s.id=a.snapshot_id AND s.project_id=a.project_id
    JOIN projects p ON p.id=s.project_id
    WHERE p.id=? AND s.id=? AND p.cloud_ai_authorized=1 AND a.scope_cloud_ai=1
    AND a.scope_static_analysis=1 AND a.provider_name IN ('gemini','openrouter') AND a.revoked_at IS NULL`).get(project,snapshot);
}

// Counts for the privacy panel: how many projects have cloud transfer enabled
// and how many consent records are active or revoked.
export function consentSummary(db:DatabaseSync): { total:number; cloudAuthorized:number; activeAuthorizations:number; revokedAuthorizations:number } {
  const count = (sql: string) => Number((db.prepare(sql).get() as { n: number }).n);
  return {
    total: count('SELECT COUNT(*) AS n FROM projects'),
    cloudAuthorized: count('SELECT COUNT(*) AS n FROM projects WHERE cloud_ai_authorized=1'),
    activeAuthorizations: count('SELECT COUNT(*) AS n FROM authorizations WHERE revoked_at IS NULL'),
    revokedAuthorizations: count('SELECT COUNT(*) AS n FROM authorizations WHERE revoked_at IS NOT NULL'),
  };
}
