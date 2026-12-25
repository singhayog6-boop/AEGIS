import { STORAGE_PATHS } from '../server/config.ts';
import { copyDataBackup, verifyDataBackup } from '../server/storage/dataBackup.ts';

const index = process.argv.indexOf('--target');
const target = (index >= 0 ? process.argv[index + 1] : process.env.AEGIS_BACKUP_DIR || '').trim();
if (!target) {
  console.error('Usage: npm run data:backup -- --target <folder>   (or set AEGIS_BACKUP_DIR)');
  process.exit(1);
}

try {
  const result = copyDataBackup(STORAGE_PATHS.root, target);
  const verification = verifyDataBackup(result.targetDir);
  console.log(`Backup written: ${result.targetDir}`);
  console.log(`Files: ${result.files} · Size: ${(result.bytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Verification: ${verification.ok ? 'ok' : 'FAILED'} (${verification.checked} file(s) re-hashed)`);
  if (!verification.ok) {
    for (const problem of verification.problems.slice(0, 10)) console.error('  ' + problem);
    process.exit(1);
  }
} catch (err) {
  console.error('Backup failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
