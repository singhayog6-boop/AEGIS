import { matchCloudRules, ruleModel } from '../ai/cloudRules.ts';
import {assessDepartments,departmentGatePassed,markModelVerifiedDepartments} from '../analysis/departmentCoverage.ts';
import {understandProduct} from '../analysis/productIntelligence.ts';
import {reviewRoutes,routeQuestions,type RouteReview} from '../analysis/routeReview.ts';
import {mayTransfer} from '../security/consent.ts';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  STAGE_IDS,
  type AnalysisRunRecord,
  type AnalysisStageRecord,
  type AnalysisStatus,
  type FileIntelligenceRecord,
  type ImportedFileRecord,
  type SnapshotRecord,
  type StageGroup,
  type StageId,
} from '../../shared/contracts.ts';
import { getSystemSettings } from '../db/database.ts';
import { logEvent } from '../logger.ts';
import {
  computeFileSha256,
  extractArchiveToImmutableSnapshot,
  safeCleanupTempFile,
} from '../security/archiveSecurity.ts';
import {
  detectProjectTechnologies,
  type ProjectDetectionSummary,
} from '../analysis/frameworkDetector.ts';
import { buildDetectionInput, detectProjectTypes } from '../detect/projectType.ts';
import {
  analyzeSingleFile,
  type ParsedFileAnalysis,
} from '../analysis/fileIntelligence.ts';
import { buildArchitectureGraph } from '../analysis/architectureMapper.ts';
import { buildEvidenceGraph } from '../analysis/evidenceGraph.ts';
import { annotateFindingsWithBaseline } from '../analysis/baselines.ts';
import { readProjectRulePack } from '../analysis/rulePacks.ts';
import { compareRuns, previousComparableRun } from '../analysis/runComparison.ts';
import { readCachedFileAnalysis, writeCachedFileAnalysis } from '../analysis/analysisCache.ts';
import { sendRunNotification } from '../notifications/webhook.ts';
import { investigateExistingIssues } from '../analysis/issueInvestigator.ts';
import { assessEngineeringCapabilities } from '../analysis/capabilityAssessor.ts';
import { assessLegalAndPrivacyReadiness } from '../analysis/legalAssessor.ts';
import { crossVerifyAnalysis, reviewEvidence, runSupervisorUnderstanding, sanitizeProviderError } from '../ai/geminiService.ts';
import { ensureLocalModel } from '../ai/localModelService.ts';
import { clearAiExecution, noteAiExecution } from '../ai/aiExecutionState.ts';
import { runBrowserVerification } from '../ai/browserVerificationService.ts';
import { buildAllPrompts } from '../prompts/promptEngine.ts';
import { extractDbSchema, generateAllThreeDocuments } from '../documents/docxEngine.ts';
import { ARCHIVE_LIMITS, STORAGE_PATHS } from '../config.ts';

const STAGE_META: Record<StageId, { name: string; group: StageGroup; order: number }> = {
  validate_archive: { name: 'Validate Archive & Security', group: 'Intake', order: 1 },
  snapshot_and_index: { name: 'Create Snapshot & Index Files', group: 'Intake', order: 2 },
  understand_project: { name: 'Detect Stack & Static Project Understanding', group: 'Understand', order: 3 },
  map_architecture: { name: 'Map Dependency Architecture', group: 'Understand', order: 4 },
  investigate_issues: { name: 'Investigate Existing Defects', group: 'Investigate', order: 5 },
  assess_capabilities: { name: 'Assess Engineering Capabilities', group: 'Assess', order: 6 },
  assess_legal: { name: 'Assess Legal & Privacy Readiness', group: 'Assess', order: 7 },
  review_routes: { name: 'Local Route & Business Rule Review', group: 'Investigate', order: 8 },
  generate_prompts: { name: 'Generate Remediation & Upgrade Prompts', group: 'Generate', order: 9 },
  generate_documents: { name: 'Generate Three DOCX Reports', group: 'Deliver', order: 10 },
  validate_outputs: { name: 'Validate Report Integrity', group: 'Deliver', order: 11 },
};

const ruleTokens = new Map<string, string>();
const activeControllers = new Map<string, AbortController>();
const activeQueue: string[] = [];
let runningCount = 0;
const MAX_CONCURRENT_RUNS = 1;
export const MAX_RUN_RETRIES = 3;

export class RetryLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RetryLimitError';
  }
}

export function recoverInterruptedRunsOnStartup(db: DatabaseSync): void {
  const activeStates = [
    'QUEUED',
    'VALIDATING',
    'INDEXING',
    'UNDERSTANDING',
    'MAPPING',
    'INVESTIGATING',
    'ASSESSING',
    'GENERATING_PROMPTS',
    'REVIEWING_ROUTES',
    'GENERATING_DOCUMENTS',
    'VALIDATING_OUTPUT',
  ];
  const placeholders = activeStates.map(() => '?').join(',');
  const now = new Date().toISOString();

  // placeholders is built only from '?' marks; every value stays a bound parameter.
  db.prepare(
    `UPDATE analysis_runs SET status = 'INTERRUPTED', error_message = 'Server restarted while analysis run was in progress. Use Retry to resume.', completed_at = ?
     WHERE status IN (${placeholders})`,
  ).run(now, ...activeStates);

  db.prepare(
    `UPDATE analysis_stages SET status = 'INTERRUPTED', error_message = 'Interrupted by server restart.'
     WHERE status IN (${placeholders})`,
  ).run(...activeStates);
}

export function createAnalysisRun(
  db: DatabaseSync,
  params: {
    projectId: string;
    snapshotId: string;
    cloudAiEnabled: boolean;
    selectedModel: string;
    ruleToken?: string;
    uploadDurationMs?: number;
  },
): AnalysisRunRecord {
  if(!db.prepare('SELECT 1 FROM snapshots WHERE id=? AND project_id=?').get(params.snapshotId,params.projectId))throw Error('Snapshot ownership mismatch');
  if(params.cloudAiEnabled && !mayTransfer(db,params.projectId,params.snapshotId))throw Error('Snapshot consent missing');
  // Duplicate active job prevention per project (D03)
  const existingActive = db
    .prepare(
      `SELECT id FROM analysis_runs WHERE project_id = ? AND status IN ('QUEUED','VALIDATING','INDEXING','UNDERSTANDING','MAPPING','INVESTIGATING','ASSESSING','GENERATING_PROMPTS','REVIEWING_ROUTES','GENERATING_DOCUMENTS','VALIDATING_OUTPUT')`,
    )
    .get(params.projectId) as { id: string } | undefined;

  if (existingActive) {
    if (params.ruleToken) throw new RetryLimitError('Another analysis is active.');
    return getAnalysisRunById(db, existingActive.id)!;
  }

  const runId = `run_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const metrics = { uploadDurationMs: params.uploadDurationMs ?? 0 };

  db.exec('BEGIN;');
  try {
    db.prepare(
      `INSERT INTO analysis_runs (id, project_id, snapshot_id, status, cloud_ai_enabled, selected_model, metrics_json, created_at)
       VALUES (?, ?, ?, 'QUEUED', ?, ?, ?, ?)`,
    ).run(
      runId,
      params.projectId,
      params.snapshotId,
      params.cloudAiEnabled ? 1 : 0,
      params.selectedModel,
      JSON.stringify(metrics),
      now,
    );

    const insertStage = db.prepare(
      `INSERT INTO analysis_stages (id, run_id, stage_id, stage_name, stage_group, stage_order, status, processed_units, total_units, evidence_count, retry_eligible)
       VALUES (?, ?, ?, ?, ?, ?, 'QUEUED', 0, NULL, 0, 1)`,
    );

    for (const stageId of STAGE_IDS) {
      const meta = STAGE_META[stageId];
      insertStage.run(
        `stg_${runId}_${stageId}`,
        runId,
        stageId,
        params.ruleToken && stageId === 'review_routes' ? 'Cloud Rule Matching & Route Trace' : meta.name,
        meta.group,
        meta.order,
      );
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  if (params.ruleToken) ruleTokens.set(runId, params.ruleToken);
  enqueueRun(db, runId);
  return getAnalysisRunById(db, runId)!;
}

function enqueueRun(db: DatabaseSync, runId: string): void {
  if (!activeQueue.includes(runId)) {
    activeQueue.push(runId);
  }
  drainQueue(db);
}

export function cancelAnalysisRun(db: DatabaseSync, runId: string): boolean {
  ruleTokens.delete(runId);
  const controller = activeControllers.get(runId);
  if (controller) {
    controller.abort();
  }
  const idx = activeQueue.indexOf(runId);
  if (idx !== -1) activeQueue.splice(idx, 1);

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE analysis_runs SET status = 'CANCELED', completed_at = ?, error_message = 'Canceled by user.'
     WHERE id = ? AND status NOT IN ('COMPLETED', 'FAILED', 'PARTIAL', 'CANCELED')`,
  ).run(now, runId);
  db.prepare(
    `UPDATE analysis_stages SET status = 'CANCELED'
     WHERE run_id = ? AND status IN ('QUEUED', 'VALIDATING', 'INDEXING', 'UNDERSTANDING', 'MAPPING', 'INVESTIGATING', 'ASSESSING', 'GENERATING_PROMPTS', 'REVIEWING_ROUTES', 'GENERATING_DOCUMENTS', 'VALIDATING_OUTPUT')`,
  ).run(runId);
  return true;
}

