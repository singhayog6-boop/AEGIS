import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { buildProjectExportManifest, reportExportPath } from '../server/documents/projectExport.ts';

function seeded(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-export-'));
  const db = new DatabaseSync(path.join(dir, 'export.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,cloud_ai_authorized,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('prj_1', 'Exported', 'demo.zip', 1234, 'fp', 1, now, now);
  db.prepare('INSERT INTO snapshots (id,project_id,fingerprint_sha256,storage_rel_path,total_entries,meaningful_file_count,excluded_file_count,total_bytes,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('snp_1', 'prj_1', 'fp', 'snapshots/snp_1', 5, 3, 2, 999, now);
  for (const [id, rel, redacted] of [['fil_1', 'src/a.ts', 1], ['fil_2', 'src/b.ts', 0]] as const) {
    db.prepare('INSERT INTO imported_files (id,snapshot_id,relative_path,extension,language,size_bytes,sha256,has_secrets_redacted) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, 'snp_1', rel, '.ts', 'TypeScript', 10, 'sha-' + id, redacted);
  }
  db.prepare('INSERT INTO analysis_runs (id,project_id,snapshot_id,status,selected_model,created_at) VALUES (?,?,?,?,?,?)')
    .run('run_1', 'prj_1', 'snp_1', 'PARTIAL', 'model:free', now);
  db.prepare('INSERT INTO evidence (id,snapshot_id,file_path,start_line,end_line,excerpt,evidence_type,hash) VALUES (?,?,?,?,?,?,?,?)')
    .run('EV-1', 'snp_1', 'src/a.ts', 1, 2, 'excerpt', 'pattern_match', 'h');
  db.prepare(`INSERT INTO findings (id,run_id,snapshot_id,title,category,severity,confidence,detection_method,affected_files_json,source_ranges_json,evidence_ids_json,current_implementation,expected_behavior,root_cause,technical_impact,user_impact,dependencies_json,recommended_correction,implementation_sequence,regression_risks,acceptance_criteria_json,verification_instructions)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run('fnd_1', 'run_1', 'snp_1', 'Title', 'Security', 'High', 'Suspected', 'Rule', '["src/a.ts"]', '[]', '["EV-1"]', 'c', 'e', 'r', 't', 'u', '[]', 'fix', 1, 'risk', '[]', 'verify');
  db.prepare('INSERT INTO reports (id,run_id,snapshot_id,report_number,filename,title,status,storage_rel_path) VALUES (?,?,?,?,?,?,?,?)')
    .run('rep_1', 'run_1', 'snp_1', 1, '01_Audit.docx', 'Audit', 'READY', 'reports/rep_1/01_Audit.docx');
  db.prepare('INSERT INTO conversations (id,project_id,title,model,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('cnv_1', 'prj_1', 'Discussion', 'm', now, now);
  db.prepare('INSERT INTO messages (id,conversation_id,role,content,created_at) VALUES (?,?,?,?,?)')
    .run('msg_1', 'cnv_1', 'user', 'hello', now);
  db.prepare('INSERT INTO authorizations (id,project_id,scope_archive_inspection,scope_static_analysis,scope_cloud_ai,provider_name,authorized_at) VALUES (?,?,?,?,?,?,?)')
    .run('auth_1', 'prj_1', 1, 1, 1, 'openrouter', now);
  return { db, dir };
}

describe('project export manifest', () => {
  it('inventories the project without keys or sessions', () => {
    const { db, dir } = seeded();
    try {
      const now = new Date('2026-12-19T10:00:00Z');
      const manifest = buildProjectExportManifest(db, 'prj_1', now);
      expect(manifest).toMatchObject({
        format: 'aegis-project-export/1',
        exportedAt: now.toISOString(),
        project: { id: 'prj_1', name: 'Exported', originalFilename: 'demo.zip', cloudAiAuthorized: true },
      });
      expect(manifest.tool.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(manifest.snapshots[0]).toMatchObject({ id: 'snp_1', meaningfulFileCount: 3, totalBytes: 999, filesWithRedactedSecrets: 1 });
      expect(manifest.runs[0]).toMatchObject({ id: 'run_1', status: 'PARTIAL', findings: 1 });
      expect(manifest.reports[0]).toMatchObject({ id: 'rep_1', filename: '01_Audit.docx', status: 'READY' });
      expect(manifest.conversations[0]).toMatchObject({ id: 'cnv_1', messages: 1 });
      expect(manifest.authorizations[0]).toMatchObject({ providerName: 'openrouter', scopeCloudAi: true, revokedAt: null });
      expect(manifest.redaction).toEqual({ filesWithRedactedSecrets: 1, evidenceItems: 1, findings: 1 });
      const serialized = JSON.stringify(manifest);
      expect(serialized).not.toContain('password');
      expect(serialized).not.toContain('token');
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('namespaces report entries by run so identical filenames never collide', () => {
    const first = reportExportPath({ runId: 'run_1', filename: '01_Audit.docx' });
    const second = reportExportPath({ runId: 'run_2', filename: '01_Audit.docx' });
    expect(first).toBe('reports/run_1/01_Audit.docx');
    expect(first).not.toBe(second);
    expect(reportExportPath({ runId: 'run/1', filename: 'a:b.docx' })).toBe('reports/run_1/a_b.docx');
  });

  it('fails clearly for an unknown project', () => {
    const { db, dir } = seeded();
    try {
      expect(() => buildProjectExportManifest(db, 'prj_missing')).toThrow(/not found/);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
