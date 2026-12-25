import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

// A provenance graph over one analysis run: files, symbols, imports, routes,
// rules, findings and evidence, linked by typed edges. It is derived from the
// existing tables and never changes their content.
export const EVIDENCE_NODE_KINDS = ['file', 'symbol', 'import_edge', 'route', 'rule', 'finding', 'evidence'] as const;
export type EvidenceNodeKind = (typeof EVIDENCE_NODE_KINDS)[number];

export interface EvidenceGraphNode {
  id: string;
  kind: EvidenceNodeKind;
  refId: string;
  label: string;
  filePath: string | null;
  startLine: number | null;
  endLine: number | null;
  excerptHash: string | null;
  provenance: string;
}

export interface EvidenceGraphEdge {
  id: string;
  kind: string;
  sourceNodeId: string;
  targetNodeId: string;
  provenance: string;
}

export interface EvidenceGraph {
  nodes: EvidenceGraphNode[];
  edges: EvidenceGraphEdge[];
  // Counts for every edge kind in the run, independent of the page limit, so a
  // caller can see that edges exist even when their endpoints are not shown.
  edgeCounts: Record<string, number>;
  truncated: boolean;
}

interface NodeRow {
  id: string;
  kind: string;
  ref_id: string;
  label: string;
  file_path: string | null;
  start_line: number | null;
  end_line: number | null;
  excerpt_hash: string | null;
  provenance: string;
}

interface EdgeRow {
  id: string;
  kind: string;
  source_node_id: string;
  target_node_id: string;
  provenance: string;
}