export function retryAnalysisRun(db: DatabaseSync, runId: string): AnalysisRunRecord | null {
  const run = getAnalysisRunById(db, runId);
  if (!run) return null;

  if (run.status === 'COMPLETED' || activeControllers.has(runId) || activeQueue.includes(runId)) {
    return run;
  }

  const competingRun = db.prepare(
    "SELECT id FROM analysis_runs WHERE snapshot_id=? AND id<>? AND completed_at IS NULL",
  ).all(run.snapshotId,runId).find(row=>activeControllers.has(String(row.id))||activeQueue.includes(String(row.id)));
  if(competingRun)throw new RetryLimitError('An analysis for this snapshot is already running. Retry after it finishes.');
  if (run.selectedModel === ruleModel) throw new RetryLimitError('Use Cloud rule match to authorize a fresh request.');
  if(run.cloudAiEnabled && !mayTransfer(db,run.projectId,run.snapshotId))throw Error('Snapshot consent missing');
  if (run.retryCount >= MAX_RUN_RETRIES) {
    throw new RetryLimitError(
      `Maximum retry limit (${MAX_RUN_RETRIES} attempts) reached for run ${runId}. Start a new analysis run instead.`,
    );
  }

  db.prepare(
    `UPDATE analysis_runs SET status = 'QUEUED', retry_count = retry_count + 1, error_message = NULL, completed_at = NULL, duration_ms = NULL WHERE id = ?`,
  ).run(runId);

  db.prepare(
    `UPDATE analysis_stages SET status = 'QUEUED', error_message = NULL, started_at = NULL, completed_at = NULL, duration_ms = NULL,
         processed_units = 0, total_units = NULL, evidence_count = 0, limitations_json = '[]'
     WHERE run_id = ? AND (status IN ('FAILED', 'INTERRUPTED', 'CANCELED','PARTIAL') OR (?='PARTIAL' AND stage_id NOT IN ('validate_archive','snapshot_and_index')))`,
  ).run(runId,run.status);

  logEvent({
    level: 'info',
    projectId: run.projectId,
    runId,
    event: 'analysis_run_retried',
    detail: `Retry attempt ${run.retryCount + 1} of ${MAX_RUN_RETRIES}`,
  });

  enqueueRun(db, runId);
  return getAnalysisRunById(db, runId);
}

export function getAnalysisRunById(db: DatabaseSync, runId: string): AnalysisRunRecord | null {
  const row = db.prepare('SELECT * FROM analysis_runs WHERE id = ?').get(runId) as
    | {
        id: string;
        project_id: string;
        snapshot_id: string;
        status: AnalysisStatus;
        cloud_ai_enabled: number;
        selected_model: string;
        started_at: string | null;
        completed_at: string | null;
        duration_ms: number | null;
        error_message: string | null;
        retry_count?: number;
        coverage_notes_json: string;
        metrics_json: string;
        created_at: string;
      }
    | undefined;

  if (!row) return null;

  const stageRows = db
    .prepare('SELECT * FROM analysis_stages WHERE run_id = ? ORDER BY stage_order ASC')
    .all(runId) as Array<{
    id: string;
    run_id: string;
    stage_id: StageId;
    stage_name: string;
    stage_group: StageGroup;
    status: AnalysisStatus;
    started_at: string | null;
    completed_at: string | null;
    duration_ms: number | null;
    processed_units: number;
    total_units: number | null;
    evidence_count: number;
    error_message: string | null;
    limitations_json: string;
    retry_eligible: number;
  }>;

  const stages: AnalysisStageRecord[] = stageRows.map((s) => ({
    id: s.id,
    runId: s.run_id,
    stageId: s.stage_id,
    stageName: s.stage_name,
    stageGroup: s.stage_group,
    status: s.status,
    startedAt: s.started_at,
    completedAt: s.completed_at,
    durationMs: s.duration_ms,
    processedUnits: s.processed_units,
    totalUnits: s.total_units,
    evidenceCount: s.evidence_count,
    errorMessage: s.error_message,
    limitations: JSON.parse(s.limitations_json || '[]'),
    retryEligible: s.retry_eligible === 1,
  }));

  const activity = db.prepare(`
    SELECT responsibility, COUNT(*) AS attempts, SUM(success) AS accepted
    FROM model_usage WHERE run_id = ? AND responsibility IN ('project_understanding', 'evidence_review', 'cross_verification')
    GROUP BY responsibility
  `).all(runId);
  const count = (responsibility: string) => {
    const item = activity.find(record => record.responsibility === responsibility);
    return { attempts: Number(item?.attempts ?? 0), accepted: Number(item?.accepted ?? 0) };
  };
  return {
    id: row.id,
    projectId: row.project_id,
    snapshotId: row.snapshot_id,
    status: row.status,
    cloudAiEnabled: row.cloud_ai_enabled === 1,
    selectedModel: row.selected_model,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    durationMs: row.duration_ms,
    errorMessage: row.error_message,
    retryCount: Number(row.retry_count ?? 0),
    maxRetries: MAX_RUN_RETRIES,
    coverageNotes: JSON.parse(row.coverage_notes_json || '[]'),
    metrics: JSON.parse(row.metrics_json || '{}'),
    modelActivity: {
      understanding: count('project_understanding'),
      evidenceReview: count('evidence_review'),
      crossVerification: count('cross_verification'),
    },
    stages,
    createdAt: row.created_at,
  };
}

function drainQueue(db: DatabaseSync): void {
  if (runningCount >= MAX_CONCURRENT_RUNS || activeQueue.length === 0) return;
  const nextRunId = activeQueue.shift()!;
  runningCount += 1;

  executeRunPipeline(db, nextRunId)
    .catch((err) => {
      logEvent({
        level: 'error',
        runId: nextRunId,
        event: 'pipeline_unhandled_error',
        errorCategory: 'PIPELINE_CRASH',
        detail: (err as Error).message,
      });
    })
    .finally(() => {
      ruleTokens.delete(nextRunId);
      runningCount = Math.max(0, runningCount - 1);
      activeControllers.delete(nextRunId);
      setImmediate(() => drainQueue(db));
    });
}

