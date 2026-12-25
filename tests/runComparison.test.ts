import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { compareRuns, previousComparableRun } from '../server/analysis/runComparison.ts';

const FP1 = '1'.repeat(64);
const FP2 = '2'.repeat(64);
const FP3 = '3'.repeat(64);

function seeded(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-compare-'));
  const db = new DatabaseSync(path.join(dir, 'compare.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const now = new Date().toISOString();
  const later = new Date(Date.now() + 1000).toISOString();
  for (const [id, name] of [['prj_1', 'One'], ['prj_2', 'Two']]) {
    db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, name, 'a.zip', 1, 'fp', now, now);
  }
  for (const [id, project] of [['snp_1', 'prj_1'], ['snp_2', 'prj_2']]) {
    db.prepare('INSERT INTO snapshots (id,project_id,fingerprint_sha256,storage_rel_path,created_at) VALUES (?,?,?,?,?)')
      .run(id, project, 'fp', `snapshots/${id}`, now);
  }
  const run = (id: string, project: string, snapshot: string, status: string, createdAt: string, notes: string) =>
    db.prepare('INSERT INTO analysis_runs (id,project_id,snapshot_id,status,selected_model,coverage_notes_json,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, project, snapshot, status, '', notes, createdAt);
  run('run_base', 'prj_1', 'snp_1', 'COMPLETED', now, '["note-a","note-b"]');
  run('run_head', 'prj_1', 'snp_1', 'PARTIAL', later, '[]');
  run('run_other', 'prj_2', 'snp_2', 'COMPLETED', later, '[]');

  const stage = (runId: string, stageId: string, status: string, order: number) =>
    db.prepare('INSERT INTO analysis_stages (id,run_id,stage_id,stage_name,stage_group,stage_order,status) VALUES (?,?,?,?,?,?,?)')
      .run(`${runId}-${stageId}`, runId, stageId, stageId, 'Group', order, status);
  stage('run_base', 'indexing', 'COMPLETED', 1);
  stage('run_head', 'indexing', 'COMPLETED', 1);
  stage('run_base', 'review_routes', 'COMPLETED', 2);
  stage('run_head', 'review_routes', 'PARTIAL', 2);

  const finding = (runId: string, id: string, fingerprint: string, title: string, severity: string, sequence: number) =>
    db.prepare(`INSERT INTO findings (id,run_id,snapshot_id,title,category,severity,confidence,detection_method,affected_files_json,source_ranges_json,evidence_ids_json,current_implementation,expected_behavior,root_cause,technical_impact,user_impact,dependencies_json,recommended_correction,implementation_sequence,regression_risks,acceptance_criteria_json,verification_instructions,fingerprint)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, runId, 'snp_1', title, 'Security', severity, 'Suspected', 'Rule', '["src/a.ts"]', '[]', '[]', 'c', 'e', 'r', 't', 'u', '[]', 'fix', sequence, 'risk', '[]', 'verify', fingerprint);
  finding('run_base', 'fnd_a', FP1, 'First', 'High', 1);
  finding('run_base', 'fnd_b', FP2, 'Second', 'Medium', 2);
  finding('run_head', 'fnd_b2', FP2, 'Second', 'Medium', 1);
  finding('run_head', 'fnd_c', FP3, 'Third', 'Low', 2);
  return { db, dir };
}

describe('run comparison', () => {
  it('classifies new, fixed and persisting findings by fingerprint', () => {
    const { db, dir } = seeded();
    try {
      const comparison = compareRuns(db, 'run_base', 'run_head');
      expect(comparison).toMatchObject({ projectId: 'prj_1', comparable: true, baseTotal: 2, headTotal: 2 });
      expect(comparison.newFindings.map((f) => f.fingerprint)).toEqual([FP3]);
      expect(comparison.fixedFindings.map((f) => f.fingerprint)).toEqual([FP1]);
      expect(comparison.persisting.map((f) => f.fingerprint)).toEqual([FP2]);
      expect(comparison.newFindings[0]).toMatchObject({ title: 'Third', file: 'src/a.ts' });
      expect(comparison.stages.find((s) => s.stageId === 'review_routes')).toMatchObject({
        baseStatus: 'COMPLETED', headStatus: 'PARTIAL', changed: true,
      });
      expect(comparison.stages.find((s) => s.stageId === 'indexing')?.changed).toBe(false);
      expect(comparison.coverageNotes).toEqual({ base: 2, head: 0 });

      const same = compareRuns(db, 'run_base', 'run_base');
      expect(same.newFindings).toEqual([]);
      expect(same.fixedFindings).toEqual([]);
      expect(same.persisting).toHaveLength(2);

      expect(previousComparableRun(db, 'prj_1', 'run_head')).toBe('run_base');
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses to match findings when fingerprints are missing', () => {
    const { db, dir } = seeded();
    try {
      db.prepare("UPDATE findings SET fingerprint='' WHERE id='fnd_c'").run();
      const comparison = compareRuns(db, 'run_base', 'run_head');
      expect(comparison.comparable).toBe(false);
      expect(comparison.newFindings).toEqual([]);
      expect(comparison.fixedFindings).toEqual([]);
      expect(comparison.persisting).toEqual([]);
      expect(comparison.note).toMatch(/fingerprints/);
      expect(comparison.baseTotal).toBe(2);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects runs from different projects and unknown runs', () => {
    const { db, dir } = seeded();
    try {
      expect(() => compareRuns(db, 'run_base', 'run_other')).toThrow(/different projects/);
      expect(() => compareRuns(db, 'run_base', 'run_missing')).toThrow(/not found/);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
