import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { audit, createUser } from '../server/auth/authService.ts';
import { listAuditLog } from '../server/auth/auditQuery.ts';

function freshDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-auditlog-'));
  const db = new DatabaseSync(path.join(dir, 'audit.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  return { db, dir };
}

describe('audit log query', () => {
  it('returns newest first with resolved actor names and parsed details', () => {
    const { db, dir } = freshDb();
    try {
      const admin = createUser(db, 'auditor', 'longpassword1', 'admin');
      audit(db, admin.id, 'project.delete', 'prj_1', { role: 'admin' });
      audit(db, null, 'auth.login_failed', 'alice', { failures: 2 });
      db.prepare("UPDATE audit_log SET created_at='2026-12-19T09:00:00.000Z' WHERE action='auth.login_failed'").run();
      db.prepare("UPDATE audit_log SET created_at='2026-12-19T10:00:00.000Z' WHERE action='project.delete'").run();

      const entries = listAuditLog(db);
      expect(entries.map((entry) => entry.action)).toEqual(['project.delete', 'auth.login_failed']);
      expect(entries[0]).toMatchObject({ actorName: 'auditor', target: 'prj_1', detail: { role: 'admin' } });
      expect(entries[1]).toMatchObject({ actorId: null, actorName: null, detail: { failures: 2 } });
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('filters by literal action prefix and clamps paging', () => {
    const { db, dir } = freshDb();
    try {
      audit(db, null, 'auth.login_failed', 'a');
      audit(db, null, 'auth.login_lockout', 'b');
      audit(db, null, 'project.delete', 'c');
      expect(listAuditLog(db, { action: 'auth.' }).map((entry) => entry.action).sort())
        .toEqual(['auth.login_failed', 'auth.login_lockout']);
      // A LIKE wildcard in the filter is stripped, so it cannot match everything.
      expect(listAuditLog(db, { action: '%' })).toHaveLength(3);
      expect(listAuditLog(db, { limit: 10_000 })).toHaveLength(3);
      expect(listAuditLog(db, { limit: -5, offset: -1 })).toHaveLength(1);
      expect(listAuditLog(db, { limit: 1, offset: 1 })).toHaveLength(1);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps a corrupt detail_json from breaking the list', () => {
    const { db, dir } = freshDb();
    try {
      db.prepare("INSERT INTO audit_log (id,actor_id,action,target,detail_json,created_at) VALUES ('aud_bad',NULL,'x.y','t','{bad',?)")
        .run(new Date().toISOString());
      const [entry] = listAuditLog(db);
      expect(entry).toMatchObject({ action: 'x.y', detail: {} });
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
