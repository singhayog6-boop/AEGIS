import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';
import {
  ANALYSIS_CACHE,
  pruneFileAnalysisCache,
  readCachedFileAnalysis,
  writeCachedFileAnalysis,
} from '../server/analysis/analysisCache.ts';

const SHA = 'a'.repeat(64);

function fixture(): { db: DatabaseSync; parsed: ReturnType<typeof analyzeSingleFile>; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-cache-'));
  const db = new DatabaseSync(path.join(dir, 'cache.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const abs = path.join(dir, 'a.ts');
  fs.writeFileSync(abs, 'export function alpha() { return 1; }\n');
  const parsed = analyzeSingleFile('src/a.ts', abs, fs.statSync(abs).size, SHA);
  return { db, parsed, dir };
}

describe('file analysis cache', () => {
  it('returns the same parse result for the same path, hash and limit', () => {
    const { db, parsed, dir } = fixture();
    try {
      expect(writeCachedFileAnalysis(db, 'src/a.ts', SHA, 2048, parsed)).toBe(true);
      const cached = readCachedFileAnalysis(db, 'src/a.ts', SHA, 2048);
      expect(cached).not.toBeNull();
      expect(cached).toMatchObject({ relativePath: 'src/a.ts', sha256: SHA, lineCount: parsed.lineCount });
      expect(cached?.functions).toEqual(parsed.functions);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('misses when content or the size limit changes', () => {
    const { db, parsed, dir } = fixture();
    try {
      writeCachedFileAnalysis(db, 'src/a.ts', SHA, 2048, parsed);
      expect(readCachedFileAnalysis(db, 'src/a.ts', 'b'.repeat(64), 2048)).toBeNull();
      expect(readCachedFileAnalysis(db, 'src/a.ts', SHA, 4096)).toBeNull();
      expect(readCachedFileAnalysis(db, 'src/b.ts', SHA, 2048)).toBeNull();
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ignores a corrupt payload and refuses oversized files', () => {
    const { db, parsed, dir } = fixture();
    try {
      writeCachedFileAnalysis(db, 'src/a.ts', SHA, 2048, parsed);
      db.prepare("UPDATE file_analysis_cache SET payload_json='{bad'").run();
      expect(readCachedFileAnalysis(db, 'src/a.ts', SHA, 2048)).toBeNull();

      const oversized = { ...parsed, sizeBytes: ANALYSIS_CACHE.maxFileBytes + 1 };
      expect(writeCachedFileAnalysis(db, 'src/big.ts', SHA, 2048, oversized)).toBe(false);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('prunes expired entries first and then the oldest overflow', () => {
    const { db, parsed, dir } = fixture();
    try {
      for (const name of ['a', 'b', 'c']) writeCachedFileAnalysis(db, `src/${name}.ts`, SHA, 2048, parsed);
      db.prepare("UPDATE file_analysis_cache SET created_at='2020-01-01T00:00:00.000Z' WHERE relative_path='src/a.ts'").run();
      expect(pruneFileAnalysisCache(db, { maxAgeMs: 1000 })).toBe(1);
      expect(pruneFileAnalysisCache(db, { maxAgeMs: 10 * 365 * 86_400_000, maxEntries: 1 })).toBe(1);
      const left = db.prepare('SELECT COUNT(*) AS n FROM file_analysis_cache').get() as { n: number };
      expect(Number(left.n)).toBe(1);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
