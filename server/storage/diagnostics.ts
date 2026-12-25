import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { STORAGE_PATHS } from '../config.ts';

export interface DirectoryUsage {
  name: string;
  path: string;
  bytes: number;
  files: number;
}

export interface StorageReport {
  root: string;
  directories: DirectoryUsage[];
  uploadsTempStale: { count: number; bytes: number; files: string[] };
  orphanSnapshots: string[];
  orphanReports: string[];
  // Rows whose stored path no longer exists on disk.
  missingEntries: string[];
}

export interface CleanResult {
  deleted: string[];
  bytes: number;
}

const STALE_UPLOAD_MS = 60 * 60 * 1000; // an in-flight upload is recent

function usage(dir: string): { bytes: number; files: number } {
  let bytes = 0;
  let files = 0;
  if (!fs.existsSync(dir)) return { bytes, files };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = usage(full);
      bytes += nested.bytes;
      files += nested.files;
    } else if (entry.isFile()) {
      bytes += fs.statSync(full).size;
      files += 1;
    }
  }
  return { bytes, files };
}

// Every stored path is relative to the data root (`snapshots/<id>` or
// `reports/<id>/<file>`), so a top-level directory is referenced when any
// segment of a stored path equals its name. False "referenced" is acceptable
// here because orphan cleanup of these directories is not automatic.
export function referencedSegments(storedPaths: string[]): Set<string> {
  const names = new Set<string>();
  for (const stored of storedPaths) {
    for (const segment of String(stored).replace(/\\/g, '/').split('/')) {
      if (segment) names.add(segment);
    }
  }
  return names;
}

function children(dir: string): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).map((entry) => entry.name) : [];
}

export function storageReport(
  db: DatabaseSync,
  options: { root?: string; now?: number; staleAfterMs?: number } = {},
): StorageReport {
  const root = options.root ?? STORAGE_PATHS.root;
  const now = options.now ?? Date.now();
  const staleAfterMs = options.staleAfterMs ?? STALE_UPLOAD_MS;
  const dir = (name: string) => path.join(root, name);

  const snapshotPaths = (db.prepare('SELECT storage_rel_path FROM snapshots').all() as Array<{ storage_rel_path: string }>)
    .map((row) => String(row.storage_rel_path));
  const reportPaths = (db.prepare('SELECT storage_rel_path FROM reports').all() as Array<{ storage_rel_path: string }>)
    .map((row) => String(row.storage_rel_path));
  const snapshotNames = referencedSegments(snapshotPaths);
  const reportNames = referencedSegments(reportPaths);

  const uploadsTemp = dir('uploads-tmp');
  const staleFiles: string[] = [];
  let staleBytes = 0;
  for (const name of children(uploadsTemp)) {
    const full = path.join(uploadsTemp, name);
    const stat = fs.statSync(full);
    if (stat.isFile() && now - stat.mtimeMs > staleAfterMs) {
      staleFiles.push(name);
      staleBytes += stat.size;
    }
  }

  const missingEntries = [
    ...snapshotPaths.filter((stored) => !fs.existsSync(path.join(root, stored))).map((stored) => `snapshot ${stored}`),
    ...reportPaths.filter((stored) => !fs.existsSync(path.join(root, stored))).map((stored) => `report ${stored}`),
  ];

  return {
    root,
    directories: ['snapshots', 'reports', 'uploads-tmp', 'backups', 'rule-packs'].map((name) => ({
      name,
      path: dir(name),
      ...usage(dir(name)),
    })),
    uploadsTempStale: { count: staleFiles.length, bytes: staleBytes, files: staleFiles },
    orphanSnapshots: children(dir('snapshots')).filter((name) => !snapshotNames.has(name)),
    orphanReports: children(dir('reports')).filter((name) => !reportNames.has(name)),
    missingEntries,
  };
}

// Only temporary upload files are ever deleted automatically, and only when
// they are older than an hour. Snapshot and report orphans are reported for a
// human decision instead.
export function cleanUploadsTemp(options: { root?: string; now?: number; staleAfterMs?: number } = {}): CleanResult {
  const root = options.root ?? STORAGE_PATHS.root;
  const now = options.now ?? Date.now();
  const staleAfterMs = options.staleAfterMs ?? STALE_UPLOAD_MS;
  const uploadsTemp = path.join(root, 'uploads-tmp');
  const deleted: string[] = [];
  let bytes = 0;
  for (const name of children(uploadsTemp)) {
    const full = path.join(uploadsTemp, name);
    const stat = fs.statSync(full);
    if (!stat.isFile() || now - stat.mtimeMs <= staleAfterMs) continue;
    bytes += stat.size;
    fs.rmSync(full, { force: true });
    deleted.push(name);
  }
  return { deleted, bytes };
}
