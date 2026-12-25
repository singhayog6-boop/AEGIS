import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import yauzl from 'yauzl';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import {
  ArchiveSecurityError,
  extractArchiveToImmutableSnapshot,
  inspectArchiveEntries,
} from '../server/security/archiveSecurity.ts';
import { redactSecrets } from '../server/security/secretRedactor.ts';
import { detectProjectTechnologies } from '../server/analysis/frameworkDetector.ts';
import {
  analyzeSingleFile,
  type ParsedFileAnalysis,
} from '../server/analysis/fileIntelligence.ts';
import { buildArchitectureGraph } from '../server/analysis/architectureMapper.ts';
import { investigateExistingIssues } from '../server/analysis/issueInvestigator.ts';
import { assessEngineeringCapabilities } from '../server/analysis/capabilityAssessor.ts';
import { assessLegalAndPrivacyReadiness } from '../server/analysis/legalAssessor.ts';
import { buildAllPrompts } from '../server/prompts/promptEngine.ts';
import { generateAllThreeDocuments } from '../server/documents/docxEngine.ts';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { cancelAnalysisRun, retryAnalysisRun } from '../server/jobs/jobOrchestrator.ts';
import { sanitizeProviderError } from '../server/ai/geminiService.ts';
import { AEGIS_DATA_ROOT, ARCHIVE_LIMITS } from '../server/config.ts';
import {
  createBrokenFullStackZip,
  createHealthyStaticZip,
  createMalformedZip,
  createPathTraversalZip,
} from './fixtures/syntheticProjects.ts';
import type { FileIntelligenceRecord, ImportedFileRecord } from '../shared/contracts.ts';

let tmpRoot = '';
const createdSnapshots: string[] = [];
const createdReports: string[] = [];

beforeAll(() => {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-test-'));
});

