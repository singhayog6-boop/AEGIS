import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { getSystemStatus } from '../server/system/status.ts';

// Assembled at runtime: this file must not contain a token-shaped literal.
const FAKE_KEY = ['sk-or-', 'v1-FAKEFAKEFAKE123456'].join('');

function seeded(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-sysstatus-'));
  const db = new DatabaseSync(path.join(dir, 'system.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run('prj_1', 'System', 's.zip', 1, 'fp', now, now);
  db.prepare('INSERT INTO snapshots (id,project_id,fingerprint_sha256,storage_rel_path,created_at) VALUES (?,?,?,?,?)')
    .run('snp_1', 'prj_1', 'fp', 'snapshots/snp_1', now);
  const run = (id: string, status: string, error: string | null) =>
    db.prepare('INSERT INTO analysis_runs (id,project_id,snapshot_id,status,selected_model,error_message,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, 'prj_1', 'snp_1', status, '', error, now);
  run('run_done', 'COMPLETED', null);
  run('run_partial', 'PARTIAL', null);
  run('run_failed', 'FAILED', `Provider rejected key ${FAKE_KEY} at C:\\data\\x`);
  db.prepare('INSERT INTO analysis_stages (id,run_id,stage_id,stage_name,stage_group,stage_order,status) VALUES (?,?,?,?,?,?,?)')
    .run('stg_1', 'run_partial', 'indexing', 'Indexing', 'Understand', 1, 'RUNNING');
  return { db, dir };
}

describe('system status', () => {
  it('summarizes the queue, active stages and redacted failures', () => {
    const { db, dir } = seeded();
    try {
      const status = getSystemStatus(db);
      expect(status.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(status.nodeVersion).toBe(process.version);
      expect(status.runsByStatus).toEqual({ COMPLETED: 1, FAILED: 1, PARTIAL: 1 });
      expect(status.activeStages).toBe(1);
      expect(status.recentFailures).toHaveLength(1);
      expect(status.recentFailures[0]).toMatchObject({ id: 'run_failed', projectId: 'prj_1', status: 'FAILED' });
      expect(status.recentFailures[0].errorMessage).not.toContain(FAKE_KEY);
      expect(status.recentFailures[0].errorMessage).toContain('[REDACTED');
      expect(typeof status.databaseFileBytes).toBe('number');
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('works on an empty database', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-sysstatus-empty-'));
    const db = new DatabaseSync(path.join(dir, 'empty.db'));
    try {
      for (const migration of MIGRATIONS) db.exec(migration.sql);
      const status = getSystemStatus(db);
      expect(status.runsByStatus).toEqual({});
      expect(status.activeStages).toBe(0);
      expect(status.recentFailures).toEqual([]);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
