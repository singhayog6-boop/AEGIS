import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { BaselineEntry, BaselineKind, FindingRecord } from '../../shared/contracts.ts';

// A baseline records a deliberate disposition for a finding (accepted risk,
// false positive, will fix). It never deletes or hides a finding row: it is
// attached at read/report time and expires on its own date.
export const BASELINE_KINDS: BaselineKind[] = ['accepted_risk', 'false_positive', 'will_fix'];
const MAX_ENTRIES = 500;

function requireString(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new Error(`Baseline ${field} must be ${min}-${max} characters.`);
  }
  return value.trim();
}

export function parseBaseline(input: unknown): BaselineEntry[] {
  const raw = Array.isArray(input)
    ? input
    : input && typeof input === 'object' && Array.isArray((input as { entries?: unknown }).entries)
      ? (input as { entries: unknown[] }).entries
      : null;
  if (!raw) throw new Error('Baseline must be an array or an object with an entries array.');
  if (raw.length > MAX_ENTRIES) throw new Error(`Baseline has more than ${MAX_ENTRIES} entries.`);
  return raw.map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error(`Baseline entry ${index + 1} is not an object.`);
    const record = item as Record<string, unknown>;
    const fingerprint = requireString(record.fingerprint, 'fingerprint', 64, 64);
    if (!/^[a-f0-9]{64}$/.test(fingerprint)) throw new Error(`Baseline entry ${index + 1}: fingerprint must be 64 lowercase hex characters.`);
    const kind = record.kind;
    if (typeof kind !== 'string' || !BASELINE_KINDS.includes(kind as BaselineKind)) {
      throw new Error(`Baseline entry ${index + 1}: kind must be one of ${BASELINE_KINDS.join(', ')}.`);
    }
    const reason = requireString(record.reason, 'reason', 3, 500);
    const author = requireString(record.author, 'author', 1, 100);
    let expiresAt: string | null = null;
    if (record.expiresAt !== null && record.expiresAt !== undefined && record.expiresAt !== '') {
      if (typeof record.expiresAt !== 'string' || !Number.isFinite(Date.parse(record.expiresAt))) {
        throw new Error(`Baseline entry ${index + 1}: expiresAt must be an ISO date or null.`);
      }
      expiresAt = new Date(record.expiresAt).toISOString();
    }
    return { fingerprint, kind: kind as BaselineKind, reason, author, expiresAt };
  });
}

export function listBaseline(db: DatabaseSync, projectId: string): BaselineEntry[] {
  return (db.prepare('SELECT fingerprint, kind, reason, author, expires_at FROM finding_baselines WHERE project_id=? ORDER BY updated_at DESC')
    .all(projectId) as Array<{ fingerprint: string; kind: string; reason: string; author: string; expires_at: string | null }>)
    .map((row) => ({
      fingerprint: row.fingerprint,
      kind: row.kind as BaselineKind,
      reason: row.reason,
      author: row.author,
      expiresAt: row.expires_at,
    }));
}

export function replaceBaseline(db: DatabaseSync, projectId: string, entries: BaselineEntry[]): BaselineEntry[] {
  const now = new Date().toISOString();
  db.exec('BEGIN;');
  try {
    db.prepare('DELETE FROM finding_baselines WHERE project_id=?').run(projectId);
    for (const entry of entries) insertEntry(db, projectId, entry, now);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
  return listBaseline(db, projectId);
}

export function upsertBaseline(db: DatabaseSync, projectId: string, entry: BaselineEntry): BaselineEntry[] {
  insertEntry(db, projectId, entry, new Date().toISOString());
  return listBaseline(db, projectId);
}

export function removeBaseline(db: DatabaseSync, projectId: string, fingerprint: string): boolean {
  const result = db.prepare('DELETE FROM finding_baselines WHERE project_id=? AND fingerprint=?').run(projectId, fingerprint);
  return Number(result.changes ?? 0) > 0;
}

function insertEntry(db: DatabaseSync, projectId: string, entry: BaselineEntry, now: string): void {
  db.prepare(
    `INSERT INTO finding_baselines (id, project_id, fingerprint, kind, reason, author, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(project_id, fingerprint) DO UPDATE SET
       kind=excluded.kind, reason=excluded.reason, author=excluded.author,
       expires_at=excluded.expires_at, updated_at=excluded.updated_at`,
  ).run(`bl_${crypto.randomBytes(8).toString('hex')}`, projectId, entry.fingerprint, entry.kind, entry.reason, entry.author, entry.expiresAt, now, now);
}

export function annotateFindingsWithBaseline(
  db: DatabaseSync,
  projectId: string,
  findings: FindingRecord[],
  now = Date.now(),
): FindingRecord[] {
  if (!projectId) return findings;
  const active = new Map(
    listBaseline(db, projectId)
      .filter((entry) => !entry.expiresAt || Date.parse(entry.expiresAt) > now)
      .map((entry) => [entry.fingerprint, entry]),
  );
  if (!active.size) return findings;
  return findings.map((finding) => ({ ...finding, baseline: active.get(finding.fingerprint) ?? null }));
}