interface NodeInput {
  filePath?: string | null;
  startLine?: number | null;
  endLine?: number | null;
  excerptHash?: string | null;
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stableId(prefix: string, ...parts: string[]): string {
  return prefix + crypto.createHash('sha1').update(parts.join(':')).digest('hex').slice(0, 16);
}

export function buildEvidenceGraph(db: DatabaseSync, runId: string, snapshotId: string): { nodes: number; edges: number } {
  const now = new Date().toISOString();
  const insertNode = db.prepare(
    `INSERT OR IGNORE INTO evidence_nodes
     (id, snapshot_id, run_id, kind, ref_id, label, file_path, start_line, end_line, excerpt_hash, provenance, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertEdge = db.prepare(
    `INSERT OR IGNORE INTO evidence_edges
     (id, snapshot_id, run_id, source_node_id, target_node_id, kind, provenance, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const nodeIds = new Map<string, string>();
  let nodeCount = 0;
  let edgeCount = 0;

  const addNode = (kind: EvidenceNodeKind, refId: string, label: string, provenance: string, extra: NodeInput = {}): string => {
    const key = `${kind}:${refId}`;
    const existing = nodeIds.get(key);
    if (existing) return existing;
    const id = stableId('evn_', runId, key);
    const result = insertNode.run(
      id,
      snapshotId,
      runId,
      kind,
      refId,
      label.slice(0, 300),
      extra.filePath ?? null,
      extra.startLine ?? null,
      extra.endLine ?? null,
      extra.excerptHash ?? null,
      provenance,
      now,
    );
    nodeCount += Number(result.changes ?? 0);
    nodeIds.set(key, id);
    return id;
  };

  const addEdge = (kind: string, source: string | undefined | null, target: string | undefined | null, provenance: string): void => {
    if (!source || !target || source === target) return;
    const id = stableId('eve_', runId, kind, source, target);
    const result = insertEdge.run(id, snapshotId, runId, source, target, kind, provenance, now);
    edgeCount += Number(result.changes ?? 0);
  };

  db.exec('BEGIN;');
  try {
    db.prepare('DELETE FROM evidence_edges WHERE run_id=?').run(runId);
    db.prepare('DELETE FROM evidence_nodes WHERE run_id=?').run(runId);

    // 1) Files
    const files = db.prepare('SELECT id, relative_path FROM imported_files WHERE snapshot_id=? ORDER BY relative_path')
      .all(snapshotId) as Array<{ id: string; relative_path: string }>;
    const fileNodeByPath = new Map<string, string>();
    for (const file of files) {
      fileNodeByPath.set(file.relative_path, addNode('file', file.id, file.relative_path, 'file_index', { filePath: file.relative_path }));
    }

    // 2) Symbols declared in files
    const symbols = db.prepare(
      `SELECT s.id, s.name, s.symbol_type, s.line_number, f.relative_path
       FROM symbols s JOIN imported_files f ON f.id=s.file_id
       WHERE s.snapshot_id=? ORDER BY f.relative_path, s.line_number`,
    ).all(snapshotId) as Array<{ id: string; name: string; symbol_type: string; line_number: number; relative_path: string }>;
    for (const symbol of symbols) {
      const node = addNode('symbol', symbol.id, `${symbol.symbol_type} ${symbol.name}`, 'symbol_extraction', {
        filePath: symbol.relative_path,
        startLine: symbol.line_number,
        endLine: symbol.line_number,
      });
      addEdge('declared_in', node, fileNodeByPath.get(symbol.relative_path), 'symbol_extraction');
    }

    // 3) Import edges between files
    const deps = db.prepare('SELECT id, source_path, target_path, edge_type FROM dependency_edges WHERE snapshot_id=?')
      .all(snapshotId) as Array<{ id: string; source_path: string; target_path: string; edge_type: string }>;
    for (const dep of deps) {
      const source = fileNodeByPath.get(dep.source_path);
      const target = fileNodeByPath.get(dep.target_path);
      const node = addNode('import_edge', dep.id, `${dep.edge_type}: ${dep.source_path} -> ${dep.target_path}`, 'architecture_mapping', {
        filePath: dep.source_path,
      });
      addEdge('imports', source, target, 'architecture_mapping');
      addEdge('edge_from', node, source, 'architecture_mapping');
      addEdge('edge_to', node, target, 'architecture_mapping');
    }

    // 4) Routes from the saved route review
    const routeRow = db.prepare('SELECT payload_json FROM route_review_results WHERE run_id=?').get(runId) as
      | { payload_json: string }
      | undefined;
    const routePayload = routeRow ? parseJson<{ routes?: unknown }>(routeRow.payload_json, {}) : {};
    const savedRoutes = Array.isArray(routePayload.routes)
      ? routePayload.routes as Array<{ label?: unknown }>
      : [];
    savedRoutes.forEach((route, index) => {
      const label = typeof route.label === 'string' ? route.label : `route ${index + 1}`;
      const location = /•\s*(.+):(\d+)\s*$/.exec(label);
      const filePath = location?.[1];
      const line = location ? Number(location[2]) : null;
      const node = addNode('route', `${index}:${label}`, label, 'route_review', {
        filePath: filePath ?? null,
        startLine: line,
        endLine: line,
      });
      if (filePath) addEdge('handled_by', node, fileNodeByPath.get(filePath), 'route_review');
    });

    // 5) Findings, their rules and the evidence behind them
    const evidenceById = new Map(
      (db.prepare('SELECT id, file_path, start_line, end_line, hash FROM evidence WHERE snapshot_id=?').all(snapshotId) as Array<{
        id: string; file_path: string; start_line: number; end_line: number; hash: string;
      }>).map((row) => [row.id, row]),
    );
    const findings = db.prepare(
      `SELECT id, title, detection_method, affected_files_json, source_ranges_json, evidence_ids_json
       FROM findings WHERE run_id=? ORDER BY id`,
    ).all(runId) as Array<{
      id: string; title: string; detection_method: string;
      affected_files_json: string; source_ranges_json: string; evidence_ids_json: string;
    }>;
    for (const finding of findings) {
      const findingNode = addNode('finding', finding.id, finding.title, 'investigate_issues');
      const ruleNode = addNode('rule', finding.detection_method, finding.detection_method, 'rule_match');
      addEdge('matches_rule', findingNode, ruleNode, 'rule_match');

      for (const filePath of parseJson<string[]>(finding.affected_files_json, [])) {
        addEdge('located_in', findingNode, fileNodeByPath.get(filePath), 'investigate_issues');
      }

      parseJson<Array<{ filePath: string; startLine: number; endLine: number }>>(finding.source_ranges_json, [])
        .forEach((range, index) => {
          if (!range || typeof range.filePath !== 'string') return;
          const node = addNode('evidence', `${finding.id}:range:${index}`,
            `source range ${range.filePath}:${range.startLine}-${range.endLine}`, 'investigate_issues', {
              filePath: range.filePath,
              startLine: Number(range.startLine) || null,
              endLine: Number(range.endLine) || null,
            });
          addEdge('supported_by', findingNode, node, 'finding_source_range');
          addEdge('located_in', node, fileNodeByPath.get(range.filePath), 'finding_source_range');
        });

      for (const evidenceId of parseJson<string[]>(finding.evidence_ids_json, [])) {
        const evidence = evidenceById.get(evidenceId);
        const node = addNode('evidence', evidenceId,
          evidence ? `evidence ${evidence.file_path}:${evidence.start_line}-${evidence.end_line}` : `evidence ${evidenceId}`,
          'investigate_issues', evidence ? {
            filePath: evidence.file_path,
            startLine: evidence.start_line,
            endLine: evidence.end_line,
            excerptHash: evidence.hash,
          } : {});
        addEdge('supported_by', findingNode, node, 'finding_evidence');
        if (evidence) addEdge('located_in', node, fileNodeByPath.get(evidence.file_path), 'finding_evidence');
      }
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
  return { nodes: nodeCount, edges: edgeCount };
}

export function loadEvidenceGraph(db: DatabaseSync, runId: string, kind?: EvidenceNodeKind, limit = 200): EvidenceGraph {
  const capped = Math.min(Math.max(1, Math.trunc(limit) || 200), 1000);
  const nodeRows = (kind
    ? db.prepare('SELECT * FROM evidence_nodes WHERE run_id=? AND kind=? ORDER BY kind, label, id LIMIT ?').all(runId, kind, capped + 1)
    : db.prepare('SELECT * FROM evidence_nodes WHERE run_id=? ORDER BY kind, label, id LIMIT ?').all(runId, capped + 1)) as unknown as NodeRow[];
  const truncated = nodeRows.length > capped;
  const page = nodeRows.slice(0, capped);
  const pageIds = new Set(page.map((row) => row.id));
  const edgeRows = (db.prepare('SELECT * FROM evidence_edges WHERE run_id=? ORDER BY kind, id').all(runId) as unknown as EdgeRow[])
    .filter((edge) => pageIds.has(edge.source_node_id) && pageIds.has(edge.target_node_id));
  const edgeCountRows = db.prepare('SELECT kind, COUNT(*) AS n FROM evidence_edges WHERE run_id=? GROUP BY kind')
    .all(runId) as unknown as Array<{ kind: string; n: number }>;
  return {
    nodes: page.map((row) => ({
      id: row.id,
      kind: row.kind as EvidenceNodeKind,
      refId: row.ref_id,
      label: row.label,
      filePath: row.file_path,
      startLine: row.start_line,
      endLine: row.end_line,
      excerptHash: row.excerpt_hash,
      provenance: row.provenance,
    })),
    edges: edgeRows.map((row) => ({
      id: row.id,
      kind: row.kind,
      sourceNodeId: row.source_node_id,
      targetNodeId: row.target_node_id,
      provenance: row.provenance,
    })),
    edgeCounts: Object.fromEntries(edgeCountRows.map((row) => [row.kind, Number(row.n)])),
    truncated,
  };
}
