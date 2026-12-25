import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { ParsedFileAnalysis } from './fileTypes.ts';

// Content-addressed cache for the per-file parse result. The key includes the
// relative path, the file SHA-256, the size limit and the parser version, so a
// changed file, a changed limit or changed parser code all miss the cache.
// Cross-file passes (architecture, taint, evidence graph) always run on the
// full file set, so a changed shared module can never produce stale results.
// Bump parserVersion whenever fileIntelligence output changes.
export const ANALYSIS_CACHE = {
  parserVersion: 1,
  maxFileBytes: 256 * 1024,
  maxEntries: 20_000,
  maxAgeMs: 30 * 24 * 60 * 60 * 1000,
} as const;

function cacheKey(relativePath: string, sha256: string, maxBytes: number): string {
  return crypto
    .createHash('sha1')
    .update(`${ANALYSIS_CACHE.parserVersion}:${maxBytes}:${relativePath}:${sha256}`)
    .digest('hex');
}

export function readCachedFileAnalysis(
  db: DatabaseSync,
  relativePath: string,
  sha256: string,
  maxBytes: number,
): ParsedFileAnalysis | null {
  if (!sha256) return null;
  const row = db.prepare('SELECT payload_json FROM file_analysis_cache WHERE cache_key=?')
    .get(cacheKey(relativePath, sha256, maxBytes)) as { payload_json: string } | undefined;
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.payload_json) as ParsedFileAnalysis;
    // Defensive: never serve a payload that describes different content.
    return parsed && parsed.relativePath === relativePath && parsed.sha256 === sha256 ? parsed : null;
  } catch {
    return null;
  }
}

export function writeCachedFileAnalysis(
  db: DatabaseSync,
  relativePath: string,
  sha256: string,
  maxBytes: number,
  parsed: ParsedFileAnalysis,
): boolean {
  if (!sha256 || parsed.sizeBytes > ANALYSIS_CACHE.maxFileBytes) return false;
  db.prepare(
    `INSERT OR REPLACE INTO file_analysis_cache
     (cache_key, relative_path, sha256, max_bytes, parser_version, payload_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    cacheKey(relativePath, sha256, maxBytes),
    relativePath,
    sha256,
    maxBytes,
    ANALYSIS_CACHE.parserVersion,
    JSON.stringify(parsed),
    new Date().toISOString(),
  );
  return true;
}

export function pruneFileAnalysisCache(
  db: DatabaseSync,
  options: { now?: number; maxAgeMs?: number; maxEntries?: number } = {},
): number {
  const now = options.now ?? Date.now();
  const maxAgeMs = options.maxAgeMs ?? ANALYSIS_CACHE.maxAgeMs;
  const maxEntries = options.maxEntries ?? ANALYSIS_CACHE.maxEntries;
  const cutoff = new Date(now - maxAgeMs).toISOString();
  const expired = db.prepare('DELETE FROM file_analysis_cache WHERE created_at < ?').run(cutoff);
  const total = Number((db.prepare('SELECT COUNT(*) AS n FROM file_analysis_cache').get() as { n: number }).n);
  let evicted = 0;
  if (total > maxEntries) {
    const excess = total - maxEntries;
    const removed = db.prepare(
      `DELETE FROM file_analysis_cache WHERE cache_key IN
       (SELECT cache_key FROM file_analysis_cache ORDER BY created_at ASC LIMIT ?)`,
    ).run(excess);
    evicted = Number(removed.changes ?? 0);
  }
  return Number(expired.changes ?? 0) + evicted;
}
