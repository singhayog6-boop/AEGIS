import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { cleanUploadsTemp, referencedSegments, storageReport } from '../server/storage/diagnostics.ts';

function fixture(): { root: string; db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-storage-'));
  const root = path.join(dir, 'data');
  const write = (rel: string, content: string) => {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
    return full;
  };
  write(path.join('snapshots', 'snp_keep', 'source', 'a.ts'), 'export const a = 1;');
  write(path.join('snapshots', 'snp_orphan', 'source', 'b.ts'), 'orphan');
  write(path.join('reports', 'rep_keep', 'document.docx'), 'docx-bytes');
  write(path.join('reports', 'rep_orphan', 'old.docx'), 'old');
  const old = write(path.join('uploads-tmp', 'stale-upload.zip'), 'stale');
  write(path.join('uploads-tmp', 'fresh-upload.zip'), 'fresh');
  const anHourAgo = Date.now() - 2 * 60 * 60 * 1000;
  fs.utimesSync(old, new Date(anHourAgo), new Date(anHourAgo));

  const db = new DatabaseSync(path.join(dir, 'diag.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  return { root, db, dir };
}

describe('storage diagnostics', () => {
  it('splits referenced paths into top-level names', () => {
    const names = referencedSegments(['snapshots/snp_keep', 'reports\\rep_keep\\document.docx']);
    expect(names.has('snp_keep')).toBe(true);
    expect(names.has('rep_keep')).toBe(true);
    expect(names.has('document.docx')).toBe(true);
    expect(names.has('snp_orphan')).toBe(false);
  });

  it('reports sizes, stale uploads and orphans without deleting anything', () => {
    const { root, db, dir } = fixture();
    try {
      const report = storageReport(db, { root });
      const snapshots = report.directories.find((d) => d.name === 'snapshots')!;
      expect(snapshots.files).toBe(2);
      expect(snapshots.bytes).toBeGreaterThan(0);
      expect(report.uploadsTempStale.files).toEqual(['stale-upload.zip']);
      expect(report.orphanSnapshots.sort()).toEqual(['snp_keep', 'snp_orphan']);
      expect(report.orphanReports.sort()).toEqual(['rep_keep', 'rep_orphan']);
      expect(report.missingEntries).toEqual([]);
      expect(fs.existsSync(path.join(root, 'uploads-tmp', 'stale-upload.zip'))).toBe(true);

      // A row whose files are gone is reported, never silently ignored.
      const now = new Date().toISOString();
      db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
        .run('prj_gone', 'Gone', 'g.zip', 1, 'fp', now, now);
      db.prepare('INSERT INTO snapshots (id,project_id,fingerprint_sha256,storage_rel_path,created_at) VALUES (?,?,?,?,?)')
        .run('snp_gone', 'prj_gone', 'fp', 'snapshots/snp_gone', now);
      const withMissing = storageReport(db, { root });
      expect(withMissing.missingEntries).toEqual(['snapshot snapshots/snp_gone']);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('cleans only stale upload temp files', () => {
    const { root, db, dir } = fixture();
    try {
      const result = cleanUploadsTemp({ root });
      expect(result.deleted).toEqual(['stale-upload.zip']);
      expect(result.bytes).toBeGreaterThan(0);
      expect(fs.existsSync(path.join(root, 'uploads-tmp', 'stale-upload.zip'))).toBe(false);
      expect(fs.existsSync(path.join(root, 'uploads-tmp', 'fresh-upload.zip'))).toBe(true);
      expect(fs.existsSync(path.join(root, 'snapshots', 'snp_orphan'))).toBe(true);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
