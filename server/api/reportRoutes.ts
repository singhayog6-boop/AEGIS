import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync } from 'node:sqlite';
import type { Archiver } from 'archiver';
import type { Request, Response, Router } from 'express';
import type { DependencyEdgeRecord } from '../../shared/contracts.ts';
import { STORAGE_PATHS } from '../config.ts';
import { getSystemSettings } from '../db/database.ts';
import {
  extractEnvVariableNames,
  getAnalysisRunById,
  loadCapabilitiesForRun,
  loadEvidenceForSnapshot,
  loadFileIntelList,
  loadFindingsForRun,
  loadImportedFiles,
  loadLegalForRun,
  loadParsedFilesFromSnapshot,
  loadPromptsForRun,
  loadReportsForRun,
  loadSnapshotRecord,
} from '../jobs/jobOrchestrator.ts';
import { detectProjectTechnologies } from '../analysis/frameworkDetector.ts';
import { extractDbSchema, generateAllThreeDocuments } from '../documents/docxEngine.ts';
import { buildFindingsCsv, buildFindingsJson, buildSarifLog } from '../documents/exportFormats.ts';
import { annotateFindingsWithBaseline } from '../analysis/baselines.ts';
import { computeFileSha256 } from '../security/archiveSecurity.ts';

const require = createRequire(import.meta.url);
const { ZipArchive } = require('archiver') as unknown as {
  ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
};

// Regeneration runs are serialized per run id.
const rebuildingReports = new Set<string>();

