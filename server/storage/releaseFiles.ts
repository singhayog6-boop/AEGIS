import fs from 'node:fs';
import path from 'node:path';

// Directories that must never enter a release artifact: local dependencies,
// build output, runtime data, previous releases, version control and caches.
export const RELEASE_EXCLUDES = new Set([
  'node_modules',
  'dist',
  'aegis-data',
  'release',
  '.git',
  '__pycache__',
]);

export function collectReleaseFiles(root: string, relative = ''): string[] {
  const dir = path.join(root, relative);
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (RELEASE_EXCLUDES.has(entry.name)) continue;
    const rel = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...collectReleaseFiles(root, rel));
    else if (entry.isFile()) files.push(rel);
  }
  return files.sort();
}
