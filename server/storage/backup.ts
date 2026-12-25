import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface BackupResult {
  path: string;
  bytes: number;
  integrity: string;
}

// Copies the live SQLite database with VACUUM INTO: a single consistent
// snapshot even while the server keeps writing (WAL). The source is checked
// for corruption first, and an existing backup is never overwritten.
// Secrets that must never travel inside a backup file. Restoring a backup
// requires entering the provider key again (documented in README).
const BACKUP_STRIPPED_SETTINGS = ['openrouter_session'];

export function backupDatabase(
  dbPath: string,
  backupDir: string,
  now = new Date(),
  options: { stripSecrets?: boolean } = {},
): BackupResult {
  if (!fs.existsSync(dbPath)) throw new Error(`Database not found: ${dbPath}`);
  fs.mkdirSync(backupDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    const row = db.prepare('PRAGMA integrity_check').get() as Record<string, unknown> | undefined;
    const integrity = String(Object.values(row ?? {})[0] ?? 'unknown');
    if (integrity !== 'ok') throw new Error(`Integrity check failed: ${integrity}`);
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..+$/, '').replace('T', '-');
    const target = path.join(backupDir, `aegis-${stamp}.sqlite`);
    if (fs.existsSync(target)) throw new Error(`Backup already exists: ${target}`);
    // VACUUM INTO does not accept bound parameters, so the literal is escaped.
    db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
    if (options.stripSecrets !== false) {
      const copy = new DatabaseSync(target);
      try {
        const remove = copy.prepare('DELETE FROM settings WHERE key=?');
        for (const key of BACKUP_STRIPPED_SETTINGS) remove.run(key);
      } finally {
        copy.close();
      }
    }
    return { path: target, bytes: fs.statSync(target).size, integrity };
  } finally {
    db.close();
  }
}
