import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Full-data backup: copies the whole data root (database, snapshots, reports,
// rule packs) to a target folder with a manifest of every file's size and
// SHA-256, then verifies the copy by re-hashing. The target's own backups
// directory is never copied into itself.
export interface BackupManifest {
  createdAt: string;
  sourceRoot: string;
  files: Array<{ path: string; bytes: number; sha256: string }>;
  totalBytes: number;
}

export interface BackupVerification {
  ok: boolean;
  checked: number;
  problems: string[];
}

function walk(root: string, relative: string, skipTopLevel: Set<string>): string[] {
  const dir = path.join(root, relative);
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!relative && skipTopLevel.has(entry.name)) continue;
    const rel = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) results.push(...walk(root, rel, skipTopLevel));
    else if (entry.isFile()) results.push(rel);
  }
  return results;
}

export function planDataBackup(sourceRoot: string, skipTopLevel: string[] = ['backups']): string[] {
  if (!fs.existsSync(sourceRoot) || !fs.statSync(sourceRoot).isDirectory()) throw new Error(`Data root not found: ${sourceRoot}`);
  return walk(sourceRoot, '', new Set(skipTopLevel)).sort();
}

function sha256(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function copyDataBackup(sourceRoot: string, targetRoot: string, now = new Date()): { targetDir: string; manifestPath: string; files: number; bytes: number } {
  const source = path.resolve(sourceRoot);
  const targetBase = path.resolve(targetRoot);
  if (targetBase === source || targetBase.startsWith(source + path.sep)) {
    throw new Error('Backup target must be outside the data root.');
  }
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..+$/, '').replace('T', '-');
  const targetDir = path.join(targetBase, `aegis-data-${stamp}`);
  if (fs.existsSync(targetDir)) throw new Error(`Backup already exists: ${targetDir}`);

  const files = planDataBackup(source);
  const manifest: BackupManifest = { createdAt: now.toISOString(), sourceRoot: source, files: [], totalBytes: 0 };
  for (const rel of files) {
    const from = path.join(source, rel);
    const to = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    const bytes = fs.statSync(from).size;
    manifest.files.push({ path: rel, bytes, sha256: sha256(from) });
    manifest.totalBytes += bytes;
  }
  const manifestPath = path.join(targetDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  return { targetDir, manifestPath, files: manifest.files.length, bytes: manifest.totalBytes };
}

export function verifyDataBackup(backupDir: string): BackupVerification {
  const problems: string[] = [];
  const manifestPath = path.join(backupDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return { ok: false, checked: 0, problems: ['manifest.json is missing'] };
  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as BackupManifest;
  } catch {
    return { ok: false, checked: 0, problems: ['manifest.json is not valid JSON'] };
  }
  if (!Array.isArray(manifest.files)) return { ok: false, checked: 0, problems: ['manifest has no files list'] };
  for (const entry of manifest.files) {
    const full = path.join(backupDir, entry.path);
    if (!fs.existsSync(full)) { problems.push(`missing: ${entry.path}`); continue; }
    const stat = fs.statSync(full);
    if (stat.size !== entry.bytes) { problems.push(`size mismatch: ${entry.path}`); continue; }
    if (sha256(full) !== entry.sha256) problems.push(`hash mismatch: ${entry.path}`);
  }
  return { ok: problems.length === 0, checked: manifest.files.length, problems };
}