// Report listing, download, archive, machine-readable exports and regeneration.
// Registered on the main router so the auth guard and :runId/:reportId
// ownership checks in routes.ts still apply.
export function registerReportRoutes(router: Router, db: DatabaseSync): void {
  router.get('/analyses/:runId/reports', async (req, res) => {
    const records=loadReportsForRun(db,req.params.runId);
    const artifacts=db.prepare('SELECT id,storage_rel_path FROM reports WHERE run_id=?').all(req.params.runId);
    const files=new Map(artifacts.map(row=>[String(row.id),String(row.storage_rel_path)]));
    const reports=await Promise.all(records.map(async report=>{
      if(report.status!=='READY')return report;
      const file=files.get(report.id);
      try{
        const abs=path.resolve(STORAGE_PATHS.root,file||'');
        const info=await fs.promises.stat(abs);
        if(abs.startsWith(path.resolve(STORAGE_PATHS.reportsDir)+path.sep)&&info.isFile()&&
          info.size===report.fileSizeBytes&&await computeFileSha256(abs)===report.sha256)return report;
      }catch{/* Missing or unreadable artifacts remain unavailable until regeneration. */}
      return {...report,status:'UNAVAILABLE',errorMessage:'Stored report failed integrity validation. Regenerate the reports.'};
    }));
    res.json({reports});
  });

  function intact(file:string,hash:string){
    const abs=path.resolve(STORAGE_PATHS.root,file);
    return abs.startsWith(path.resolve(STORAGE_PATHS.reportsDir)+path.sep) && fs.existsSync(abs) &&
      crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex')===hash;
  }

  // Download Single DOCX Report
  router.get('/reports/:reportId/download', (req, res) => {
    const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.reportId) as
      | {
          id: string;
          filename: string;
          sha256:string;
          status: string;
          storage_rel_path: string;
        }
      | undefined;

    if (!row || row.status !== 'READY') {
      res.status(404).json({ error: 'Report artifact is not available for download.' });
      return;
    }

    const absPath = path.resolve(STORAGE_PATHS.root, row.storage_rel_path);
    if (!intact(row.storage_rel_path,row.sha256)) {
      res.status(404).json({ error: 'Report file missing from protected storage.' });
      return;
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${row.filename}"`);
    fs.createReadStream(absPath).pipe(res);
  });

  // Download All Reports ZIP Archive (strictly DOCX reports only, no modified source!)
  router.get('/analyses/:runId/reports/archive', (req, res) => {
    const runId = req.params.runId;
    const reports = db
      .prepare(`SELECT filename, storage_rel_path, sha256, status FROM reports WHERE run_id = ? ORDER BY report_number ASC`)
      .all(runId) as Array<{ filename: string; storage_rel_path: string; sha256:string; status: string }>;

    const ready = reports.filter((r) => r.status === 'READY');
    if (ready.length!==3 || ready.some(r=>!intact(r.storage_rel_path,r.sha256))) {
      res.status(404).json({ error: 'Three intact reports required. Regenerate reports.' });
      return;
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="AEGIS_Reports_${runId}.zip"`);

    const archive = new ZipArchive({ zlib: { level: 6 } });
    archive.on('error', (err: Error) => {
      if (!res.headersSent) res.status(500).json({ error: err.message });
    });
    archive.pipe(res);

    for (const r of ready) {
      const absPath = path.resolve(STORAGE_PATHS.root, r.storage_rel_path);
      if (absPath.startsWith(path.resolve(STORAGE_PATHS.reportsDir)) && fs.existsSync(absPath)) {
        archive.file(absPath, { name: r.filename });
      }
    }
    void archive.finalize();
  });

  // Machine-readable exports of the same findings (SARIF 2.1.0, JSON, CSV).
  const exportFindingsForRun = (req: Request, res: Response) => {
    const run = getAnalysisRunById(db, req.params.runId);
    if (!run) { res.status(404).json({ error: 'Analysis run not found.' }); return null; }
    const project = db.prepare('SELECT name FROM projects WHERE id=?').get(run.projectId) as { name: string } | undefined;
    return { findings: loadFindingsForRun(db, run.id), runId: run.id, projectName: project?.name ?? 'project' };
  };
  router.get('/analyses/:runId/export/sarif', (req, res) => {
    const input = exportFindingsForRun(req, res);
    if (!input) return;
    // attachment() derives the type from the extension, so set the SARIF type last.
    res.attachment(`${input.runId}.sarif`).type('application/sarif+json').send(JSON.stringify(buildSarifLog(input), null, 2));
  });
  router.get('/analyses/:runId/export/json', (req, res) => {
    const input = exportFindingsForRun(req, res);
    if (!input) return;
    res.type('application/json').attachment(`${input.runId}-findings.json`).send(buildFindingsJson(input));
  });
  router.get('/analyses/:runId/export/csv', (req, res) => {
    const input = exportFindingsForRun(req, res);
    if (!input) return;
    res.type('text/csv').attachment(`${input.runId}-findings.csv`).send(buildFindingsCsv(input.findings));
  });

  // Regenerate Reports for a Run
  router.post('/analyses/:runId/reports/regenerate', async (req, res) => {
    const runId = req.params.runId;
    const run = getAnalysisRunById(db, runId);
    if (!run) {
      res.status(404).json({ error: 'Analysis run not found.' });
      return;
    }

    if(!['PARTIAL','COMPLETED'].includes(run.status)){res.status(409).json({error:'Analysis must finish first'});return}
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(run.projectId) as {
      name: string;
      original_filename: string;
    };
    const snapRow = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(run.snapshotId) as {
      storage_rel_path: string;
      tech_detections_json: string;
    };
    const snapshot = loadSnapshotRecord(db, run.snapshotId);
    if (!snapshot) {
      res.status(404).json({ error: 'Snapshot not found.' });
      return;
    }

    const saved=db.prepare('SELECT * FROM report_context WHERE run_id=?').get(runId);
    const reportInput=()=>{
      if(saved){
        const savedRoot = path.join(STORAGE_PATHS.root, snapRow.storage_rel_path, 'source');
        const savedFiles = loadImportedFiles(db, run.snapshotId);
        return {
          ...JSON.parse(String(saved.context_json)),
          evidence: JSON.parse(String(saved.evidence_json)),
          dbSchema: extractDbSchema(savedRoot, savedFiles),
        };
      }
    const sourceRootDir = path.join(STORAGE_PATHS.root, snapRow.storage_rel_path, 'source');
    const files = loadImportedFiles(db, run.snapshotId);
    const fileIntel = loadFileIntelList(db, run.snapshotId);
    const edges = (
      db.prepare('SELECT * FROM dependency_edges WHERE snapshot_id = ?').all(run.snapshotId) as Array<Record<string, unknown>>
    ).map((e) => ({
      id: String(e.id),
      snapshotId: String(e.snapshot_id),
      sourceFileId: e.source_file_id ? String(e.source_file_id) : null,
      sourcePath: String(e.source_path),
      targetFileId: e.target_file_id ? String(e.target_file_id) : null,
      targetPath: String(e.target_path),
      edgeType: e.edge_type as DependencyEdgeRecord['edgeType'],
      certainty: e.certainty as DependencyEdgeRecord['certainty'],
      evidenceRef: String(e.evidence_ref),
      label: String(e.label),
    }));

    const detection = detectProjectTechnologies(
      sourceRootDir,
      files.map((f) => f.relativePath),
    );
    const settings = getSystemSettings(db);
    const parsedFiles = loadParsedFilesFromSnapshot(
      db,
      sourceRootDir,
      run.snapshotId,
      settings.maxFileSizeKb * 1024,
    );
    const envVarNames = extractEnvVariableNames(parsedFiles);

    return {
      runId,
      projectName: project.name,
      originalFilename: project.original_filename,
      snapshot,
      technologies: detection.technologies,
      architectureNarrative: snapshot.architectureNarrative || snapshot.projectPurpose,
      files,
      fileIntel,
      edges,
      evidence: loadEvidenceForSnapshot(db, run.snapshotId),
      findings: loadFindingsForRun(db, runId),
      capabilities: loadCapabilitiesForRun(db, runId),
      legalAssessments: loadLegalForRun(db, runId),
      prompts: loadPromptsForRun(db, runId),
      envVarNames,
      buildCommands: detection.manifests.flatMap((m) =>
        Object.entries(m.scripts).map(([script, command]) => ({ script, command })),
      ),
      dbSchema: extractDbSchema(sourceRootDir, files),
    };
    };
    if(rebuildingReports.has(runId)){
      res.status(409).json({error:'Reports are already being regenerated.'});
      return;
    }
    rebuildingReports.add(runId);
    try {
    const input = reportInput();
    // Re-attach the current baseline so a regenerated report reflects the
    // latest dispositions instead of the ones saved with the run.
    input.findings = annotateFindingsWithBaseline(db, run.projectId, input.findings);
    const reps=await generateAllThreeDocuments(input);
    if(reps.length!==3 || reps.some(report=>report.status!=='READY')){
      res.status(422).json({error:'Regenerated reports failed validation. Previously published reports were retained.'});
      return;
    }
    if(!getAnalysisRunById(db,runId)){
      res.status(404).json({error:'Analysis was deleted during report generation.'});
      return;
    }


    db.exec('BEGIN;');
    try {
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

    res.json({ reports: loadReportsForRun(db, runId) });
    } catch {
      if(!res.headersSent)res.status(500).json({error:'Report regeneration could not be completed.'});
    } finally {
      rebuildingReports.delete(runId);
    }
  });

  // Ask AI Conversations
}
