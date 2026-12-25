import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { buildEvidenceGraph, loadEvidenceGraph } from '../server/analysis/evidenceGraph.ts';

function seededDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-graph-'));
  const db = new DatabaseSync(path.join(dir, 'graph.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO projects (id,name,original_filename,archive_size_bytes,fingerprint_sha256,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run('prj_1', 'Graph', 'graph.zip', 10, 'fp', now, now);
  db.prepare('INSERT INTO snapshots (id,project_id,fingerprint_sha256,storage_rel_path,created_at) VALUES (?,?,?,?,?)')
    .run('snp_1', 'prj_1', 'fp', 'snapshots/snp_1', now);
  db.prepare('INSERT INTO analysis_runs (id,project_id,snapshot_id,status,selected_model,created_at) VALUES (?,?,?,?,?,?)')
    .run('run_1', 'prj_1', 'snp_1', 'COMPLETED', '', now);
  for (const [id, rel] of [['fil_1', 'src/a.ts'], ['fil_2', 'src/b.ts']]) {
    db.prepare('INSERT INTO imported_files (id,snapshot_id,relative_path,extension,language,size_bytes,sha256) VALUES (?,?,?,?,?,?,?)')
      .run(id, 'snp_1', rel, '.ts', 'TypeScript', 10, 'sha-' + id);
  }
  db.prepare('INSERT INTO symbols (id,file_id,snapshot_id,symbol_type,name,line_number) VALUES (?,?,?,?,?,?)')
    .run('sym_1', 'fil_1', 'snp_1', 'function', 'loadTasks', 7);
  db.prepare('INSERT INTO dependency_edges (id,snapshot_id,source_file_id,source_path,target_file_id,target_path,edge_type,certainty,evidence_ref,label) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run('dep_1', 'snp_1', 'fil_1', 'src/a.ts', 'fil_2', 'src/b.ts', 'import', 'high', 'a.ts:1', 'a imports b');
  db.prepare('INSERT INTO evidence (id,snapshot_id,file_path,start_line,end_line,excerpt,evidence_type,hash) VALUES (?,?,?,?,?,?,?,?)')
    .run('ev_1', 'snp_1', 'src/a.ts', 3, 5, 'db.prepare(sql)', 'code_snippet', 'hash-ev-1');
  db.prepare(`INSERT INTO findings (id,run_id,snapshot_id,title,category,severity,confidence,detection_method,affected_files_json,source_ranges_json,evidence_ids_json,current_implementation,expected_behavior,root_cause,technical_impact,user_impact,dependencies_json,recommended_correction,implementation_sequence,regression_risks,acceptance_criteria_json,verification_instructions,is_static_evidence)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run('fnd_1', 'run_1', 'snp_1', 'Interpolated SQL', 'Security', 'HIGH', 'HIGH', 'Unsafe SQL pattern',
      '["src/a.ts"]',
      '[{"filePath":"src/a.ts","startLine":10,"endLine":12}]',
      '["ev_1"]',
      'current', 'expected', 'root', 'impact', 'user', '[]', 'fix', 1, 'risk', '[]', 'verify', 1);
  db.prepare('INSERT INTO route_review_results (run_id,payload_json) VALUES (?,?)')
    .run('run_1', JSON.stringify({ routes: [{ label: 'GET /api/tasks • src/a.ts:4', outcome: 'ok', checks: [] }] }));
  return { db, dir };
}

describe('evidence graph', () => {
  it('links findings to their exact file, lines, evidence and rule', () => {
    const { db, dir } = seededDb();
    try {
      const counts = buildEvidenceGraph(db, 'run_1', 'snp_1');
      expect(counts.nodes).toBeGreaterThan(0);
      expect(counts.edges).toBeGreaterThan(0);

      const graph = loadEvidenceGraph(db, 'run_1');
      const byRef = (kind: string, refId: string) => graph.nodes.find((n) => n.kind === kind && n.refId === refId);

      const finding = byRef('finding', 'fnd_1');
      expect(finding).toBeDefined();
      const evidence = byRef('evidence', 'ev_1');
      expect(evidence).toMatchObject({
        filePath: 'src/a.ts',
        startLine: 3,
        endLine: 5,
        excerptHash: 'hash-ev-1',
        provenance: 'investigate_issues',
      });
      const range = byRef('evidence', 'fnd_1:range:0');
      expect(range).toMatchObject({ filePath: 'src/a.ts', startLine: 10, endLine: 12 });
      const fileNode = byRef('file', 'fil_1');
      const ruleNode = graph.nodes.find((n) => n.kind === 'rule' && n.refId === 'Unsafe SQL pattern');
      expect(ruleNode).toBeDefined();

      const edge = (kind: string, source: string, target: string) =>
        graph.edges.some((e) => e.kind === kind && e.sourceNodeId === source && e.targetNodeId === target);
      expect(edge('matches_rule', finding!.id, ruleNode!.id)).toBe(true);
      expect(edge('supported_by', finding!.id, evidence!.id)).toBe(true);
      expect(edge('located_in', evidence!.id, fileNode!.id)).toBe(true);
      expect(edge('located_in', finding!.id, fileNode!.id)).toBe(true);
      expect(edge('imports', fileNode!.id, byRef('file', 'fil_2')!.id)).toBe(true);

      const symbol = byRef('symbol', 'sym_1');
      expect(symbol).toMatchObject({ filePath: 'src/a.ts', startLine: 7, endLine: 7 });
      expect(edge('declared_in', symbol!.id, fileNode!.id)).toBe(true);

      const route = graph.nodes.find((n) => n.kind === 'route');
      expect(route).toMatchObject({ filePath: 'src/a.ts', startLine: 4 });
      expect(edge('handled_by', route!.id, fileNode!.id)).toBe(true);
      expect(graph.edgeCounts.matches_rule).toBeGreaterThan(0);
      expect(graph.edgeCounts.located_in).toBeGreaterThan(0);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is idempotent and supports kind filtering with an honest truncation flag', () => {
    const { db, dir } = seededDb();
    try {
      buildEvidenceGraph(db, 'run_1', 'snp_1');
      const first = db.prepare('SELECT COUNT(*) AS n FROM evidence_nodes WHERE run_id=?').get('run_1') as { n: number };
      buildEvidenceGraph(db, 'run_1', 'snp_1');
      const second = db.prepare('SELECT COUNT(*) AS n FROM evidence_nodes WHERE run_id=?').get('run_1') as { n: number };
      expect(Number(second.n)).toBe(Number(first.n));

      const findingsOnly = loadEvidenceGraph(db, 'run_1', 'finding');
      expect(findingsOnly.nodes.length).toBeGreaterThan(0);
      expect(findingsOnly.nodes.every((n) => n.kind === 'finding')).toBe(true);

      const oneFile = loadEvidenceGraph(db, 'run_1', 'file', 1);
      expect(oneFile.nodes).toHaveLength(1);
      expect(oneFile.truncated).toBe(true);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
