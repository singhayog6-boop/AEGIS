import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import {
  createGitHubIssue,
  exportIssuesToGitHub,
  parseRepository,
  planIssueExport,
} from '../server/integrations/issueTracker.ts';

function seeded(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-issues-'));
  const db = new DatabaseSync(path.join(dir, 'issues.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run('prj_1', 'Issues', 'i.zip', 1, 'fp', now, now);
  db.prepare('INSERT INTO snapshots (id,project_id,fingerprint_sha256,storage_rel_path,created_at) VALUES (?,?,?,?,?)')
    .run('snp_1', 'prj_1', 'fp', 'snapshots/snp_1', now);
  db.prepare('INSERT INTO analysis_runs (id,project_id,snapshot_id,status,selected_model,created_at) VALUES (?,?,?,?,?,?)')
    .run('run_1', 'prj_1', 'snp_1', 'PARTIAL', '', now);
  const finding = (id: string, group: string, severity: string, sequence: number) =>
    db.prepare(`INSERT INTO findings (id,run_id,snapshot_id,title,category,severity,confidence,detection_method,affected_files_json,source_ranges_json,evidence_ids_json,current_implementation,expected_behavior,root_cause,technical_impact,user_impact,dependencies_json,recommended_correction,implementation_sequence,regression_risks,acceptance_criteria_json,verification_instructions,fingerprint,group_key,confidence_score)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, 'run_1', 'snp_1', `Title ${id}`, 'Security', severity, 'Suspected', 'Rule', '["src/a.ts"]',
        '[{"filePath":"src/a.ts","startLine":3,"endLine":4}]', '[]', 'c', 'e', 'Shared root cause', 't', 'u', '[]', 'fix it', sequence, 'risk', '[]', 'verify', `fp-${id}`, group, 0.5);
  finding('fnd_1', 'grp_a', 'High', 1);
  finding('fnd_2', 'grp_a', 'Critical', 2);
  finding('fnd_3', 'grp_b', 'Low', 3);
  return { db, dir };
}

describe('issue tracker export', () => {
  it('validates the repository and plans one issue per finding group', () => {
    const { db, dir } = seeded();
    try {
      expect(parseRepository('owner/repo')).toBe('owner/repo');
      expect(() => parseRepository('no-slash')).toThrow(/owner\/name/);
      expect(() => parseRepository('a/b/c')).toThrow(/owner\/name/);

      const plan = planIssueExport(db, 'prj_1', 'run_1', 'owner/repo');
      expect(plan.issues).toHaveLength(2);
      expect(plan.skipped).toBe(0);
      const groupA = plan.issues.find((issue) => issue.groupKey === 'grp_a')!;
      expect(groupA.findingIds.sort()).toEqual(['fnd_1', 'fnd_2']);
      expect(groupA.labels).toContain('critical');
      expect(groupA.body).toContain('Shared root cause');
      expect(() => planIssueExport(db, 'prj_1', 'run_missing', 'owner/repo')).toThrow(/not found/);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('creates issues with the token in the header and never echoes it in errors', async () => {
    const token = 'ghp_' + 'a'.repeat(30);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ number: 7, html_url: 'https://github.com/o/r/issues/7' }), { status: 201 }));
    const issue = { groupKey: 'grp_a', title: 'T', body: 'B', labels: ['aegis'], findingIds: [], alreadyExported: false };
    const result = await createGitHubIssue(token, 'o/r', issue, fetchMock as unknown as typeof fetch);
    expect(result).toEqual({ number: 7, url: 'https://github.com/o/r/issues/7' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.github.com/repos/o/r/issues');
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${token}`);
    expect(JSON.parse(String(init.body))).toMatchObject({ title: 'T', labels: ['aegis'] });

    const rejecting = vi.fn().mockResolvedValue(new Response('bad credentials', { status: 401 }));
    const error = await createGitHubIssue(token, 'o/r', issue, rejecting as unknown as typeof fetch).catch((err: Error) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('HTTP 401');
    expect((error as Error).message).not.toContain(token);
  });

  it('dry-runs by default and skips groups that were already exported', async () => {
    const { db, dir } = seeded();
    try {
      const dry = await exportIssuesToGitHub(db, { projectId: 'prj_1', runId: 'run_1', repository: 'owner/repo', token: '', dryRun: true });
      expect(dry).toMatchObject({ dryRun: true, planned: 2, skipped: 0, created: [] });

      db.prepare("INSERT INTO issue_exports (id,project_id,repository,group_key,provider,issue_number,issue_url,created_at) VALUES ('ie_1','prj_1','owner/repo','grp_a','github',7,'u',?)")
        .run(new Date().toISOString());
      const plan = planIssueExport(db, 'prj_1', 'run_1', 'owner/repo');
      expect(plan.skipped).toBe(1);

      const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ number: 8, html_url: 'https://github.com/o/r/issues/8' }), { status: 201 }));
      const real = await exportIssuesToGitHub(db, { projectId: 'prj_1', runId: 'run_1', repository: 'owner/repo', token: 'tok', dryRun: false }, fetchMock as unknown as typeof fetch);
      expect(real.dryRun).toBe(false);
      expect(real.created).toHaveLength(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const again = await exportIssuesToGitHub(db, { projectId: 'prj_1', runId: 'run_1', repository: 'owner/repo', token: 'tok', dryRun: false }, fetchMock as unknown as typeof fetch);
      expect(again.created).toHaveLength(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
