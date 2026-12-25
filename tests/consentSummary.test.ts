import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { consentSummary } from '../server/security/consent.ts';

function freshDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-consent-'));
  const db = new DatabaseSync(path.join(dir, 'consent.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  return { db, dir };
}

describe('consent summary', () => {
  it('is all zeros on an empty database', () => {
    const { db, dir } = freshDb();
    try {
      expect(consentSummary(db)).toEqual({
        total: 0, cloudAuthorized: 0, activeAuthorizations: 0, revokedAuthorizations: 0,
      });
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('counts authorized projects and active vs revoked consent records', () => {
    const { db, dir } = freshDb();
    try {
      const now = new Date().toISOString();
      for (const [id, authorized] of [['prj_1', 1], ['prj_2', 0]] as const) {
        db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,cloud_ai_authorized,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
          .run(id, id, 'a.zip', 1, 'fp', authorized, now, now);
      }
      const auth = (id: string, project: string, revoked: string | null) =>
        db.prepare('INSERT INTO authorizations (id,project_id,scope_archive_inspection,scope_static_analysis,scope_cloud_ai,provider_name,authorized_at,revoked_at) VALUES (?,?,?,?,?,?,?,?)')
          .run(id, project, 1, 1, 1, 'openrouter', now, revoked);
      auth('auth_1', 'prj_1', null);
      auth('auth_2', 'prj_1', null);
      auth('auth_3', 'prj_1', now);
      expect(consentSummary(db)).toEqual({
        total: 2, cloudAuthorized: 1, activeAuthorizations: 2, revokedAuthorizations: 1,
      });
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
