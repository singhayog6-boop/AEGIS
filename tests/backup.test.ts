import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { backupDatabase } from '../server/storage/backup.ts';

function freshDb(): { dbPath: string; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-backup-'));
  const dbPath = path.join(dir, 'aegis.sqlite');
  const db = new DatabaseSync(dbPath);
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  db.prepare("INSERT OR REPLACE INTO settings (key,value_json) VALUES ('backup_probe','\"kept\"')").run();
  db.close();
  return { dbPath, dir };
}

describe('database backup', () => {
  it('writes a consistent, openable copy with the data intact', () => {
    const { dbPath, dir } = freshDb();
    try {
      const result = backupDatabase(dbPath, path.join(dir, 'backups'));
      expect(result.integrity).toBe('ok');
      expect(result.bytes).toBeGreaterThan(0);
      const copy = new DatabaseSync(result.path);
      try {
        const row = copy.prepare("SELECT value_json FROM settings WHERE key='backup_probe'").get() as { value_json: string };
        expect(row.value_json).toBe('"kept"');
      } finally {
        copy.close();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('strips the saved provider key from the backup but not from the source', () => {
    const { dbPath, dir } = freshDb();
    try {
      const db = new DatabaseSync(dbPath);
      db.prepare("INSERT OR REPLACE INTO settings (key,value_json) VALUES ('openrouter_session',?)")
        .run(JSON.stringify({ key: ['sk-or-', 'v1-SECRETSECRETSECRET'].join(''), model: 'x:free' }));
      db.close();

      const result = backupDatabase(dbPath, path.join(dir, 'backups'));
      const copy = new DatabaseSync(result.path);
      try {
        expect(copy.prepare("SELECT 1 FROM settings WHERE key='openrouter_session'").get()).toBeUndefined();
      } finally {
        copy.close();
      }
      const source = new DatabaseSync(dbPath);
      try {
        expect(source.prepare("SELECT 1 FROM settings WHERE key='openrouter_session'").get()).toBeDefined();
      } finally {
        source.close();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('never overwrites an existing backup and fails clearly for a missing database', () => {
    const { dbPath, dir } = freshDb();
    try {
      const now = new Date('2026-12-19T10:00:00Z');
      const first = backupDatabase(dbPath, path.join(dir, 'backups'), now);
      expect(fs.existsSync(first.path)).toBe(true);
      expect(() => backupDatabase(dbPath, path.join(dir, 'backups'), now)).toThrow(/already exists/i);
      expect(() => backupDatabase(path.join(dir, 'missing.sqlite'), path.join(dir, 'backups'))).toThrow(/not found/i);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
