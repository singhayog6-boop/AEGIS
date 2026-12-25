import type { DatabaseSync } from 'node:sqlite';

// Read side of the audit trail. The table is append-only; this module only
// filters and resolves actor names, and never exposes anything but stored rows.
export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  target: string;
  detail: Record<string, unknown>;
  createdAt: string;
}

export function listAuditLog(
  db: DatabaseSync,
  options: { limit?: number; offset?: number; action?: string } = {},
): AuditLogEntry[] {
  const requested = Math.trunc(options.limit ?? 50);
  const limit = Math.min(Math.max(Number.isFinite(requested) ? requested : 50, 1), 200);
  const requestedOffset = Math.trunc(options.offset ?? 0);
  const offset = Math.max(Number.isFinite(requestedOffset) ? requestedOffset : 0, 0);
  // Only a literal prefix is supported; strip anything that could act as a LIKE wildcard.
  const action = String(options.action ?? '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 64);

  const rows = (action
    ? db.prepare(
        `SELECT a.*, u.username FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
         WHERE a.action LIKE ? ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
      ).all(`${action}%`, limit, offset)
    : db.prepare(
        `SELECT a.*, u.username FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
         ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
      ).all(limit, offset)) as unknown as Array<Record<string, unknown>>;

  return rows.map((row) => {
    let detail: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(String(row.detail_json || '{}'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) detail = parsed as Record<string, unknown>;
    } catch {
      detail = {};
    }
    return {
      id: String(row.id),
      actorId: row.actor_id ? String(row.actor_id) : null,
      actorName: row.username ? String(row.username) : null,
      action: String(row.action),
      target: String(row.target),
      detail,
      createdAt: String(row.created_at),
    };
  });
}