async function executeRunPipeline(db: DatabaseSync, runId: string): Promise<void> {
  const controller = new AbortController();
  activeControllers.set(runId, controller);

  const runStart = Date.now();
  const run = getAnalysisRunById(db, runId);
  if (!run) return;

  const projectRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(run.projectId) as {
    id: string;
    name: string;
    original_filename: string;
  };
  const snapshotRow = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(run.snapshotId) as {
    id: string;
    storage_rel_path: string;
    fingerprint_sha256: string;
    created_at: string;
  };

  const sourceRootDir = path.join(STORAGE_PATHS.root, snapshotRow.storage_rel_path, 'source');
  const settings = getSystemSettings(db);
  let aiComplete=run.metrics.aiComplete===true;
  const partialStages=new Set<StageId>();
  db.prepare("INSERT OR IGNORE INTO analysis_stages (id,run_id,stage_id,stage_name,stage_group,stage_order,status,processed_units,evidence_count,retry_eligible) VALUES (?,?,'review_routes',?,'Investigate',?,'QUEUED',0,0,1)")
    .run('stg_'+runId+'_review_routes',runId,STAGE_META.review_routes.name,STAGE_META.review_routes.order);
  db.prepare("UPDATE analysis_stages SET stage_name=? WHERE run_id=? AND stage_id='understand_project'")
    .run(STAGE_META.understand_project.name,runId);
  // Refresh dependent artifacts if a resumed run used the previous order or will refresh its route evidence.
  const reviewState = db.prepare("SELECT status, stage_order FROM analysis_stages WHERE run_id=? AND stage_id='review_routes'").get(runId);
  if (reviewState?.status !== 'COMPLETED' || reviewState.stage_order !== STAGE_META.review_routes.order) {
    db.prepare(`
      UPDATE analysis_stages SET status='QUEUED', started_at=NULL, completed_at=NULL, duration_ms=NULL,
        processed_units=0, total_units=NULL, evidence_count=0, limitations_json='[]', error_message=NULL
      WHERE run_id=? AND status='COMPLETED' AND stage_id IN ('generate_prompts','generate_documents','validate_outputs')
    `).run(runId);
  }
  const updateStageOrder = db.prepare('UPDATE analysis_stages SET stage_order=? WHERE run_id=? AND stage_id=?');
  for (const id of ['review_routes', 'generate_prompts'] as const) updateStageOrder.run(STAGE_META[id].order, runId, id);
  const enriched=new Set<string>();
  const coverageNotes: string[] = [];
  const metrics: AnalysisRunRecord['metrics'] = { ...run.metrics };

  db.prepare(`UPDATE analysis_runs SET started_at = COALESCE(started_at, ?) WHERE id = ?`).run(
    new Date().toISOString(),
    runId,
  );

  const setRunStatus = (status: AnalysisStatus, errMsg?: string | null) => {
    db.prepare(`UPDATE analysis_runs SET status = ?, error_message = ? WHERE id = ?`).run(
      status,
      errMsg ?? null,
      runId,
    );
  };

  const runStage = async <T>(
    stageId: StageId,
    runStatus: AnalysisStatus,
    fn: (reportProgress: (processed: number, total: number | null, evidenceCount?: number, limitations?: string[]) => void) => Promise<T>,
  ): Promise<T> => {
    if (controller.signal.aborted) {
      throw new Error('CANCELED');
    }

    const existing = db
      .prepare('SELECT status FROM analysis_stages WHERE run_id = ? AND stage_id = ?')
      .get(runId, stageId) as { status: AnalysisStatus };

    // Skip already completed stages on retry!
    if (existing?.status === 'COMPLETED') {
      return undefined as unknown as T;
    }

    setRunStatus(runStatus);
    const stStart = Date.now();
    db.prepare(
      `UPDATE analysis_stages SET status = ?, started_at = ?, error_message = NULL WHERE run_id = ? AND stage_id = ?`,
    ).run(runStatus, new Date().toISOString(), runId, stageId);

    const reportProgress = (
      processed: number,
      total: number | null,
      evidenceCount = 0,
      limitations: string[] = [],
    ) => {
      db.prepare(
        `UPDATE analysis_stages SET processed_units = ?, total_units = ?, evidence_count = ?, limitations_json = ? WHERE run_id = ? AND stage_id = ?`,
      ).run(processed, total, evidenceCount, JSON.stringify(limitations), runId, stageId);
    };

    try {
      await new Promise<void>(resolve=>setImmediate(resolve));
      controller.signal.throwIfAborted();
      const result = await fn(reportProgress);
      if (controller.signal.aborted) {
        throw new Error('CANCELED');
      }
      const durationMs = Date.now() - stStart;
      const stageStatus: AnalysisStatus = partialStages.has(stageId) ? 'PARTIAL' : 'COMPLETED';
      db.prepare(
        `UPDATE analysis_stages SET status = ?, completed_at = ?, duration_ms = ? WHERE run_id = ? AND stage_id = ?`,
      ).run(stageStatus,new Date().toISOString(), durationMs, runId, stageId);
      const counted = db
        .prepare('SELECT processed_units, total_units, evidence_count, limitations_json FROM analysis_stages WHERE run_id=? AND stage_id=?')
        .get(runId, stageId) as { processed_units:number; total_units:number|null; evidence_count:number; limitations_json:string };
      logEvent({
        level: stageStatus === 'PARTIAL' ? 'warn' : 'info',
        projectId: run.projectId,
        runId,
        stage: stageId,
        event: 'analysis_stage_completed',
        durationMs,
        detail: `${stageStatus} | ${counted.processed_units}/${counted.total_units ?? 0} units | ${counted.evidence_count} evidence | ${(JSON.parse(counted.limitations_json || '[]') as string[]).length} limitations`,
      });
      return result;
    } catch (err) {
      const durationMs = Date.now() - stStart;
      const msg = (err as Error).message;
      const isCancel = msg === 'CANCELED' || controller.signal.aborted;
      db.prepare(
        `UPDATE analysis_stages SET status = ?, completed_at = ?, duration_ms = ?, error_message = ? WHERE run_id = ? AND stage_id = ?`,
      ).run(isCancel ? 'CANCELED' : 'FAILED', new Date().toISOString(), durationMs, msg, runId, stageId);
      logEvent({
        level: 'error',
        projectId: run.projectId,
        runId,
        stage: stageId,
        event: 'analysis_stage_failed',
        durationMs,
        errorCategory: isCancel ? 'CANCELED' : 'STAGE_ERROR',
        detail: msg,
      });
      throw err;
    }
  };

  try {
    // Stage 1 & 2: Validate & Snapshot Indexing
    const allRelativePaths = collectAllRelativePaths(sourceRootDir);

    await runStage('validate_archive', 'VALIDATING', async (progress) => {
      const archive=path.join(STORAGE_PATHS.root,snapshotRow.storage_rel_path,'original.zip');
      if(await computeFileSha256(archive)!==snapshotRow.fingerprint_sha256)
        throw Error('Stored archive no longer matches the imported fingerprint.');
      progress(1,1,1,['Stored ZIP matched its import SHA-256. Intake checked archive safety before extraction.']);

    });

    const parsedFiles = await runStage('snapshot_and_index', 'INDEXING', async (progress) => {
      const idxStart = Date.now();
      const maxSingleBytes = settings.maxFileSizeKb * 1024;
      const analyzed: ParsedFileAnalysis[] = [];
      let reusedFromCache = 0;
      const fileIdByPath = new Map<string, string>();

        for (let i = 0; i < allRelativePaths.length; i++) {
          if(i%16===0){
            progress(i,allRelativePaths.length,i);
            await new Promise<void>(resolve=>setImmediate(resolve));
          }
          if (controller.signal.aborted) throw new Error('CANCELED');
          const relPath = allRelativePaths[i];
          const absPath = path.join(sourceRootDir, relPath);
          const stat = fs.statSync(absPath);
          const fileSha = crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');

          const cached = readCachedFileAnalysis(db, relPath, fileSha, maxSingleBytes);
          if (cached) {
            analyzed.push(cached);
            reusedFromCache += 1;
            continue;
          }
          const parsed = analyzeSingleFile(relPath, absPath, stat.size, fileSha, maxSingleBytes);
          writeCachedFileAnalysis(db, relPath, fileSha, maxSingleBytes, parsed);
          analyzed.push(parsed);

        }
      progress(allRelativePaths.length, allRelativePaths.length, allRelativePaths.length, [
        `Parsed ${allRelativePaths.length - reusedFromCache} file(s); reused ${reusedFromCache} cached parse result(s) for unchanged SHA-256 content.`,
      ]);
      controller.signal.throwIfAborted();
      db.exec('BEGIN;');
      try {
        // Clear any partial index rows for this snapshot if retrying
        db.prepare('DELETE FROM imported_files WHERE snapshot_id = ?').run(run.snapshotId);

        const insertFile = db.prepare(
          `INSERT INTO imported_files (id, snapshot_id, relative_path, extension, language, size_bytes, line_count, sha256, excluded, exclusion_reason, has_secrets_redacted)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        const insertClass = db.prepare(
          `INSERT INTO file_classifications (file_id, snapshot_id, category, confidence, evidence, architectural_layer)
           VALUES (?, ?, ?, ?, ?, ?)`,
        );
        const insertSymbol = db.prepare(
          `INSERT INTO symbols (id, file_id, snapshot_id, symbol_type, name, line_number)
           VALUES (?, ?, ?, ?, ?, ?)`,
        );

        for (let i=0;i<analyzed.length;i++){
          const parsed=analyzed[i],relPath=parsed.relativePath;
          const fileId = `fil_${crypto.createHash('sha1').update(`${run.snapshotId}:${relPath}`).digest('hex').slice(0, 12)}`;
          fileIdByPath.set(relPath, fileId);

          insertFile.run(
            fileId,
            run.snapshotId,
            parsed.relativePath,
            parsed.extension,
            parsed.language,
            parsed.sizeBytes,
            parsed.lineCount,
            parsed.sha256,
            parsed.excluded ? 1 : 0,
            parsed.exclusionReason,
            parsed.hasSecretsRedacted ? 1 : 0,
          );
          insertClass.run(
            fileId,
            run.snapshotId,
            parsed.category,
            parsed.classificationConfidence,
            parsed.classificationEvidence,
            parsed.architecturalLayer,
          );

          for (const fn of parsed.functions.slice(0, 40)) {
            insertSymbol.run(`sym_${crypto.randomBytes(6).toString('hex')}`, fileId, run.snapshotId, 'function', fn, parsed.symbolLines?.[fn]??1);
          }
          for (const cls of parsed.classes.slice(0, 20)) {
            insertSymbol.run(`sym_${crypto.randomBytes(6).toString('hex')}`, fileId, run.snapshotId, 'class', cls, parsed.symbolLines?.[cls]??1);
          }
          for (const cmp of parsed.components.slice(0, 20)) {
            insertSymbol.run(`sym_${crypto.randomBytes(6).toString('hex')}`, fileId, run.snapshotId, 'component', cmp, parsed.symbolLines?.[cmp]??1);
          }

          if (i % 20 === 0 || i === allRelativePaths.length - 1) {
            progress(i + 1, allRelativePaths.length, i + 1);
          }
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }

      metrics.indexingDurationMs = Date.now() - idxStart;
      return analyzed;
    });

    const effectiveParsedFiles =
      parsedFiles || loadParsedFilesFromSnapshot(db, sourceRootDir, run.snapshotId, settings.maxFileSizeKb * 1024);

    const meaningfulFiles = effectiveParsedFiles.filter((f) => !f.excluded);
    if(!meaningfulFiles.length){
      db.prepare("UPDATE analysis_runs SET status='BLOCKED',completed_at=?,error_message=? WHERE id=?").run(new Date().toISOString(),'No indexable project files',runId);
      db.prepare("UPDATE analysis_stages SET status='BLOCKED' WHERE run_id=? AND status='QUEUED'").run(runId);
      return;
    }
    const coverage=meaningfulFiles.map(f=>({path:f.relativePath,language:f.language,
      parser:f.parserNote,syntax:f.parserNote==='Lezer Python'?'Lezer Python':/\.(?:[mc]?[jt]s|[jt]sx)$/i.test(f.relativePath)?'esbuild':/\.json$/i.test(f.relativePath)?'JSON':'not parsed',
      symbols:f.functions.length+f.classes.length+f.components.length,imports:f.imports.length,errors:f.syntaxErrors.length}));
    const byLanguage:Record<string,{indexed:number,parsed:number}>=Object.create(null);
    for(const file of coverage){
      const lang=byLanguage[file.language]??={indexed:0,parsed:0};
      lang.indexed++;
      if(file.syntax!=='not parsed')lang.parsed++;
    }
    Object.assign(metrics,{coverage,byLanguage});
    const unsupported=coverage.filter(f=>f.syntax==='not parsed').length;
    if(unsupported)coverageNotes.push(unsupported+' files without grammar-level parsing. See run metrics for file coverage.');
    const excludedCount = effectiveParsedFiles.length - meaningfulFiles.length;
    const totalBytes = effectiveParsedFiles.reduce((acc, f) => acc + f.sizeBytes, 0);

    // Build fileIdByPath lookup
    const fileIdRows = db
      .prepare('SELECT id, relative_path FROM imported_files WHERE snapshot_id = ?')
      .all(run.snapshotId) as Array<{ id: string; relative_path: string }>;
    const fileIdByPath = new Map(fileIdRows.map((r) => [r.relative_path, r.id]));

    // Stage 3: Understand Project (Deterministic + AI Supervisor)
    let detection!: ProjectDetectionSummary;
    let architectureNarrative = '';

    const understood = await runStage('understand_project', 'UNDERSTANDING', async (progress) => {
      detection = detectProjectTechnologies(sourceRootDir, allRelativePaths);
      // Multi-label type detection from the parsed snapshot (metrics are free-form;
      // no schema change). The owner can override a type in the UI later.
      const typeDetection = detectProjectTypes(buildDetectionInput(effectiveParsedFiles));
      const primaryType = typeDetection.primary;
      Object.assign(metrics, {
        projectType: {
          primary: primaryType ? { id: primaryType.id, name: primaryType.name, confidence: primaryType.confidence } : null,
          secondary: typeDetection.secondary.map((entry) => ({ id: entry.id, confidence: entry.confidence })),
          ambiguous: typeDetection.ambiguous,
          ambiguities: typeDetection.ambiguities.slice(0, 3),
        },
      });
      logEvent({
        level: 'info',
        projectId: run.projectId,
        runId,
        event: 'project_type_detected',
        detail: primaryType
          ? `${primaryType.id} ${primaryType.name} (${primaryType.confidence})${typeDetection.ambiguous ? ' - ambiguous, owner confirmation recommended' : ''}`
          : 'No type signal matched; owner question needed.',
      });
      coverageNotes.push(...detection.capabilityLimitations);

      progress(meaningfulFiles.length, meaningfulFiles.length, detection.technologies.length,
        ['Local stack classification finished.']);
      let purpose = detection.defaultPurpose;
      let intendedUsers = detection.intendedUsers;
      architectureNarrative = `${detection.applicationType} using ${detection.detectedStack.join(', ') || detection.primaryLanguage}.`;

      if (run.cloudAiEnabled && mayTransfer(db,run.projectId,run.snapshotId)) {
        const aiRes = await runSupervisorUnderstanding(
          db,
          runId,
          run.projectId,
          run.selectedModel,
          detection,
          meaningfulFiles,
          controller.signal,
        );
        controller.signal.throwIfAborted();
        // AI completeness means a cloud model was accepted. A bounded context
        // note is a limitation, not a failed AI pass.
        aiComplete=aiRes.usedAi;
        purpose = aiRes.projectPurpose;
        intendedUsers = aiRes.intendedUsers;
        architectureNarrative = aiRes.architectureNarrative;
        if (aiRes.limitationNote) coverageNotes.push(aiRes.limitationNote);

        for (const f of meaningfulFiles) {
          const aiSummary = aiRes.fileResponsibilities.get(f.relativePath);
          if (aiSummary) {
            enriched.add(f.relativePath);
            f.primaryResponsibility = aiSummary;
          }
        }
      } else {
        coverageNotes.push('Cloud AI processing was not authorized for this run; deterministic static understanding applied.');
      }

      db.prepare(
        `UPDATE snapshots SET total_entries = ?, meaningful_file_count = ?, excluded_file_count = ?, total_bytes = ?, primary_language = ?, application_type = ?, project_purpose = ?, intended_users = ?, architecture_narrative = ?, detected_stack_json = ?, tech_detections_json = ?, summary_limitations_json = ? WHERE id = ?`,
      ).run(
        effectiveParsedFiles.length,
        meaningfulFiles.length,
        excludedCount,
        totalBytes,
        detection.primaryLanguage,
        detection.applicationType,
        purpose,
        intendedUsers,
        architectureNarrative,
        JSON.stringify(detection.detectedStack),
        JSON.stringify(detection.technologies),
        JSON.stringify(coverageNotes),
        run.snapshotId,
      );

      if(detection.primaryLanguage==='Unknown' && !detection.technologies.length)partialStages.add('understand_project');
      progress(meaningfulFiles.length, meaningfulFiles.length, detection.technologies.length,
        ['Local stack classification finished.',...coverageNotes]);
      return true;
    });

    if (!understood) {
      detection=detectProjectTechnologies(sourceRootDir,allRelativePaths);
      const existingSnap = loadSnapshotRecord(db, run.snapshotId);
      if (existingSnap) {
        architectureNarrative =
          existingSnap.architectureNarrative || existingSnap.projectPurpose || architectureNarrative;
        for (const note of existingSnap.summaryLimitations) {
          if (!coverageNotes.includes(note)) coverageNotes.push(note);
        }
      }
      const existingDescs = db
        .prepare(
          `SELECT f.relative_path, d.primary_responsibility
           FROM file_descriptions d
           JOIN imported_files f ON f.id = d.file_id
           WHERE d.snapshot_id = ? AND d.ai_enriched = 1`,
        )
        .all(run.snapshotId) as Array<{ relative_path: string; primary_responsibility: string }>;
      const descMap = new Map(existingDescs.map((d) => [d.relative_path, d.primary_responsibility]));
      for (const f of meaningfulFiles) {
        const aiSummary = descMap.get(f.relativePath);
        if (aiSummary) f.primaryResponsibility = aiSummary;
      }
    }

    // Stage 4: Map Architecture
    const archResult = await runStage('map_architecture', 'MAPPING', async (progress) => {
      const arch = buildArchitectureGraph(run.snapshotId, effectiveParsedFiles, fileIdByPath);
      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM dependency_edges WHERE snapshot_id = ?').run(run.snapshotId);
        const insEdge = db.prepare(
          `INSERT INTO dependency_edges (id, snapshot_id, source_file_id, source_path, target_file_id, target_path, edge_type, certainty, evidence_ref, label)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const e of arch.edges) {
          insEdge.run(
            e.id,
            e.snapshotId,
            e.sourceFileId,
            e.sourcePath,
            e.targetFileId,
            e.targetPath,
            e.edgeType,
            e.certainty,
            e.evidenceRef,
            e.label,
          );
        }

        // Persist initial file descriptions
        db.prepare('DELETE FROM file_descriptions WHERE snapshot_id = ?').run(run.snapshotId);
        const insDesc = db.prepare(
          `INSERT INTO file_descriptions (file_id, snapshot_id, primary_responsibility, imports_json, exports_json, functions_json, classes_json, components_json, dependencies_json, incoming_references_json, related_routes_json, related_db_ops_json, related_tests_json, associated_finding_ids_json, evidence_ids_json, ai_enriched)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?)`,
        );
        for (const f of meaningfulFiles) {
          const fid = fileIdByPath.get(f.relativePath);
          if (!fid) continue;
          const inc = arch.incomingReferencesByFile.get(f.relativePath) || [];
          const deps = arch.dependenciesByFile.get(f.relativePath) || [];
          const relatedTests = inc.filter((p) => /\.(test|spec)\.|tests?\//i.test(p));
          insDesc.run(
            fid,
            run.snapshotId,
            f.primaryResponsibility,
            JSON.stringify(f.imports),
            JSON.stringify(f.exports),
            JSON.stringify(f.functions),
            JSON.stringify(f.classes),
            JSON.stringify(f.components),
            JSON.stringify(deps),
            JSON.stringify(inc),
            JSON.stringify(f.routes.map((r) => `${r.method} ${r.path}`)),
            JSON.stringify(f.databaseOps.map((d) => d.operation)),
            JSON.stringify(relatedTests),
            enriched.has(f.relativePath) ? 1 : 0,
          );
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }

      progress(arch.edges.length, arch.edges.length, arch.edges.length);
      return arch;
    });

    const effectiveArch =
      archResult || buildArchitectureGraph(run.snapshotId, effectiveParsedFiles, fileIdByPath);

    const product=understandProduct(meaningfulFiles,detection,effectiveArch.edges);

    // Stage 5: Investigate Existing Issues
    const investigation = await runStage('investigate_issues', 'INVESTIGATING', async (progress) => {
      const rulePack = readProjectRulePack(run.projectId);
      if (rulePack.error) coverageNotes.push(`Project rule pack ignored: ${rulePack.error}`);
      const inv = investigateExistingIssues(
        runId,
        run.snapshotId,
        effectiveParsedFiles,
        effectiveArch,
        detection,
        rulePack.rules,
      );

      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM evidence WHERE snapshot_id = ?').run(run.snapshotId);
        db.prepare('DELETE FROM findings WHERE run_id = ?').run(runId);

        const insEv = db.prepare(
          `INSERT INTO evidence (id, snapshot_id, file_path, start_line, end_line, excerpt, evidence_type, hash)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const ev of inv.evidence) {
          insEv.run(ev.id, ev.snapshotId, ev.filePath, ev.startLine, ev.endLine, ev.excerpt, ev.evidenceType, ev.hash);
        }

        const insFind = db.prepare(
          `INSERT INTO findings (id, run_id, snapshot_id, title, category, severity, confidence, detection_method, affected_files_json, source_ranges_json, evidence_ids_json, current_implementation, expected_behavior, root_cause, technical_impact, user_impact, dependencies_json, recommended_correction, implementation_sequence, regression_risks, acceptance_criteria_json, verification_instructions, is_static_evidence, confidence_score, confidence_factors_json, group_key, fingerprint)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const f of inv.findings) {
          insFind.run(
            f.id,
            f.runId,
            f.snapshotId,
            f.title,
            f.category,
            f.severity,
            f.confidence,
            f.detectionMethod,
            JSON.stringify(f.affectedFiles),
            JSON.stringify(f.sourceRanges),
            JSON.stringify(f.evidenceIds),
            f.currentImplementation,
            f.expectedBehavior,
            f.rootCause,
            f.technicalImpact,
            f.userImpact,
            JSON.stringify(f.dependencies),
            f.recommendedCorrection,
            f.implementationSequence,
            f.regressionRisks,
            JSON.stringify(f.acceptanceCriteria),
            f.verificationInstructions,
            f.isStaticEvidence ? 1 : 0,
            f.confidenceScore,
            JSON.stringify(f.confidenceFactors),
            f.groupKey,
            f.fingerprint,
          );
        }

        // Link associated findings back to file_descriptions
        const findingsByFile = new Map<string, string[]>();
        const evByFile = new Map<string, string[]>();
        for (const f of inv.findings) {
          for (const fp of f.affectedFiles) {
            const list = findingsByFile.get(fp) || [];
            list.push(f.id);
            findingsByFile.set(fp, list);
            const evList = evByFile.get(fp) || [];
            evList.push(...f.evidenceIds);
            evByFile.set(fp, evList);
          }
        }
        const updDesc = db.prepare(
          `UPDATE file_descriptions SET associated_finding_ids_json = ?, evidence_ids_json = ? WHERE file_id = ?`,
        );
        for (const [fp, fids] of findingsByFile.entries()) {
          const fileId = fileIdByPath.get(fp);
          if (fileId) {
            updDesc.run(JSON.stringify(fids), JSON.stringify(Array.from(new Set(evByFile.get(fp) || []))), fileId);
          }
        }

        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }

      progress(meaningfulFiles.length, meaningfulFiles.length, inv.evidence.length);
      return inv;
    });

    // Stage 6: Assess Capabilities
    const capabilities = await runStage('assess_capabilities', 'ASSESSING', async (progress) => {
      const caps = assessEngineeringCapabilities(runId, run.snapshotId, detection, effectiveParsedFiles);
      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM engineering_capabilities WHERE run_id = ?').run(runId);
        const insCap = db.prepare(
          `INSERT INTO engineering_capabilities (id, run_id, snapshot_id, capability_id, category, name, status, applicable, payload_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const c of caps) {
          insCap.run(c.id, c.runId, c.snapshotId, c.capabilityId, c.category, c.name, c.status, c.applicable ? 1 : 0, JSON.stringify(c));
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      progress(caps.length, caps.length, caps.filter((c) => c.applicable).length);
      return caps;
    });

    // Stage 7: Assess Legal & Privacy
    const legal = await runStage('assess_legal', 'ASSESSING', async (progress) => {
      const legs = assessLegalAndPrivacyReadiness(runId, run.snapshotId, detection, effectiveParsedFiles);
      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM legal_assessments WHERE run_id = ?').run(runId);
        const insLeg = db.prepare(
          `INSERT INTO legal_assessments (id, run_id, snapshot_id, requirement_key, title, jurisdiction, applicability_status, payload_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const l of legs) {
          insLeg.run(l.id, l.runId, l.snapshotId, l.requirementKey, l.title, l.jurisdiction, l.applicabilityStatus, JSON.stringify(l));
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      progress(legs.length, legs.length, legs.length);
      return legs;
    });

    // Load persisted records cleanly for prompt + document generation
    const snapshotRecord = loadSnapshotRecord(db, run.snapshotId)!;
    const allFindings = investigation?.findings || loadFindingsForRun(db, runId);
    const allEvidence = investigation?.evidence || loadEvidenceForSnapshot(db, run.snapshotId);
    const allCaps = capabilities || loadCapabilitiesForRun(db, runId);
    const allLegal = legal || loadLegalForRun(db, runId);

    // Independent consistency check. Fail closed before writing prompts or documents.
    const sourceLines=new Map(meaningfulFiles.map(f=>[f.relativePath,Math.max(1,f.lineCount)]));
    const references=new Map(allEvidence.map(ev=>[ev.id,ev]));
    for(const finding of allFindings){
      const invalid=finding.sourceRanges.some(r=>r.startLine<1 || r.endLine<r.startLine || r.endLine>(sourceLines.get(r.filePath)||0));
      const unsupported=!finding.evidenceIds.some(id=>{
        const ev=references.get(id);
        return ev && finding.affectedFiles.includes(ev.filePath) && ev.startLine>0 && ev.endLine>=ev.startLine && ev.endLine<=(sourceLines.get(ev.filePath)||0);
      });
      if(invalid || (finding.confidence==='Confirmed' && unsupported))throw Error('Invalid source evidence for '+finding.id);
    }
    for(const cap of allCaps){
      if(cap.existingFilesToExtend.some(path=>!sourceLines.has(path)))throw Error('Invalid extension target for '+cap.capabilityId);
      if(!cap.applicable && cap.status==='MISSING')throw Error('Contradictory capability status');
    }

    // Stage 8: Collect route and business-rule evidence before assembling prompts.
    const reviewed=await runStage('review_routes','REVIEWING_ROUTES',async progress=>{
      const total=meaningfulFiles.reduce((sum,file)=>sum+file.routes.length,0);
      progress(0,total,0,['Local review checks run separately from document generation.']);
      const cloudOnly = run.selectedModel === ruleModel;
      let routeLocalModel = '';
      if (!cloudOnly) {
        routeLocalModel = await ensureLocalModel(true);
        if (routeLocalModel) noteAiExecution({ provider: 'local', model: routeLocalModel, stage: 'review_routes', runId });
      }
      const result=await reviewRoutes(meaningfulFiles,effectiveArch.edges,controller.signal,{db,runId},
        (processed,valid)=>{
          // Refresh the live badge during this long local stage so it never
          // expires back to the configured provider mid-stage.
          if (routeLocalModel) noteAiExecution({ provider: 'local', model: routeLocalModel, stage: 'review_routes', runId });
          progress(processed,total,valid,['Evidence count represents validated model checks.']);
        },cloudOnly);
      if (cloudOnly) {
        const token = ruleTokens.get(runId);
        ruleTokens.delete(runId);
        if (!token) throw Error('Start a new cloud rule match with consent for this run.');
        const match = await matchCloudRules(result, token, controller.signal, (done, count) =>
          progress(total,total,0,[`Hugging Face scored ${done}/${count} README candidates.`]));
        result.state = `Cloud rule matching · ${match.completed}/${match.total} README candidates scored, ${match.matches} candidate links, ${match.calls} requests.`;
        result.modelDiagnostic = [match.reason, 'Only route labels and README candidates were compared. Source enforcement checks remain pending.'].filter(Boolean).join(' ');
        for (const route of result.routes) route.outcome = `Cloud candidate links: ${route.cloudRuleRefs?.join(', ') || 'none recorded'}. Source checks pending.`;
        coverageNotes.push(result.state);

      }
      const valid = result.coverage?.reviewedChecks ?? 0;
      const expected = total * routeQuestions.length;
      const reviewedRules = result.coverage?.reviewedRules ?? 0;
      // Static-only route review is an explicit design choice, not a failure.
      // Only an opted-in local model with incomplete coverage marks PARTIAL.
      if (process.env.AEGIS_LOCAL_REVIEW_MODEL?.trim() && (valid < expected || reviewedRules < result.rules.length)) {
        partialStages.add('review_routes');
      }
      // Live browser evidence: render the snapshot locally, page by page.
      try {
        const browser = await runBrowserVerification(
          sourceRootDir,
          meaningfulFiles.map((f) => f.relativePath),
        );
        result.browserVerification = browser;
        if (browser.tested) {
          coverageNotes.push(`Browser verification: rendered ${browser.pages.length} page(s) from ${browser.entry} in local Chrome; broken links: ${browser.brokenLinks.length}.`);
        } else {
          coverageNotes.push(`Browser verification skipped: ${browser.note}`);
        }
      } catch (err) {
        // Browser verification is best-effort evidence and must never fail the run.
        logEvent({
          level: 'warn', projectId: run.projectId, runId, stage: 'review_routes',
          event: 'browser_verification_failed', errorCategory: 'BROWSER_ERROR',
          detail: err instanceof Error ? err.message : String(err),
        });
      }
      db.prepare('INSERT OR REPLACE INTO route_review_results VALUES (?,?)').run(runId,JSON.stringify(result));
      progress(result.routes.length,total,valid,[
        result.state,
        ...(result.modelDiagnostic ? [result.modelDiagnostic] : []),
        `${valid}/${expected} route model checks validated across ${result.coverage?.reviewedRoutes ?? 0}/${total} fully reviewed routes.`,
        `${reviewedRules}/${result.rules.length} README rule candidates reviewed by the model.`,
      ]);
      return result;
    });
    const savedRouteReview=db.prepare('SELECT payload_json FROM route_review_results WHERE run_id=?').get(runId);
    const routeReview=reviewed||(savedRouteReview?JSON.parse(String(savedRouteReview.payload_json)) as RouteReview:undefined);
    if(routeReview){
      metrics.routeReview={
        discovered:routeReview.routes.length,
        reviewed:routeReview.coverage?.reviewedRoutes||0,
        suspected:routeReview.routes.reduce((total,row)=>total+row.checks.filter(check=>check.includes('Suspected')).length,0),
      };
      if (metrics.routeReview.reviewed < metrics.routeReview.discovered || (routeReview.coverage?.reviewedRules ?? 0) < routeReview.rules.length) {
        if (run.selectedModel !== ruleModel) {
          coverageNotes.push(process.env.AEGIS_LOCAL_REVIEW_MODEL?.trim()
            ? `Opted-in local model reviewed ${metrics.routeReview.reviewed}/${metrics.routeReview.discovered} discovered routes in full and ${routeReview.coverage?.reviewedRules ?? 0}/${routeReview.rules.length} README rule candidates.`
            : `Route review ran on static evidence only (${metrics.routeReview.reviewed}/${metrics.routeReview.discovered} routes, ${routeReview.coverage?.reviewedRules ?? 0}/${routeReview.rules.length} README candidates model-reviewed) — no model is required for this stage; AI stages use OpenRouter.`);
        }
        if (routeReview.modelDiagnostic) coverageNotes.push(routeReview.modelDiagnostic);
      }
    }

    // Department coverage is assessed after model review so accepted checks can
    // promote evidence-backed departments from PARTIAL to VERIFIED.
    product.departments=assessDepartments({files:meaningfulFiles,detection,product,edges:effectiveArch.edges,
      findings:allFindings,capabilities:allCaps,legal:allLegal});
    const verifiedDepartments=markModelVerifiedDepartments(product.departments,routeReview);
    const departmentCoverageComplete=departmentGatePassed(product.departments);
    if(!departmentCoverageComplete){
      const partial=product.departments.filter(row=>row.verificationStatus==='PARTIAL').length;
      const unknown=product.departments.filter(row=>row.verificationStatus==='UNKNOWN').length;
      const notApplicable=product.departments.filter(row=>row.applicability==='NOT_APPLICABLE').length;
      coverageNotes.push('Department evidence gate incomplete: '+partial+' partially analyzed, '+unknown+' without evidence, '+notApplicable+' not applicable.');
    }
    if(verifiedDepartments) coverageNotes.push(`Model-reviewed departments: ${verifiedDepartments}.`);

    // Stage 9: Generate Prompts
    const prompts = await runStage('generate_prompts', 'GENERATING_PROMPTS', async (progress) => {
      let review='';
      const acceptedUnderstanding = run.cloudAiEnabled && db.prepare(
        "SELECT 1 FROM model_usage WHERE run_id=? AND responsibility='project_understanding' AND success=1 AND created_at >= (SELECT started_at FROM analysis_stages WHERE run_id=? AND stage_id='understand_project') LIMIT 1"
      ).get(runId, runId);
      if (run.cloudAiEnabled && !acceptedUnderstanding) {
        aiComplete=false; // a retry must re-earn AI completeness in this run
        coverageNotes.push('Cloud evidence review skipped because this project understanding pass produced no accepted cloud model output.');
      } else if(run.cloudAiEnabled && mayTransfer(db,run.projectId,run.snapshotId)){
        try {
          review=await reviewEvidence(db,run,controller.signal,allEvidence,allFindings,allCaps,allLegal);
          if(!review) {aiComplete=false;coverageNotes.push('AI evidence review unavailable or no source evidence.')}
        } catch (error) {
          controller.signal.throwIfAborted();
          aiComplete=false;
          coverageNotes.push(sanitizeProviderError(error));
        }
      }
      // Cross-verification: the available model checks backend output against its
      // own draft and live browser evidence, then integrates evidence-cited fixes.
      try {
        const cross = await crossVerifyAnalysis(db, run, {
          detectionStack: detection.detectedStack,
          deterministicPurpose: detection.defaultPurpose,
          currentPurpose: snapshotRecord.projectPurpose,
          currentArchitectureNarrative: architectureNarrative,
          findings: allFindings,
          capabilities: allCaps,
          departments: (product.departments || []).map((d) => ({
            department: d.department, verificationStatus: d.verificationStatus, evidenceCount: d.evidence.length,
          })),
          evidence: allEvidence,
          browser: routeReview?.browserVerification ?? null,
        }, controller.signal);
        if (cross) {
          review += '\nCross-verification (backend vs AI):\n' + cross.lines.join('\n') +
            '\nIntegrated summary: ' + cross.integratedSummary;
          coverageNotes.push(`Cross-verification completed: ${cross.accepted} validated verdicts.`);
        }
      } catch (error) {
        controller.signal.throwIfAborted();
        coverageNotes.push(`Cross-verification unavailable: ${sanitizeProviderError(error)}`);
      }
      const prms = buildAllPrompts({
        product,
        routeReview,
        runId,
        projectName: projectRow.name,
        snapshot: snapshotRecord,
        detection,
        architectureNarrative: (architectureNarrative || snapshotRecord.projectPurpose)+review,
        files: effectiveParsedFiles,
        findings: allFindings,
        capabilities: allCaps,
        legalAssessments: allLegal,
      });

      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM generated_prompts WHERE run_id = ?').run(runId);
        const insPrm = db.prepare(
          `INSERT INTO generated_prompts (id, run_id, snapshot_id, prompt_type, template_version, title, content, char_count, validation_passed, validation_notes_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const p of prms) {
          insPrm.run(
            p.id,
            p.runId,
            p.snapshotId,
            p.promptType,
            p.templateVersion,
            p.title,
            p.content,
            p.charCount,
            p.validationPassed ? 1 : 0,
            JSON.stringify(p.validationNotes),
            p.createdAt,
          );
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      progress(prms.length, prms.length, prms.filter(prompt => prompt.validationPassed).length,
        ['Prompts assembled and validated locally using saved project and route review evidence.']);
      return prms;
    });

    const effectivePrompts = (prompts || loadPromptsForRun(db, runId)).filter(p=>p.promptType!=='UNIVERSAL_RESTRUCTURING');

    if(effectivePrompts.length!==2 || effectivePrompts.some(p=>!p.validationPassed)) throw Error('Prompt validation failed');
    if(!aiComplete && !coverageNotes.length)coverageNotes.push('No complete AI review. Verify conclusions independently.');
    if(allCaps.some(c=>c.status==='UNKNOWN'))coverageNotes.push('Some engineering controls remain unknown. Check source and deployment settings.');
    snapshotRecord.summaryLimitations=[...new Set([...snapshotRecord.summaryLimitations,...coverageNotes])];
    // Stage 10: Generate 3 DOCX Documents
    const previousRunId = previousComparableRun(db, run.projectId, runId);
    let runComparison = null;
    if (previousRunId) {
      try {
        runComparison = compareRuns(db, previousRunId, runId);
      } catch (err) {
        coverageNotes.push(`Run comparison unavailable: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    const docStart = Date.now();
    await runStage('generate_documents', 'GENERATING_DOCUMENTS', async (progress) => {
      const importedFiles = loadImportedFiles(db, run.snapshotId);
      const fileIntel = loadFileIntelList(db, run.snapshotId);
      const envNames = extractEnvVariableNames(effectiveParsedFiles);
      const buildCmds = detection.manifests.flatMap((m) =>
        Object.entries(m.scripts).map(([script, command]) => ({ script, command })),
      );

      const context={
        product,
        routeReview,
        runId,
        projectName: projectRow.name,
        originalFilename: projectRow.original_filename,
        snapshot: snapshotRecord,
        technologies: detection.technologies,
        architectureNarrative: architectureNarrative || snapshotRecord.projectPurpose,
        files: importedFiles,
        fileIntel,
        edges: effectiveArch.edges,

        // Baseline dispositions are attached at report time; rows are untouched.
        findings: annotateFindingsWithBaseline(db, run.projectId, allFindings),
        capabilities: allCaps,
        legalAssessments: allLegal,
        prompts: effectivePrompts,
        envVarNames: envNames,
        buildCommands: buildCmds,
        dbSchema: extractDbSchema(sourceRootDir, importedFiles),
        runComparison,
      };
      const reps=await generateAllThreeDocuments({...context,signal:controller.signal,evidence:allEvidence});

      controller.signal.throwIfAborted();
      db.exec('BEGIN;');
      try {
        db.prepare('INSERT OR REPLACE INTO report_context VALUES(?,?,?)').run(runId,JSON.stringify(context),JSON.stringify(allEvidence));
        db.prepare('DELETE FROM reports WHERE run_id = ?').run(runId);
        const insRep = db.prepare(
          `INSERT INTO reports (id, run_id, snapshot_id, report_number, filename, title, status, storage_rel_path, file_size_bytes, sha256, summary, section_count, validation_checks_json, visual_verification_note, error_message, generated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const r of reps) {
          insRep.run(
            r.id,
            r.runId,
            r.snapshotId,
            r.reportNumber,
            r.filename,
            r.title,
            r.status,
            r.storageRelPath,
            r.fileSizeBytes,
            r.sha256,
            r.summary,
            r.sectionCount,
            JSON.stringify(r.validationChecks),
            r.visualVerificationNote,
            r.errorMessage,
            r.generatedAt,
          );
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }

      progress(reps.length, reps.length, reps.filter((r) => r.status === 'READY').length);
      return reps;
    });
    metrics.documentGenerationDurationMs = Date.now() - docStart;

    // Stage 11: Validate Output
    await runStage('validate_outputs', 'VALIDATING_OUTPUT', async (progress) => {
      const rows=db.prepare('SELECT report_number,status,sha256,file_size_bytes,storage_rel_path FROM reports WHERE run_id=? ORDER BY report_number').all(runId);
      if(rows.length!==3 || rows.some((row,i)=>row.status!=='READY'||row.report_number!==i+1))
        throw Error('Three validated report records are required.');
      const prefix=path.resolve(STORAGE_PATHS.reportsDir)+path.sep;
      for(const [index,row] of rows.entries()){
        controller.signal.throwIfAborted();
        const file=path.resolve(STORAGE_PATHS.root,String(row.storage_rel_path));
        const size=file.startsWith(prefix)?(await fs.promises.stat(file)).size:-1;
        if(size!==row.file_size_bytes || await computeFileSha256(file)!==row.sha256)
          throw Error('Report '+row.report_number+' failed the final size or SHA-256 check.');
        progress(index+1,3,index+1,['Stored report files checked against recorded sizes and hashes.']);
      }
    });

    // Post-stage index: link files, symbols, imports, routes, rules and findings
    // with provenance. A graph failure never discards a finished analysis, but
    // it is logged and recorded instead of failing silently.
    try {
      const graph = buildEvidenceGraph(db, runId, run.snapshotId);
      Object.assign(metrics, { evidenceGraph: graph });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logEvent({ level: 'warn', projectId: run.projectId, runId, event: 'evidence_graph_failed', detail: msg.slice(0, 300) });
      coverageNotes.push(`Evidence graph unavailable: ${msg.slice(0, 200)}`);
    }

    const totalDurationMs = Date.now() - runStart;
    metrics.analysisDurationMs = totalDurationMs;

    // Parser coverage, unsupported file types and static-only route review are
    // documented limitations, not completeness failures. Completion is gated by
    // the AI-accepted pass and the department evidence gate.
    const finalStatus: AnalysisStatus =
      !departmentCoverageComplete || !aiComplete || partialStages.has('understand_project') || partialStages.has('review_routes') ? 'PARTIAL' : 'COMPLETED';
    if (finalStatus === 'PARTIAL') {
      const reasons: string[] = [];
      if (!aiComplete) reasons.push('cloud AI stages were not accepted in this run (provider rate limit or unavailable)');
      if (!departmentCoverageComplete) reasons.push('department evidence gate is incomplete');
      if (partialStages.has('review_routes')) reasons.push('route review ran on static evidence only');
      if (partialStages.has('understand_project')) reasons.push('project understanding has no accepted model output');
      if (unsupported || detection.capabilityLimitations.length || allCaps.some((c) => c.status === 'UNKNOWN')) {
        reasons.push('see the recorded parser/capability limitations above');
      }
      coverageNotes.push(`Why this run is PARTIAL: ${reasons.join('; ') || 'see the individual notes above'}. Deterministic analysis, prompts and reports are complete; an AI-accepted pass is required for COMPLETED.`);
    }
    controller.signal.throwIfAborted();
    Object.assign(metrics,{aiComplete,meaningfulCount:meaningfulFiles.length,limitations:coverageNotes.length});
    db.prepare(
      `UPDATE analysis_runs SET status = ?, completed_at = ?, duration_ms = ?, coverage_notes_json = ?, metrics_json = ? WHERE id = ?`,
    ).run(
      finalStatus,
      new Date().toISOString(),
      totalDurationMs,
      JSON.stringify(coverageNotes),
      JSON.stringify(metrics),
      runId,
    );

    db.prepare(`UPDATE projects SET updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      run.projectId,
    );
    void sendRunNotification(db, {
      runId,
      projectId: run.projectId,
      projectName: projectRow.name,
      status: finalStatus,
      findings: allFindings.length,
      durationMs: totalDurationMs,
    });
    logEvent({
      level: finalStatus === 'PARTIAL' ? 'warn' : 'info',
      projectId: run.projectId,
      runId,
      event: 'analysis_run_completed',
      durationMs: totalDurationMs,
      detail: `${finalStatus} | ${partialStages.size} partial stages | ${coverageNotes.length} coverage notes | aiComplete=${aiComplete} | departmentEvidenceGate=${departmentCoverageComplete}`,
    });
    clearAiExecution(runId);
  } catch (err) {
    clearAiExecution(runId);
    const msg = (err as Error).message;
    const isCanceled = msg === 'CANCELED' || controller.signal.aborted;
    db.prepare(
      `UPDATE analysis_runs SET status = ?, completed_at = ?, duration_ms = ?, error_message = ? WHERE id = ?`,
    ).run(
      isCanceled ? 'CANCELED' : 'FAILED',
      new Date().toISOString(),
      Date.now() - runStart,
      isCanceled ? 'Canceled by user.' : msg,
      runId,
    );
    if (!isCanceled) {
      void sendRunNotification(db, {
        runId,
        projectId: run.projectId,
        projectName: projectRow.name,
        status: 'FAILED',
        findings: 0,
        durationMs: Date.now() - runStart,
      });
    }
  }
}

export async function importProjectFromZip(
  db: DatabaseSync,
  params: {
    uploadedZipPath: string;
    originalFilename: string;
    archiveSizeBytes: number;
    projectName: string;
    cloudAiAuthorized: boolean;
    ownerId?: string | null;
    selectedModel: string;
    uploadDurationMs: number;
  },
): Promise<{
  projectId: string;
  snapshotId: string;
  run: AnalysisRunRecord;
}> {
  const snapshotId = `snp_${crypto.randomBytes(6).toString('hex')}`;
  try {
    const settings = getSystemSettings(db);
    const extracted = await extractArchiveToImmutableSnapshot(params.uploadedZipPath, snapshotId, {
      ...ARCHIVE_LIMITS,
      maxFileCount: Math.max(50, settings.maxFilesPerArchive || ARCHIVE_LIMITS.maxFileCount),
    });
    const projectId = `prj_${crypto.createHash('sha1').update(`${params.projectName}:${extracted.fingerprintSha256}:${Date.now()}`).digest('hex').slice(0, 10)}`;
    const now = new Date().toISOString();
    const snapshotRelPath = path.relative(STORAGE_PATHS.root, extracted.snapshotDir);

    db.exec('BEGIN;');
    try {
      db.prepare(
        `INSERT INTO projects (id, name, original_filename, archive_size_bytes, fingerprint_sha256, cloud_ai_authorized, owner_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        projectId,
        params.projectName,
        params.originalFilename,
        params.archiveSizeBytes,
        extracted.fingerprintSha256,
        params.cloudAiAuthorized ? 1 : 0,
        params.ownerId ?? null,
        now,
        now,
      );

      db.prepare(
        `INSERT INTO snapshots (id, project_id, fingerprint_sha256, storage_rel_path, total_entries, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(
        snapshotId,
        projectId,
        extracted.fingerprintSha256,
        snapshotRelPath,
        extracted.totalEntries,
        now,
      );

      db.prepare(
        `INSERT INTO authorizations (id, project_id, scope_archive_inspection, scope_static_analysis, scope_cloud_ai, provider_name, authorized_at,snapshot_id)
         VALUES (?, ?, 1, 1, ?, ?, ?, ?)`,
      ).run(
        `auth_${crypto.randomBytes(6).toString('hex')}`,
        projectId,
        params.cloudAiAuthorized ? 1 : 0,
        params.cloudAiAuthorized ? 'gemini' : null,
        now,snapshotId,
      );

      db.prepare(
        `INSERT INTO audit_events (id, project_id, event_type, detail, created_at)
         VALUES (?, ?, 'PROJECT_IMPORTED', ?, ?)`,
      ).run(
        `aud_${crypto.randomBytes(6).toString('hex')}`,
        projectId,
        `Imported ${params.originalFilename} (${extracted.totalEntries} entries, sha256=${extracted.fingerprintSha256.slice(0, 12)})`,
        now,
      );

      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }

    const run = createAnalysisRun(db, {
      projectId,
      snapshotId,
      cloudAiEnabled: params.cloudAiAuthorized,
      selectedModel: params.selectedModel,
      uploadDurationMs: params.uploadDurationMs,
    });

    return { projectId, snapshotId, run };
  } finally {
    safeCleanupTempFile(params.uploadedZipPath);
  }
}

function collectAllRelativePaths(rootDir: string, prefix = ''): string[] {
  const results: string[] = [];
  if (!fs.existsSync(rootDir)) return results;
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectAllRelativePaths(path.join(rootDir, entry.name), rel));
    } else if (entry.isFile()) {
      results.push(rel);
    }
  }
  return results.sort();
}

export function loadParsedFilesFromSnapshot(
  db: DatabaseSync,
  sourceRootDir: string,
  snapshotId: string,
  maxSingleBytes: number,
): ParsedFileAnalysis[] {
  const rows = db
    .prepare('SELECT relative_path, size_bytes, sha256 FROM imported_files WHERE snapshot_id = ?')
    .all(snapshotId) as Array<{ relative_path: string; size_bytes: number; sha256: string }>;
  return rows.map((r) =>
    analyzeSingleFile(
      r.relative_path,
      path.join(sourceRootDir, r.relative_path),
      r.size_bytes,
      r.sha256,
      maxSingleBytes,
    ),
  );
}

export function extractEnvVariableNames(files: ParsedFileAnalysis[]): string[] {
  const names = new Set<string>();
  for (const f of files) {
    if (f.excluded || !f.rawRedactedContent) continue;
    if (/\.env(\.example|\.sample|\.template)?$/i.test(f.relativePath)) {
      for (const line of f.rawRedactedContent.split(/\r?\n/)) {
        const m = /^([A-Z][A-Z0-9_]{1,64})\s*=/.exec(line.trim());
        if (m) names.add(m[1]);
      }
    }
    const regex = /process\.env\.([A-Z][A-Z0-9_]{1,64})/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(f.rawRedactedContent)) !== null) {
      names.add(m[1]);
    }
  }
  return Array.from(names).sort();
}

export function loadSnapshotRecord(db: DatabaseSync, snapshotId: string): SnapshotRecord | null {
  const row = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(snapshotId) as
    | {
        id: string;
        project_id: string;
        fingerprint_sha256: string;
        total_entries: number;
        meaningful_file_count: number;
        excluded_file_count: number;
        total_bytes: number;
        primary_language: string;
        application_type: string;
        project_purpose: string;
        intended_users: string;
        architecture_narrative?: string;
        summary_limitations_json: string;
        created_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    fingerprintSha256: row.fingerprint_sha256,
    totalEntries: row.total_entries,
    meaningfulFileCount: row.meaningful_file_count,
    excludedFileCount: row.excluded_file_count,
    totalBytes: row.total_bytes,
    primaryLanguage: row.primary_language,
    applicationType: row.application_type,
    projectPurpose: row.project_purpose,
    intendedUsers: row.intended_users,
    architectureNarrative: row.architecture_narrative || '',
    summaryLimitations: JSON.parse(row.summary_limitations_json || '[]'),
    createdAt: row.created_at,
  };
}

export function loadImportedFiles(db: DatabaseSync, snapshotId: string, ids?:string[]): ImportedFileRecord[] {
  const rows = db
    .prepare(
      `SELECT f.*, c.category, c.confidence, c.evidence, c.architectural_layer
       FROM imported_files f
       JOIN file_classifications c ON c.file_id = f.id
       WHERE f.snapshot_id = ? ${ids?'AND f.id IN (SELECT value FROM json_each(?))':''}
       ORDER BY f.relative_path ASC`,
    )
    .all(snapshotId,...(ids?[JSON.stringify(ids)]:[])) as Array<{
    id: string;
    snapshot_id: string;
    relative_path: string;
    extension: string;
    language: string;
    size_bytes: number;
    line_count: number;
    sha256: string;
    category: ImportedFileRecord['category'];
    confidence: ImportedFileRecord['classificationConfidence'];
    evidence: string;
    architectural_layer: string;
    excluded: number;
    exclusion_reason: string | null;
    has_secrets_redacted: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    snapshotId: r.snapshot_id,
    relativePath: r.relative_path,
    extension: r.extension,
    language: r.language,
    sizeBytes: r.size_bytes,
    lineCount: r.line_count,
    sha256: r.sha256,
    category: r.category,
    classificationConfidence: r.confidence,
    classificationEvidence: r.evidence,
    architecturalLayer: r.architectural_layer,
    excluded: r.excluded === 1,
    exclusionReason: r.exclusion_reason,
    hasSecretsRedacted: r.has_secrets_redacted === 1,
  }));
}

export function loadFileIntelList(db: DatabaseSync, snapshotId: string, ids?:string[]): FileIntelligenceRecord[] {
  const rows = db
    .prepare(
      `SELECT f.id as file_id, f.snapshot_id, f.relative_path, f.language, f.size_bytes, f.line_count,
              c.category, c.architectural_layer, d.*
       FROM file_descriptions d
       JOIN imported_files f ON f.id = d.file_id
       JOIN file_classifications c ON c.file_id = f.id
       WHERE d.snapshot_id = ? ${ids?'AND f.id IN (SELECT value FROM json_each(?))':''}`,
    )
    .all(snapshotId,...(ids?[JSON.stringify(ids)]:[])) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    fileId: String(r.file_id),
    snapshotId: String(r.snapshot_id),
    relativePath: String(r.relative_path),
    language: String(r.language),
    sizeBytes: Number(r.size_bytes),
    lineCount: Number(r.line_count),
    category: r.category as FileIntelligenceRecord['category'],
    architecturalLayer: String(r.architectural_layer),
    primaryResponsibility: String(r.primary_responsibility),
    imports: JSON.parse(String(r.imports_json || '[]')),
    exports: JSON.parse(String(r.exports_json || '[]')),
    functions: JSON.parse(String(r.functions_json || '[]')),
    classes: JSON.parse(String(r.classes_json || '[]')),
    components: JSON.parse(String(r.components_json || '[]')),
    dependencies: JSON.parse(String(r.dependencies_json || '[]')),
    incomingReferences: JSON.parse(String(r.incoming_references_json || '[]')),
    relatedRoutes: JSON.parse(String(r.related_routes_json || '[]')),
    relatedDatabaseOps: JSON.parse(String(r.related_db_ops_json || '[]')),
    relatedTests: JSON.parse(String(r.related_tests_json || '[]')),
    associatedFindingIds: JSON.parse(String(r.associated_finding_ids_json || '[]')),
    evidenceIds: JSON.parse(String(r.evidence_ids_json || '[]')),
    aiEnriched: Number(r.ai_enriched) === 1,
  }));
}

export function loadFindingsForRun(db: DatabaseSync, runId: string) {
  const rows = db
    .prepare('SELECT * FROM findings WHERE run_id = ? ORDER BY implementation_sequence ASC')
    .all(runId) as Array<Record<string, unknown>>;
  const mapped = rows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    snapshotId: String(r.snapshot_id),
    title: String(r.title),
    category: String(r.category),
    severity: r.severity as 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational',
    confidence: r.confidence as 'Confirmed' | 'Probable' | 'Suspected' | 'Inconclusive',
    confidenceScore: Number(r.confidence_score ?? 0),
    confidenceFactors: JSON.parse(String(r.confidence_factors_json || '[]')),
    groupKey: String(r.group_key ?? ''),
    fingerprint: String(r.fingerprint ?? ''),
    detectionMethod: String(r.detection_method),
    affectedFiles: JSON.parse(String(r.affected_files_json || '[]')),
    sourceRanges: JSON.parse(String(r.source_ranges_json || '[]')),
    evidenceIds: JSON.parse(String(r.evidence_ids_json || '[]')),
    currentImplementation: String(r.current_implementation),
    expectedBehavior: String(r.expected_behavior),
    rootCause: String(r.root_cause),
    technicalImpact: String(r.technical_impact),
    userImpact: String(r.user_impact),
    dependencies: JSON.parse(String(r.dependencies_json || '[]')),
    recommendedCorrection: String(r.recommended_correction),
    implementationSequence: Number(r.implementation_sequence),
    regressionRisks: String(r.regression_risks),
    acceptanceCriteria: JSON.parse(String(r.acceptance_criteria_json || '[]')),
    verificationInstructions: String(r.verification_instructions),
    isStaticEvidence: Number(r.is_static_evidence) === 1,
  }));
  const run = db.prepare('SELECT project_id FROM analysis_runs WHERE id=?').get(runId) as { project_id: string } | undefined;
  return annotateFindingsWithBaseline(db, run?.project_id ?? '', mapped);
}

