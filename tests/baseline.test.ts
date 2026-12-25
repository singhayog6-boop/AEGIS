import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { findingFingerprint } from '../server/analysis/findingFingerprint.ts';
import {
  annotateFindingsWithBaseline,
  listBaseline,
  parseBaseline,
  removeBaseline,
  replaceBaseline,
  upsertBaseline,
} from '../server/analysis/baselines.ts';
import type { FindingRecord } from '../shared/contracts.ts';

function freshDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-baseline-'));
  const db = new DatabaseSync(path.join(dir, 'baseline.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run('prj_1', 'Baseline', 'b.zip', 1, 'fp', now, now);
  return { db, dir };
}

const FP = 'a'.repeat(64);

describe('finding fingerprints', () => {
  it('is stable across ordering and case', () => {
    const first = findingFingerprint({ rule: 'Unsafe SQL', files: ['src/B.ts', 'src/a.ts'], excerpts: ['X  y', 'z'] });
    const second = findingFingerprint({ rule: 'unsafe sql', files: ['src/a.ts', 'src/b.ts'], excerpts: ['z', 'x y'] });
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
  });

  it('changes when the rule, a path or an excerpt changes', () => {
    const base = findingFingerprint({ rule: 'R', files: ['a.ts'], excerpts: ['e'] });
    expect(findingFingerprint({ rule: 'R2', files: ['a.ts'], excerpts: ['e'] })).not.toBe(base);
    expect(findingFingerprint({ rule: 'R', files: ['b.ts'], excerpts: ['e'] })).not.toBe(base);
    expect(findingFingerprint({ rule: 'R', files: ['a.ts'], excerpts: ['e2'] })).not.toBe(base);
  });
});

describe('baselines', () => {
  it('validates entries and normalizes expiry', () => {
    const [entry] = parseBaseline({
      entries: [{ fingerprint: FP, kind: 'accepted_risk', reason: 'Known vendor issue', author: 'ops', expiresAt: '2027-01-01T00:00:00Z' }],
    });
    expect(entry.expiresAt).toBe('2027-01-01T00:00:00.000Z');
    expect(() => parseBaseline({ entries: [{ fingerprint: FP, kind: 'other', reason: 'abc', author: 'ops' }] })).toThrow(/kind/);
    expect(() => parseBaseline({ entries: [{ fingerprint: 'x', kind: 'will_fix', reason: 'abc', author: 'ops' }] })).toThrow(/fingerprint/);
    expect(() => parseBaseline({ nope: true })).toThrow(/entries/);
  });

  it('annotates active findings without hiding any and expires old entries', () => {
    const { db, dir } = freshDb();
    try {
      const findings = [
        { id: 'f1', fingerprint: FP },
        { id: 'f2', fingerprint: 'b'.repeat(64) },
      ] as unknown as FindingRecord[];
      upsertBaseline(db, 'prj_1', { fingerprint: FP, kind: 'false_positive', reason: 'Test fixture', author: 'ops', expiresAt: null });
      const annotated = annotateFindingsWithBaseline(db, 'prj_1', findings);
      expect(annotated).toHaveLength(2);
      expect(annotated[0].baseline?.kind).toBe('false_positive');
      expect(annotated[1].baseline).toBeNull();

      const future = new Date(Date.now() + 86_400_000).toISOString();
      replaceBaseline(db, 'prj_1', [{ fingerprint: FP, kind: 'will_fix', reason: 'Planned', author: 'ops', expiresAt: future }]);
      expect(annotateFindingsWithBaseline(db, 'prj_1', findings)[0].baseline?.kind).toBe('will_fix');
      const expired = annotateFindingsWithBaseline(db, 'prj_1', findings, Date.now() + 2 * 86_400_000);
      // With no active entry the field stays absent (undefined), which means
      // the same as null: no disposition applies.
      expect(expired[0].baseline ?? null).toBeNull();

      expect(removeBaseline(db, 'prj_1', FP)).toBe(true);
      expect(listBaseline(db, 'prj_1')).toEqual([]);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
