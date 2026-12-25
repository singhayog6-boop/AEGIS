import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Archiver } from 'archiver';
import { getDb, getSystemSettings } from '../db/database.ts';
import { getAnalysisRunById, importProjectFromZip, loadFindingsForRun } from '../jobs/jobOrchestrator.ts';
import { buildFindingsJson, buildSarifLog } from '../documents/exportFormats.ts';

const require = createRequire(import.meta.url);
const { ZipArchive } = require('archiver') as unknown as {
  ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
};

const TERMINAL = new Set(['COMPLETED', 'PARTIAL', 'FAILED', 'BLOCKED', 'CANCELED']);

export interface HeadlessResult {
  projectId: string;
  runId: string;
  status: string;
  findings: number;
  outPath: string;
}

export async function zipDirectory(sourceDir: string, zipPath: string): Promise<void> {
  const output = fs.createWriteStream(zipPath);
  const archive = new ZipArchive({ zlib: { level: 6 } });
  const finished = new Promise<void>((resolve, reject) => {
    output.on('close', () => resolve());
    archive.on('error', (err: Error) => reject(err));
  });
  archive.pipe(output);
  // Version control data is never part of the analyzed project.
  archive.glob('**/*', { cwd: sourceDir, dot: true, ignore: ['.git/**'] });
  await archive.finalize();
  await finished;
}

// Runs the real pipeline once, without the HTTP server, and writes the SARIF
// or JSON export. Cloud AI stays off: a CI run must be deterministic and
// offline unless a workflow explicitly configures a provider.
export async function runHeadlessAnalysis(options: {
  sourceDir: string;
  outPath: string;
  format: 'sarif' | 'json';
  projectName?: string;
  waitMs?: number;
}): Promise<HeadlessResult> {
  const absolute = path.resolve(options.sourceDir);
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isDirectory()) {
    throw new Error(`Not a directory: ${absolute}`);
  }
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-headless-'));
  try {
    const zipPath = path.join(workDir, 'source.zip');
    await zipDirectory(absolute, zipPath);
    const db = getDb();
    const imported = await importProjectFromZip(db, {
      uploadedZipPath: zipPath,
      originalFilename: `${path.basename(absolute)}.zip`,
      archiveSizeBytes: fs.statSync(zipPath).size,
      projectName: options.projectName ?? path.basename(absolute),
      cloudAiAuthorized: false,
      selectedModel: getSystemSettings(db).selectedModel,
      uploadDurationMs: 0,
    });

    const deadline = Date.now() + (options.waitMs ?? 10 * 60 * 1000);
    let run = getAnalysisRunById(db, imported.run.id);
    while (run && !TERMINAL.has(run.status) && Date.now() < deadline) {
      await new Promise<void>((resolve) => setTimeout(resolve, 250));
      run = getAnalysisRunById(db, imported.run.id);
    }
    if (!run) throw new Error('Analysis run disappeared.');
    if (!['COMPLETED', 'PARTIAL'].includes(run.status)) {
      throw new Error(`Analysis ended with status ${run.status}: ${run.errorMessage ?? 'no message'}`);
    }

    const findings = loadFindingsForRun(db, run.id);
    const project = db.prepare('SELECT name FROM projects WHERE id=?').get(imported.projectId) as { name: string } | undefined;
    const projectName = project?.name ?? options.projectName ?? 'project';
    const content = options.format === 'sarif'
      ? JSON.stringify(buildSarifLog({ findings, runId: run.id, projectName }), null, 2)
      : buildFindingsJson({ findings, runId: run.id, projectName });
    const outPath = path.resolve(options.outPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, content, 'utf8');
    return { projectId: imported.projectId, runId: run.id, status: run.status, findings: findings.length, outPath };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