export function loadEvidenceForSnapshot(db: DatabaseSync, snapshotId: string) {
  const rows = db
    .prepare('SELECT * FROM evidence WHERE snapshot_id = ?')
    .all(snapshotId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    snapshotId: String(r.snapshot_id),
    filePath: String(r.file_path),
    startLine: Number(r.start_line),
    endLine: Number(r.end_line),
    excerpt: String(r.excerpt),
    evidenceType: r.evidence_type as 'static_ast' | 'config_manifest' | 'pattern_match' | 'dependency_graph' | 'ai_synthesis',
    hash: String(r.hash),
  }));
}

export function loadCapabilitiesForRun(db: DatabaseSync, runId: string) {
  const rows = db
    .prepare('SELECT payload_json FROM engineering_capabilities WHERE run_id = ?')
    .all(runId) as Array<{ payload_json: string }>;
  return rows.map((r) => JSON.parse(r.payload_json));
}

export function loadLegalForRun(db: DatabaseSync, runId: string) {
  const rows = db
    .prepare('SELECT payload_json FROM legal_assessments WHERE run_id = ?')
    .all(runId) as Array<{ payload_json: string }>;
  return rows.map((r) => JSON.parse(r.payload_json));
}

export function loadPromptsForRun(db: DatabaseSync, runId: string) {
  const rows = db
    .prepare('SELECT * FROM generated_prompts WHERE run_id = ?')
    .all(runId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    snapshotId: String(r.snapshot_id),
    promptType: r.prompt_type as 'REMEDIATION_DYNAMIC' | 'UNIVERSAL_RESTRUCTURING' | 'UPGRADE_DYNAMIC',
    templateVersion: String(r.template_version),
    title: String(r.title),
    content: String(r.content),
    charCount: Number(r.char_count),
    validationPassed: Number(r.validation_passed) === 1,
    validationNotes: JSON.parse(String(r.validation_notes_json || '[]')),
    createdAt: String(r.created_at),
  }));
}

export function loadReportsForRun(db: DatabaseSync, runId: string) {
  const rows = db
    .prepare('SELECT * FROM reports WHERE run_id = ? ORDER BY report_number ASC')
    .all(runId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    snapshotId: String(r.snapshot_id),
    reportNumber: Number(r.report_number) as 1 | 2 | 3,
    filename: String(r.filename),
    title: String(r.title),
    status: r.status as 'READY' | 'FAILED' | 'GENERATING' | 'UNAVAILABLE',
    fileSizeBytes: Number(r.file_size_bytes),
    sha256: String(r.sha256),
    summary: String(r.summary),
    sectionCount: Number(r.section_count),
    validationChecks: JSON.parse(String(r.validation_checks_json || '[]')),
    visualVerificationNote: String(r.visual_verification_note),
    errorMessage: r.error_message ? String(r.error_message) : null,
    generatedAt: r.generated_at ? String(r.generated_at) : null,
  }));
}
