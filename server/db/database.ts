import { DatabaseSync } from 'node:sqlite';
import { STORAGE_PATHS, ensureProtectedStorageDirs, AI_LIMITS } from '../config.ts';
import { MIGRATIONS } from './migrations.ts';
import type { SystemSettingsRecord } from '../../shared/contracts.ts';

let dbInstance: DatabaseSync | null = null;

export function getDb(customPath?: string): DatabaseSync {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  ensureProtectedStorageDirs();
  const dbPath = customPath || STORAGE_PATHS.dbFile;
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA synchronous = NORMAL;');
  // Wait for a competing writer instead of failing immediately with SQLITE_BUSY.
  db.exec('PRAGMA busy_timeout = 5000;');

  runMigrations(db);
  seedDefaultSettings(db);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    db.exec('BEGIN;');
    try {
      db.exec(migration.sql);
      db.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      ).run(migration.version, migration.name, new Date().toISOString());
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}

function seedDefaultSettings(db: DatabaseSync): void {
  const existing = db
    .prepare('SELECT value_json FROM settings WHERE key = ?')
    .get('system_settings') as { value_json: string } | undefined;

  if (!existing) {
    const defaults: SystemSettingsRecord = {
      selectedModel: AI_LIMITS.defaultFreeModel,
      cloudAiDefaultConsent: false,
      maxFileSizeKb: 2048,
      maxFilesPerArchive: 3000,
      theme: 'dark',
      redactSecretsInReports: true,
    };
    db.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?)').run(
      'system_settings',
      JSON.stringify(defaults),
    );
  }

  const providerRow = db
    .prepare('SELECT provider FROM provider_metadata WHERE provider = ?')
    .get('gemini') as { provider: string } | undefined;

  if (!providerRow) {
    db.prepare(
      `INSERT INTO provider_metadata (provider, selected_model, last_tested_at, last_latency_ms, operational, last_error, available_models_json)
       VALUES (?, ?, NULL, NULL, NULL, NULL, ?)`,
    ).run(
      'gemini',
      AI_LIMITS.defaultFreeModel,
      JSON.stringify([
      ]),
    );
  }

  // OpenRouter is seeded as a second provider; its key is entered manually in Settings.
  const openRouterRow = db
    .prepare('SELECT provider FROM provider_metadata WHERE provider = ?')
    .get('openrouter') as { provider: string } | undefined;
  if (!openRouterRow) {
    db.prepare(
      `INSERT INTO provider_metadata (provider, selected_model, last_tested_at, last_latency_ms, operational, last_error, available_models_json)
       VALUES (?, ?, NULL, NULL, NULL, NULL, ?)`,
    ).run('openrouter', '', '[]');
  }
}

export function getSystemSettings(db: DatabaseSync): SystemSettingsRecord {
  const row = db
    .prepare('SELECT value_json FROM settings WHERE key = ?')
    .get('system_settings') as { value_json: string } | undefined;
  if (!row) {
    return {
      selectedModel: AI_LIMITS.defaultFreeModel,
      cloudAiDefaultConsent: false,
      maxFileSizeKb: 2048,
      maxFilesPerArchive: 3000,
      theme: 'dark',
      redactSecretsInReports: true,
    };
  }
  const saved=JSON.parse(row.value_json);
  return {...saved,maxFilesPerArchive:Math.min(saved.maxFilesPerArchive,3000),maxFileSizeKb:Math.min(saved.maxFileSizeKb,2048),redactSecretsInReports:true,selectedModel:AI_LIMITS.defaultFreeModel,cloudAiDefaultConsent:false};
}

export function updateSystemSettings(
  db: DatabaseSync,
  patch: Partial<SystemSettingsRecord>,
): SystemSettingsRecord {
  const current = getSystemSettings(db);
  const next: SystemSettingsRecord = { ...current, ...patch, selectedModel:AI_LIMITS.defaultFreeModel,cloudAiDefaultConsent:false,redactSecretsInReports:true };
  db.prepare('INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)').run(
    'system_settings',
    JSON.stringify(next),
  );
  return next;
}
