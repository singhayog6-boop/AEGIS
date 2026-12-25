import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

export const AEGIS_DATA_ROOT = path.resolve(
  process.env.VITEST ? fs.mkdtempSync(path.join(os.tmpdir(),'aegis-vitest-')) : process.env.AEGIS_DATA_DIR || path.join(process.cwd(), 'aegis-data'),
);

export const STORAGE_PATHS = {
  root: AEGIS_DATA_ROOT,
  dbFile: path.join(AEGIS_DATA_ROOT, 'aegis.sqlite'),
  uploadsTemp: path.join(AEGIS_DATA_ROOT, 'uploads-tmp'),
  snapshotsDir: path.join(AEGIS_DATA_ROOT, 'snapshots'),
  reportsDir: path.join(AEGIS_DATA_ROOT, 'reports'),
  rulePacksDir: path.join(AEGIS_DATA_ROOT, 'rule-packs'),
};

export function ensureProtectedStorageDirs(): void {
  for (const dir of Object.values(STORAGE_PATHS)) {
    if (dir === STORAGE_PATHS.dbFile) continue;
    fs.mkdirSync(dir, { recursive: true });
  }
  hardenDataRootPermissions();
}

// The data root holds provider keys, source snapshots and reports. Restrict it
// to the current user (and SYSTEM on Windows) so another local account cannot
// read it. This is filesystem protection, not encryption: the database is still
// plaintext at rest.
export function hardenDataRootPermissions(root = AEGIS_DATA_ROOT): void {
  if (process.platform === 'win32') {
    const user = process.env.USERNAME;
    if (!user) return;
    try {
      execFileSync('icacls', [root, '/inheritance:r', '/grant:r', `${user}:(OI)(CI)F`, 'SYSTEM:(OI)(CI)F'], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 15_000,
      });
    } catch {
      // Best effort: a locked-down or redirected folder may refuse ACL edits.
    }
    return;
  }
  fs.chmodSync(root, 0o700);
  if (fs.existsSync(STORAGE_PATHS.dbFile)) fs.chmodSync(STORAGE_PATHS.dbFile, 0o600);
}

export const ARCHIVE_LIMITS = {
  maxUploadBytes: 50 * 1024 * 1024, // 50 MB compressed ZIP
  maxExpandedBytes: 150 * 1024 * 1024, // 150 MB uncompressed limit
  maxFileCount: 3000,
  maxCompressionRatio: 100, // Zip bomb guard
  maxSingleFileBytes: 2 * 1024 * 1024, // 2 MB per source file indexed
  maxNestedArchiveCount: 5,
};

export const AI_LIMITS = {
  defaultFreeModel: process.env.AEGIS_GEMINI_MODEL?.trim() || '',
  requestTimeoutMs: 45_000,
  maxRetries: 2,
  maxConcurrentRequests: 2,
  maxFilesPerBatch: 18,
  maxContextCharsPerBatch: 36_000,
  paidFallbackAllowed: false,
};

// Keep in step with package.json; used in exported machine-readable artifacts.
export const AEGIS_VERSION = '1.0.0';

export const SERVER_CONFIG = {
  port: Number(process.env.PORT || 3000),
  host: process.env.AEGIS_BIND_HOST || '127.0.0.1',
  isProduction: process.argv.includes('--production') || process.env.NODE_ENV === 'production',
  appUrl: process.env.APP_URL || '',
};
