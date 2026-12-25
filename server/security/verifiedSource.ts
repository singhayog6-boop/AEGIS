import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ARCHIVE_LIMITS } from '../config.ts';
import { analyzeSingleFile } from '../analysis/fileIntelligence.ts';

// Reads a snapshot file only if it still matches the indexed size and SHA-256,
// stays inside the snapshot root, and is re-parsed for redaction before being
// returned to any caller.
export function readVerifiedSource(sourceRoot: string, relativePath: string, expectedSize: number, expectedHash: string) {
  const target = path.resolve(sourceRoot, relativePath);
  const prefix = fs.realpathSync(sourceRoot) + path.sep;
  const actual = fs.realpathSync(target);
  if (!actual.startsWith(prefix) || fs.statSync(actual).size !== expectedSize) throw Error('Snapshot file unavailable');
  const buffer = fs.readFileSync(actual);
  if (buffer.length !== expectedSize || crypto.createHash('sha256').update(buffer).digest('hex') !== expectedHash)
    throw Error('Snapshot file changed after indexing');
  const parsed = analyzeSingleFile(relativePath, actual, buffer.length, expectedHash, ARCHIVE_LIMITS.maxSingleFileBytes, buffer.toString('utf8'));
  if (parsed.excluded || parsed.rawRedactedContent === undefined) throw Error('Indexed source unavailable for inspection');
  return { redactedText: parsed.rawRedactedContent, hasSecrets: parsed.hasSecretsRedacted };
}
