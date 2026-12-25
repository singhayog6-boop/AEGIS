import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { createUser, login, loginWithProtection, purgeExpiredSessions, setAuthEnabled, userForToken } from '../server/auth/authService.ts';

function freshDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-auth-'));
  const db = new DatabaseSync(path.join(dir, 'auth.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  return { db, dir };
}

describe('sign-in throttling', () => {
  it('locks an account after five failures, even for a correct password', async () => {
    const { db, dir } = freshDb();
    try {
      createUser(db, 'alice', 'longpassword1', 'operator');
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const result = await loginWithProtection(db, 'alice', 'wrong-password', 'client-lockout');
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.status).toBe(401);
      }
      const locked = await loginWithProtection(db, 'alice', 'longpassword1', 'client-lockout');
      expect(locked.ok).toBe(false);
      if (!locked.ok) {
        expect(locked.status).toBe(429);
        expect(locked.error).toContain('Too many failed sign-in attempts');
      }
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps other clients unaffected and clears state after a success', async () => {
    const { db, dir } = freshDb();
    try {
      createUser(db, 'bob', 'longpassword1', 'viewer');
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await loginWithProtection(db, 'bob', 'wrong-password', 'client-one');
      }
      const other = await loginWithProtection(db, 'bob', 'longpassword1', 'client-two');
      expect(other.ok).toBe(true);
      const sameClient = await loginWithProtection(db, 'bob', 'longpassword1', 'client-one');
      expect(sameClient.ok).toBe(true);
      const again = await loginWithProtection(db, 'bob', 'wrong-password', 'client-one');
      expect(again.ok).toBe(false);
      if (!again.ok) expect(again.status).toBe(401);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('invalidates all sessions when auth is disabled', () => {
    const { db, dir } = freshDb();
    try {
      const user = createUser(db, 'carol', 'longpassword1', 'operator');
      const result = login(db, 'carol', 'longpassword1');
      expect(result).not.toBeNull();
      expect(userForToken(db, result!.token)?.id).toBe(user.id);
      setAuthEnabled(db, false);
      expect(userForToken(db, result!.token)).toBeNull();
      setAuthEnabled(db, true);
      expect(userForToken(db, result!.token)).toBeNull();
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('creates the analyst triage role', () => {
    const { db, dir } = freshDb();
    try {
      const analyst = createUser(db, 'eve', 'longpassword1', 'analyst');
      expect(analyst.role).toBe('analyst');
      expect(login(db, 'eve', 'longpassword1')?.user.role).toBe('analyst');
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('purges expired sessions and keeps valid ones', () => {
    const { db, dir } = freshDb();
    try {
      createUser(db, 'dave', 'longpassword1', 'admin');
      const first = login(db, 'dave', 'longpassword1')!;
      const second = login(db, 'dave', 'longpassword1')!;
      db.prepare('UPDATE auth_sessions SET expires_at=? WHERE token=?')
        .run(new Date(Date.now() - 1000).toISOString(), first.token);
      expect(purgeExpiredSessions(db)).toBe(1);
      expect(userForToken(db, first.token)).toBeNull();
      expect(userForToken(db, second.token)?.username).toBe('dave');
      const remaining = db.prepare('SELECT COUNT(*) AS n FROM auth_sessions').get() as { n: number };
      expect(Number(remaining.n)).toBe(1);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
