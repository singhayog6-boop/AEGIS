import type { DatabaseSync } from 'node:sqlite';

// Deterministic comparison of two runs of the same project. Findings are
// matched by their stable fingerprint, so a re-analysis with unchanged code
// reports everything as persisting instead of "all new".
export interface RunFindingRef {
  id: string;
  fingerprint: string;
  title: string;
  severity: string;
  file: string | null;
}

export interface StageDiff {
  stageId: string;
  baseStatus: string | null;
  headStatus: string | null;
  changed: boolean;
}

export interface RunComparison {
  baseRunId: string;
  headRunId: string;
  projectId: string;
  // False when a run predates fingerprints: sets would be meaningless, so only
  // totals and stage changes are reported.
  comparable: boolean;
  note: string;
  newFindings: RunFindingRef[];
  fixedFindings: RunFindingRef[];
  persisting: RunFindingRef[];
  baseTotal: number;
  headTotal: number;
  stages: StageDiff[];
  coverageNotes: { base: number; head: number };
}

interface RunRow {
  id: string;
  project_id: string;
  coverage_notes_json: string;
}

interface FindingRow {
  id: string;
  run_id: string;
  fingerprint: string;
  title: string;
  severity: string;
  affected_files_json: string;
}

function toRef(row: FindingRow): RunFindingRef {
  let file: string | null = null;
  try {
    const parsed: unknown = JSON.parse(row.affected_files_json);
    if (Array.isArray(parsed) && typeof parsed[0] === 'string') file = parsed[0];
  } catch {
    file = null;
  }
  return { id: row.id, fingerprint: row.fingerprint, title: row.title, severity: row.severity, file };
}

function noteCount(raw: string): number {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function compareRuns(db: DatabaseSync, baseRunId: string, headRunId: string): RunComparison {
  const runs = db.prepare('SELECT id, project_id, coverage_notes_json FROM analysis_runs WHERE id IN (?, ?)')
    .all(baseRunId, headRunId) as unknown as RunRow[];
  const baseRun = runs.find((row) => row.id === baseRunId);
  const headRun = runs.find((row) => row.id === headRunId);
  if (!baseRun || !headRun) throw new Error('Analysis run not found.');
  if (baseRun.project_id !== headRun.project_id) throw new Error('Runs belong to different projects.');

  const findingsOf = (runId: string) =>
    (db.prepare('SELECT id, run_id, fingerprint, title, severity, affected_files_json FROM findings WHERE run_id=? ORDER BY implementation_sequence, id')
      .all(runId) as unknown as FindingRow[]);

  const baseRows = findingsOf(baseRunId);
  const headRows = findingsOf(headRunId);
  const allHaveFingerprints = [...baseRows, ...headRows].every((row) => /^[a-f0-9]{64}$/.test(row.fingerprint));
  const comparable = allHaveFingerprints;

  const baseByFp = new Map(baseRows.map((row) => [row.fingerprint, row]));
  const headByFp = new Map(headRows.map((row) => [row.fingerprint, row]));
  const newFindings = comparable ? headRows.filter((row) => !baseByFp.has(row.fingerprint)).map(toRef) : [];
  const fixedFindings = comparable ? baseRows.filter((row) => !headByFp.has(row.fingerprint)).map(toRef) : [];
  const persisting = comparable ? headRows.filter((row) => baseByFp.has(row.fingerprint)).map(toRef) : [];

  const stageRows = db.prepare('SELECT run_id, stage_id, status FROM analysis_stages WHERE run_id IN (?, ?)')
    .all(baseRunId, headRunId) as unknown as Array<{ run_id: string; stage_id: string; status: string }>;
  const statusOf = new Map<string, Map<string, string>>();
  for (const row of stageRows) {
    const map = statusOf.get(row.run_id) ?? new Map<string, string>();
    map.set(row.stage_id, row.status);
    statusOf.set(row.run_id, map);
  }
  const baseStages = statusOf.get(baseRunId) ?? new Map<string, string>();
  const headStages = statusOf.get(headRunId) ?? new Map<string, string>();
  const stages: StageDiff[] = [...new Set([...baseStages.keys(), ...headStages.keys()])].sort().map((stageId) => {
    const baseStatus = baseStages.get(stageId) ?? null;
    const headStatus = headStages.get(stageId) ?? null;
    return { stageId, baseStatus, headStatus, changed: baseStatus !== headStatus };
  });

  return {
    baseRunId,
    headRunId,
    projectId: baseRun.project_id,
    comparable,
    note: comparable
      ? 'Findings are matched by fingerprint across both runs.'
      : 'One or both runs predate finding fingerprints, so only totals and stage changes are shown. Re-run the analysis to get a comparable fingerprint set.',
    newFindings,
    fixedFindings,
    persisting,
    baseTotal: baseRows.length,
    headTotal: headRows.length,
    stages,
    coverageNotes: { base: noteCount(baseRun.coverage_notes_json), head: noteCount(headRun.coverage_notes_json) },
  };
}

export function previousComparableRun(db: DatabaseSync, projectId: string, headRunId: string): string | null {
  const row = db.prepare(
    `SELECT id FROM analysis_runs
     WHERE project_id=? AND id<>? AND status IN ('PARTIAL','COMPLETED')
     ORDER BY created_at DESC LIMIT 1`,
  ).get(projectId, headRunId) as { id: string } | undefined;
  return row?.id ?? null;
}
