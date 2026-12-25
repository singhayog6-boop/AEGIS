import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Archiver } from 'archiver';
import { AEGIS_VERSION } from '../server/config.ts';
import { collectReleaseFiles } from '../server/storage/releaseFiles.ts';

const require = createRequire(import.meta.url);
const { ZipArchive } = require('archiver') as unknown as {
  ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
};

const root = process.cwd();
const releaseDir = path.join(root, 'release');
fs.mkdirSync(releaseDir, { recursive: true });
const zipName = `AEGIS-Windows-OpenRouter-${AEGIS_VERSION}.zip`;
const zipPath = path.join(releaseDir, zipName);
if (fs.existsSync(zipPath)) fs.rmSync(zipPath, { force: true });

const files = collectReleaseFiles(root);
const output = fs.createWriteStream(zipPath);
const archive = new ZipArchive({ zlib: { level: 9 } });
const finished = new Promise<void>((resolve, reject) => {
  output.on('close', () => resolve());
  archive.on('error', (err: Error) => reject(err));
});
archive.pipe(output);
for (const file of files) archive.file(path.join(root, file), { name: `aegis/${file}` });
await archive.finalize();
await finished;

const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS'), `${hash}  ${zipName}\n`);
const bytes = fs.statSync(zipPath).size;
console.log(`Release ${AEGIS_VERSION}: release/${zipName}`);
console.log(`Files: ${files.length} · Size: ${(bytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`SHA-256: ${hash}`);
