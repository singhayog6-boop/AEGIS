import fs from 'node:fs';
import path from 'node:path';
import { collectInstalledLicenses, renderNotices } from '../server/storage/notices.ts';

const root = process.cwd();
const licenses = collectInstalledLicenses(path.join(root, 'node_modules'));
if (!licenses.length) {
  console.error('No installed packages found. Run npm ci first.');
  process.exit(1);
}
const outPath = path.join(root, 'docs', 'THIRD_PARTY_NOTICES.md');
fs.writeFileSync(outPath, renderNotices(licenses), 'utf8');
const unknown = licenses.filter((pkg) => pkg.license === 'UNKNOWN').length;
console.log(`Wrote ${outPath}: ${licenses.length} packages, ${unknown} without a declared license.`);
