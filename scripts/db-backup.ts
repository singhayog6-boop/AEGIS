import { STORAGE_PATHS } from '../server/config.ts';
import { backupDatabase } from '../server/storage/backup.ts';

const backupDir = process.env.AEGIS_BACKUP_DIR?.trim() || `${STORAGE_PATHS.root}/backups`;
try {
  const result = backupDatabase(STORAGE_PATHS.dbFile, backupDir);
  console.log(`Backup written: ${result.path}`);
  console.log(`Size: ${(result.bytes / 1024).toFixed(1)} KB · integrity: ${result.integrity}`);
} catch (err) {
  console.error('Backup failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