afterAll(() => {
  if (tmpRoot && fs.existsSync(tmpRoot)) {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
  for (const dir of [...createdSnapshots, ...createdReports]) {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function buildParsedFiles(
  extractedFiles: Array<{
    relativePath: string;
    absolutePath: string;
    sizeBytes: number;
    sha256: string;
  }>,
): ParsedFileAnalysis[] {
  return extractedFiles.map((ef) =>
    analyzeSingleFile(ef.relativePath, ef.absolutePath, ef.sizeBytes, ef.sha256),
  );
}

function toImportedRecords(snapshotId: string, parsed: ParsedFileAnalysis[]): {
  imported: ImportedFileRecord[];
  fileIntel: FileIntelligenceRecord[];
  fileIdByPath: Map<string, string>;
} {
  const fileIdByPath = new Map<string, string>();
  const imported: ImportedFileRecord[] = parsed.map((p, idx) => {
    const id = `fil_${snapshotId}_${idx}`;
    fileIdByPath.set(p.relativePath, id);
    return {
      id,
      snapshotId,
      relativePath: p.relativePath,
      extension: p.extension,
      language: p.language,
      sizeBytes: p.sizeBytes,
      lineCount: p.lineCount,
      sha256: p.sha256,
      category: p.category,
      classificationConfidence: p.classificationConfidence,
      classificationEvidence: p.classificationEvidence,
      architecturalLayer: p.architecturalLayer,
      excluded: p.excluded,
      exclusionReason: p.exclusionReason,
      hasSecretsRedacted: p.hasSecretsRedacted,
    };
  });

  const fileIntel: FileIntelligenceRecord[] = parsed
    .filter((p) => !p.excluded)
    .map((p) => ({
      fileId: fileIdByPath.get(p.relativePath)!,
      snapshotId,
      relativePath: p.relativePath,
      language: p.language,
      sizeBytes: p.sizeBytes,
      lineCount: p.lineCount,
      category: p.category,
      architecturalLayer: p.architecturalLayer,
      primaryResponsibility: p.primaryResponsibility,
      imports: p.imports,
      exports: p.exports,
      functions: p.functions,
      classes: p.classes,
      components: p.components,
      dependencies: [],
      incomingReferences: [],
      relatedRoutes: p.routes.map((r) => `${r.method} ${r.path}`),
      relatedDatabaseOps: p.databaseOps.map((d) => d.operation),
      relatedTests: [],
      associatedFindingIds: [],
      evidenceIds: [],
      aiEnriched: false,
    }));

  return { imported, fileIntel, fileIdByPath };
}

describe('AEGIS Archive Security', () => {
  it('rejects non-ZIP spoofed files by magic signature', async () => {
    const badFile = createMalformedZip(tmpRoot);
    await expect(inspectArchiveEntries(badFile)).rejects.toThrow(ArchiveSecurityError);
  });

  it('rejects path traversal entries such as ../../etc/passwd', async () => {
    const traversalZip = createPathTraversalZip(tmpRoot);
    await expect(inspectArchiveEntries(traversalZip)).rejects.toThrow(
      /(?:traversal|invalid relative path)/i,
    );
  });

  it('safely extracts valid ZIP into an immutable snapshot and computes SHA-256', async () => {
    const healthyZip = await createHealthyStaticZip(tmpRoot);
    const extracted = await extractArchiveToImmutableSnapshot(healthyZip, 'snp_test_static');
    createdSnapshots.push(extracted.snapshotDir);
    expect(extracted.fingerprintSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(extracted.extractedFiles.some((f) => f.relativePath === 'index.html')).toBe(true);
  });
});

describe('AEGIS Analysis, Applicability, Prompts & OOXML DOCX Pipeline', () => {
  it('excludes non-applicable server capabilities on a static HTML/CSS/JS site', async () => {
    const staticZip = await createHealthyStaticZip(tmpRoot);
    const extracted = await extractArchiveToImmutableSnapshot(staticZip, 'snp_static_app');
    createdSnapshots.push(extracted.snapshotDir);

    const relPaths = extracted.extractedFiles.map((f) => f.relativePath);
    const detection = detectProjectTechnologies(extracted.sourceRootDir, relPaths);

    expect(detection.applicationType).toContain('Static');

    const parsed = buildParsedFiles(extracted.extractedFiles);
    const caps = assessEngineeringCapabilities('run_static', 'snp_static_app', detection, parsed);

    const rateLimitCap = caps.find((c) => c.capabilityId === 'CAP-SEC-RATE-LIMIT');
    expect(rateLimitCap?.applicable).toBe(false);
    expect(rateLimitCap?.status).toBe('NOT_APPLICABLE');
  });

  it('detects verified defects, enforces G04 evidence bounds, restores the canonical restructuring prompt, and produces valid 3 DOCX files', async () => {
    const brokenZip = await createBrokenFullStackZip(tmpRoot);
    const extracted = await extractArchiveToImmutableSnapshot(brokenZip, 'snp_broken_fs');
    createdSnapshots.push(extracted.snapshotDir);

    const relPaths = extracted.extractedFiles.map((f) => f.relativePath);
    const detection = detectProjectTechnologies(extracted.sourceRootDir, relPaths);

    const techNames = detection.technologies.map((t) => t.name);
    expect(techNames).toContain('React');
    expect(techNames).toContain('Express');

    const parsed = buildParsedFiles(extracted.extractedFiles);
    const { imported, fileIntel, fileIdByPath } = toImportedRecords('snp_broken_fs', parsed);
    const fileSet = new Set(parsed.filter((f) => !f.excluded).map((f) => f.relativePath));
    const arch = buildArchitectureGraph('snp_broken_fs', parsed, fileIdByPath);

    const investigated = investigateExistingIssues(
      'run_broken',
      'snp_broken_fs',
      parsed,
      arch,
      detection,
    );

    const titles = investigated.findings.map((f) => f.title).join(' | ');
    expect(titles).toMatch(/Syntax/i);
    expect(titles).toMatch(/Unresolved module import/i);
    expect(titles).toMatch(/Secret|Token|Credential/i);

    // G04: Every finding source range must point to a real indexed file and >= 1 line
    for (const finding of investigated.findings) {
      expect(finding.affectedFiles.length).toBeGreaterThan(0);
      for (const range of finding.sourceRanges) {
        expect(fileSet.has(range.filePath)).toBe(true);
        expect(range.startLine).toBeGreaterThanOrEqual(1);
        expect(range.endLine).toBeGreaterThanOrEqual(range.startLine);
      }
    }

    // Secret redaction check
    const secretRaw = fs.readFileSync(path.join(extracted.sourceRootDir, 'server/secrets.ts'), 'utf8');
    const redacted = redactSecrets(secretRaw, 'server/secrets.ts');
    expect(redacted.hasSecrets).toBe(true);
    const fixtureToken = ['ghp_', '1234567890abcdefghijklmnopqrstuvwx99'].join('');
    expect(redacted.redactedText).not.toContain(fixtureToken);

    // Conservative dead-code classification
    const orphanFinding = investigated.findings.find((f) =>
      f.affectedFiles.includes('src/orphanHelper.ts'),
    );
    if (orphanFinding) {
      expect(orphanFinding.confidence).toBe('Suspected');
    }

    const caps = assessEngineeringCapabilities('run_broken', 'snp_broken_fs', detection, parsed);
    const legal = assessLegalAndPrivacyReadiness('run_broken', 'snp_broken_fs', detection, parsed);

    const snapshotRecord = {
      id: 'snp_broken_fs',
      projectId: 'prj_broken',
      fingerprintSha256: extracted.fingerprintSha256,
      totalEntries: extracted.totalEntries,
      meaningfulFileCount: parsed.filter((f) => !f.excluded).length,
      excludedFileCount: parsed.filter((f) => f.excluded).length,
      totalBytes: extracted.totalExtractedBytes,
      primaryLanguage: detection.primaryLanguage,
      applicationType: detection.applicationType,
      projectPurpose: 'Synthetic test project',
      intendedUsers: 'Test engineers',
      summaryLimitations: [],
      createdAt: new Date().toISOString(),
    };

    const prompts = buildAllPrompts({
      runId: 'run_broken',
      projectName: 'Acme Broken Test App',
      snapshot: snapshotRecord,
      detection,
      architectureNarrative: 'React frontend + Express backend synthetic fixture.',
      files: parsed,
      findings: investigated.findings,
      capabilities: caps,
      legalAssessments: legal,
    });

    expect(prompts.map(p=>p.promptType)).toEqual(['REMEDIATION_DYNAMIC','UPGRADE_DYNAMIC']);

    const reports = await generateAllThreeDocuments({
      runId: 'run_broken',
      projectName: 'Acme Broken Test App',
      originalFilename: 'broken-fullstack.zip',
      snapshot: snapshotRecord,
      technologies: detection.technologies,
      architectureNarrative: 'React frontend + Express backend synthetic fixture.',
      files: imported,
      fileIntel,
      edges: arch.edges,
      evidence: investigated.evidence,
      findings: investigated.findings,
      capabilities: caps,
      legalAssessments: legal,
      prompts,
      envVarNames: [],
      buildCommands: [{ script: 'build', command: 'vite build' }],
    });
    createdReports.push(path.resolve(AEGIS_DATA_ROOT, 'reports', 'run_broken'));

    expect(reports).toHaveLength(3);
    for (const rep of reports) {
      expect(rep.status).toBe('READY');
      expect(rep.fileSizeBytes).toBeGreaterThan(2000);
      expect(rep.validationChecks.every((c) => c.passed)).toBe(true);
    }

    // Verify the audit preserves the canonical prompt and leads with findings.
    const doc1Path = path.resolve(
      AEGIS_DATA_ROOT,
      reports[0].storageRelPath,
    );
    const docXml = await readEntryTextFromDocx(doc1Path, 'word/document.xml');
    expect(docXml).toContain('BEGIN UNIVERSAL PROJECT RESTRUCTURING PROMPT');
    expect(docXml).toContain('END UNIVERSAL PROJECT RESTRUCTURING PROMPT');
    expect(docXml.indexOf('2. Prioritized Issue Inventory')).toBeGreaterThan(0);
    expect(docXml.indexOf('2. Prioritized Issue Inventory')).toBeLessThan(docXml.indexOf('4. Executive Summary'));
  });
});

describe('AEGIS SQLite Persistence', () => {
  it('persists migrations and project records across reopen', () => {
    const dbPath = path.join(tmpRoot, 'persist-test.db');
    const db1 = new DatabaseSync(dbPath);
    for (const m of MIGRATIONS) {
      db1.exec(m.sql);
    }
    db1.prepare(
      `INSERT INTO projects (id, name, original_filename, archive_size_bytes, fingerprint_sha256, cloud_ai_authorized, created_at, updated_at)
       VALUES ('prj_persist', 'Persist App', 'app.zip', 1024, 'abcd', 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
    ).run();
    db1.close();

    const db2 = new DatabaseSync(dbPath);
    const row = db2
      .prepare('SELECT name FROM projects WHERE id = ?')
      .get('prj_persist') as { name: string } | undefined;
    db2.close();
    expect(row?.name).toBe('Persist App');
  });
});

describe('AEGIS Audit Regression Tests', () => {
  it('extracts multi-line imports, re-exports, routes, fetch calls, and empty blocks cleanly', () => {
    const sampleDir = path.join(tmpRoot, 'multiline-sample');
    fs.mkdirSync(path.join(sampleDir, 'src'), { recursive: true });

    const code = [
      'import {',
      '  fooHelper,',
      '  barHelper,',
      "} from './helpers';",
      "export { barHelper } from './helpers';",
      'export async function loadData() {',
      '  const resp = await fetch(',
      "    '/api/items',",
      '  );',
      '  return resp.json();',
      '}',
      'export function emptyMultiLine() {',
      '}',
      'app.post(',
      "  '/api/submit',",
      '  handler,',
      ');',
    ].join('\n');

    const abs = path.join(sampleDir, 'src/index.ts');
    fs.writeFileSync(abs, code, 'utf8');
    const parsed = analyzeSingleFile('src/index.ts', abs, Buffer.byteLength(code), 'hash1');

    expect(parsed.imports).toEqual(expect.arrayContaining(['./helpers']));
    expect(parsed.apiCalls.map((a) => a.target)).toContain('/api/items');
    expect(parsed.routes.map((r) => `${r.method} ${r.path}`)).toContain('POST /api/submit');
    expect(parsed.stubFunctions.map((s) => s.name)).toContain('emptyMultiLine');
    expect(parsed.syntaxErrors).toHaveLength(0);
  });

  it('parses UTF-8 BOM package.json and JSON files without error', () => {
    const bomDir = path.join(tmpRoot, 'bom-sample');
    fs.mkdirSync(bomDir, { recursive: true });
    const pkgPath = path.join(bomDir, 'package.json');
    const bomPkg = '\uFEFF' + JSON.stringify({ name: 'bom-app', dependencies: { react: '^19.0.0' } });
    fs.writeFileSync(pkgPath, bomPkg, 'utf8');

    const detection = detectProjectTechnologies(bomDir, ['package.json']);
    expect(detection.technologies.map((t) => t.name)).toContain('React');

    const parsedJson = analyzeSingleFile('package.json', pkgPath, Buffer.byteLength(bomPkg), 'hash2');
    expect(parsedJson.syntaxErrors).toHaveLength(0);
  });

  it('enforces custom maxFileCount limits during archive inspection', async () => {
    const healthyZip = await createHealthyStaticZip(tmpRoot);
    const customLimits: typeof ARCHIVE_LIMITS = {
      ...ARCHIVE_LIMITS,
      maxFileCount: 1,
    };
    await expect(inspectArchiveEntries(healthyZip, customLimits)).rejects.toThrow(
      /maximum allowed file count/i,
    );
  });

  it('preserves terminal COMPLETED run status on duplicate cancel or retry calls', () => {
    const dbPath = path.join(tmpRoot, 'idempotency-test.db');
    const db = new DatabaseSync(dbPath);
    for (const m of MIGRATIONS) {
      db.exec(m.sql);
    }
    const now = '2026-01-01T00:00:00Z';
    db.prepare(
      `INSERT INTO projects (id, name, original_filename, archive_size_bytes, fingerprint_sha256, cloud_ai_authorized, created_at, updated_at)
       VALUES ('prj_idem', 'Idem App', 'app.zip', 100, 'efgh', 0, ?, ?)`,
    ).run(now, now);
    db.prepare(
      `INSERT INTO snapshots (id, project_id, fingerprint_sha256, storage_rel_path, total_entries, created_at)
       VALUES ('snp_idem', 'prj_idem', 'efgh', 'snapshots/snp_idem', 1, ?)`,
    ).run(now);
    db.prepare(
      `INSERT INTO analysis_runs (id, project_id, snapshot_id, status, cloud_ai_enabled, selected_model, created_at, completed_at)
       VALUES ('run_idem', 'prj_idem', 'snp_idem', 'COMPLETED', 0, 'gemini-4-hydrogen', ?, ?)`,
    ).run(now, now);

    cancelAnalysisRun(db, 'run_idem');
    const retried = retryAnalysisRun(db, 'run_idem');
    expect(retried?.status).toBe('COMPLETED');
    db.close();
  });

  it('enforces MAX_RUN_RETRIES = 3 bounded retries and rejects subsequent retry attempts', () => {
    const dbPath = path.join(tmpRoot, 'retry-limit-test.db');
    const db = new DatabaseSync(dbPath);
    for (const m of MIGRATIONS) {
      db.exec(m.sql);
    }
    const now = '2026-01-01T00:00:00Z';
    db.prepare(
      `INSERT INTO projects (id, name, original_filename, archive_size_bytes, fingerprint_sha256, cloud_ai_authorized, created_at, updated_at)
       VALUES ('prj_lim', 'Limit App', 'app.zip', 100, 'ijkl', 0, ?, ?)`,
    ).run(now, now);
    db.prepare(
      `INSERT INTO snapshots (id, project_id, fingerprint_sha256, storage_rel_path, total_entries, created_at)
       VALUES ('snp_lim', 'prj_lim', 'ijkl', 'snapshots/snp_lim', 1, ?)`,
    ).run(now);
    db.prepare(
      `INSERT INTO analysis_runs (id, project_id, snapshot_id, status, cloud_ai_enabled, selected_model, retry_count, created_at)
       VALUES ('run_lim', 'prj_lim', 'snp_lim', 'FAILED', 0, 'gemini-3.5-flash-lite', 3, ?)`,
    ).run(now);

    expect(() => retryAnalysisRun(db, 'run_lim')).toThrow(/Maximum retry limit/i);
    db.close();
  });

  it('detects duplicate non-trivial logic blocks, wildcard CORS + credentials, JWT fallback secrets, and undocumented env vars while keeping redactSecrets idempotent', () => {
    const sampleDir = path.join(tmpRoot, 'g01-extended');
    fs.mkdirSync(path.join(sampleDir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(sampleDir, 'server'), { recursive: true });

    const envExPath = path.join(sampleDir, '.env.example');
    fs.writeFileSync(envExPath, 'PORT=3000\n', 'utf8');

    const dupBlock = [
      'export function normalizeAndScoreOrder(items: Array<{ price: number; qty: number }>) {',
      '  const cleaned = items.filter((entry) => entry.qty > 0 && entry.price >= 0);',
      '  const subtotal = cleaned.reduce((sum, entry) => sum + entry.price * entry.qty, 0);',
      '  const discountRate = subtotal > 500 ? 0.12 : subtotal > 150 ? 0.05 : 0;',
      '  const discounted = Number((subtotal * (1 - discountRate)).toFixed(2));',
      '  return { count: cleaned.length, subtotal, discountRate, total: discounted };',
      '}',
    ].join('\n');

    const aPath = path.join(sampleDir, 'src/orderMathA.ts');
    const bPath = path.join(sampleDir, 'src/orderMathB.ts');
    const srvPath = path.join(sampleDir, 'server/authConfig.ts');
    fs.writeFileSync(aPath, `${dupBlock}\n`, 'utf8');
    fs.writeFileSync(bPath, `${dupBlock.replace('normalizeAndScoreOrder', 'computeDiscountedCart')}\n`, 'utf8');
    fs.writeFileSync(
      srvPath,
      [
        "import cors from 'cors';",
        "export const corsMw = cors({ origin: '*', credentials: true });",
        "export const jwtKey = process.env.JWT_SECRET || 'dev-insecure-fallback-key';",
        'export const billingUrl = process.env.STRIPE_WEBHOOK_ENDPOINT;',
      ].join('\n'),
      'utf8',
    );

    const parsed: ParsedFileAnalysis[] = [
      analyzeSingleFile('.env.example', envExPath, 10, 'h_env'),
      analyzeSingleFile('src/orderMathA.ts', aPath, 400, 'h_a'),
      analyzeSingleFile('src/orderMathB.ts', bPath, 400, 'h_b'),
      analyzeSingleFile('server/authConfig.ts', srvPath, 300, 'h_srv'),
    ];
    const fileIdMap = new Map(parsed.map((p, i) => [p.relativePath, `fil_${i}`]));
    const arch = buildArchitectureGraph('snp_g01', parsed, fileIdMap);
    const detection = detectProjectTechnologies(sampleDir, parsed.map((p) => p.relativePath));
    const inv = investigateExistingIssues('run_g01', 'snp_g01', parsed, arch, detection);

    const titles = inv.findings.map((f) => f.title).join(' | ');
    expect(titles).toMatch(/Duplicate logic block/i);
    expect(titles).toMatch(/wildcard CORS with credentials/i);
    expect(titles).toMatch(/Hardcoded signing secret fallback for JWT_SECRET/i);
    expect(titles).toMatch(/STRIPE_WEBHOOK_ENDPOINT missing from \.env\.example/i);

    // Ensure redactSecrets is strictly idempotent (no double-detection on redacted text)
    const firstRedaction = redactSecrets("export const jwtKey = 'supersecretvalue123';");
    const secondRedaction = redactSecrets(firstRedaction.redactedText);
    expect(secondRedaction.hasSecrets).toBe(false);
  });
});

async function readEntryTextFromDocx(docxPath: string, targetEntry: string): Promise<string> {
  return new Promise((resolve, reject) => {
    yauzl.open(docxPath, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) {
        reject(err || new Error('Failed to open DOCX'));
        return;
      }
      let found = '';
      zipfile.readEntry();
      zipfile.on('entry', (entry) => {
        if (entry.fileName === targetEntry) {
          zipfile.openReadStream(entry, (sErr, stream) => {
            if (sErr || !stream) {
              reject(sErr || new Error('Stream error'));
              return;
            }
            const chunks: Buffer[] = [];
            stream.on('data', (c) => chunks.push(Buffer.from(c)));
            stream.on('end', () => {
              found = Buffer.concat(chunks).toString('utf8');
              zipfile.close();
              resolve(found);
            });
          });
        } else {
          zipfile.readEntry();
        }
      });
      zipfile.on('end', () => resolve(found));
      zipfile.on('error', reject);
    });
  });
}

it('masks multiline key blocks without shifting source coordinates',()=>{
 const keyBegin=['-----BEGIN ','PRIVATE KEY-----'].join('');
 const keyEnd=['-----END ','PRIVATE KEY-----'].join('');
 const source=['header',keyBegin,'synthetic-body',keyEnd,'tail'].join('\n');
 const result=redactSecrets(source);
 expect(result.hasSecrets).toBe(true);
 expect(result.matches[0].line).toBe(2);
 expect(result.redactedText.split('\n')).toEqual(['header','[REDACTED_PRIVATE_KEY_BLOCK]','','','tail']);
});

it('preserves safe provider failure categories without echoing provider response content', () => {
  expect(sanitizeProviderError(new DOMException('private detail', 'TimeoutError'))).toContain('deadline');
  expect(sanitizeProviderError({ status: 403, message: 'private detail' })).toContain('HTTP 403');
  expect(sanitizeProviderError({ status: 404, message: 'private detail' })).toContain('requested model');
  expect(sanitizeProviderError({ status: 503, message: 'private detail' })).not.toContain('private detail');
});
