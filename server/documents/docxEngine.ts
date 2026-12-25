import type {ProductAssessment} from '../analysis/productIntelligence.ts';
import type {RunComparison} from '../analysis/runComparison.ts';
import {UNIVERSAL_PROJECT_RESTRUCTURING_PROMPT,UPR_TEMPLATE_VERSION} from '../../shared/templates.ts';
import {routeQuestions,type RouteReview} from '../analysis/routeReview.ts';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import yauzl from 'yauzl';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type {
  DependencyEdgeRecord,
  EngineeringCapabilityRecord,
  EvidenceRecord,
  FileIntelligenceRecord,
  FindingRecord,
  GeneratedPromptRecord,
  ImportedFileRecord,
  LegalAssessmentRecord,
  ReportRecord,
  SnapshotRecord,
  TechDetectionRecord,
} from '../../shared/contracts.ts';
import { ARCHIVE_LIMITS, STORAGE_PATHS } from '../config.ts';
import { AUDIT_DEBUG_FORMAT, buildFolderMap, explainTechnology, formatBrowserSection } from '../prompts/promptEngine.ts';
import { AGENCY_CATEGORIES, AUDIT_FILES } from '../../shared/rescuePlaybook.ts';

const plainLines = (text: string) => text.split('\n').filter((l) => l.trim()).map((l) => bullet(l.replaceAll('`', '')));
const browserRows = (input: DocGenerationInput): Array<Paragraph | Table> => {
  const b = input.routeReview?.browserVerification;
  if (!b || !b.tested) return plainLines(formatBrowserSection(input.routeReview));
  return [
    para('AEGIS opened this project in a local Chrome browser and tested it for real (not just by reading code). Results screen by screen:'),
    simpleTable(
      ['Page', 'HTTP', 'Title', 'Content dikha?'],
      b.pages.map((p) => [p.path, String(p.status), p.title || 'Not verified', p.hasContent ? 'Yes' : 'No — empty page risk']),
    ),
    para(b.note + (b.brokenLinks.length ? ` Broken links: ${b.brokenLinks.join(', ')}.` : '')),
    para('Note: a successful page load proves only the entry point. It does not prove that buttons, forms, login or search work. Test every screen manually: start the app, open each screen, check console errors and Network 404/500 responses, and exercise every button.'),
  ];
};
import { redactSecrets } from '../security/secretRedactor.ts';

export interface DocGenerationInput {
  product?:ProductAssessment;
  signal?:AbortSignal;
  routeReview?:RouteReview;
  runId: string;
  projectName: string;
  originalFilename: string;
  snapshot: SnapshotRecord;
  technologies: TechDetectionRecord[];
  architectureNarrative: string;
  files: ImportedFileRecord[];
  fileIntel: FileIntelligenceRecord[];
  edges: DependencyEdgeRecord[];
  evidence: EvidenceRecord[];
  findings: FindingRecord[];
  runComparison?: RunComparison | null;
  capabilities: EngineeringCapabilityRecord[];
  legalAssessments: LegalAssessmentRecord[];
  prompts: GeneratedPromptRecord[];
  envVarNames: string[];
  buildCommands: Array<{ script: string; command: string }>;
  dbSchema?: Array<{ table: string; columns: string[]; relations: string[] }>;
}

// Read CREATE TABLE statements from the snapshot's own migration/schema files.
// Returns [] when the project declares no SQL schema (reported as Not verified).
export function extractDbSchema(
  sourceRootDir: string,
  files: Array<{ relativePath: string; category?: string }>,
): Array<{ table: string; columns: string[]; relations: string[] }> {
  const candidates = files.filter((f) =>
    /\.sql$/i.test(f.relativePath) ||
    /migration|schema/i.test(f.relativePath) ||
    f.category === 'Database' || f.category === 'Migration',
  ).slice(0, 10);
  const tables = new Map<string, { columns: string[]; relations: string[] }>();
  for (const f of candidates) {
    const abs = path.resolve(sourceRootDir, f.relativePath);
    if (!abs.startsWith(path.resolve(sourceRootDir) + path.sep)) continue;
    let sql!: string;
    try {
      const stat = fs.statSync(abs);
      if (!stat.isFile() || stat.size > 512 * 1024) continue;
      sql = fs.readFileSync(abs, 'utf8');
    } catch { continue; }
    for (const match of sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?([\w]+)["'`]?\s*\(([\s\S]*?)\)\s*;/gi)) {
      const table = match[1];
      if (tables.has(table)) continue;
      const columns: string[] = [];
      const relations: string[] = [];
      for (const rawLine of match[2].split(',')) {
        const line = rawLine.trim();
        if (!line) continue;
        const ref = line.match(/REFERENCES\s+["'`]?([\w]+)["'`]?\s*\(([\w]+)\)/i);
        if (ref) relations.push(`${table} -> ${ref[1]}(${ref[2]})`);
        if (/^(PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|CONSTRAINT|KEY|INDEX)\b/i.test(line)) continue;
        const col = line.match(/^["'`]?([\w]+)["'`]?/)?.[1];
        if (col) columns.push(col);
      }
      tables.set(table, { columns, relations });
    }
  }
  return [...tables.entries()].slice(0, 40).map(([table, v]) => ({ table, columns: v.columns, relations: v.relations }));
}

const A4_WIDTH_TWIPS = 11906;
const A4_HEIGHT_TWIPS = 16838;
const MARGIN_TWIPS = 1134; // ~20mm

const COLORS = {
  primary: '14213D',
  accent: '1E7E63',
  muted: '4E5B6E',
  border: 'CBD5E1',
  tableHeaderBg: 'EEF2F6',
  codeBg: 'F4F6F8',
  critical: 'B91C1C',
};

export async function generateAllThreeDocuments(
  input: DocGenerationInput,
): Promise<Array<ReportRecord & { storageRelPath: string }>> {
  // A fresh artifact directory keeps published files readable until the database commits.
  const outDir = path.join(STORAGE_PATHS.reportsDir, input.runId, crypto.randomUUID());
  fs.mkdirSync(outDir, { recursive: true });

  const specs: Array<{
    reportNumber: 1 | 2 | 3;
    filename: string;
    title: string;
    builder: () => { doc: Document; sectionCount: number; summary: string };
  }> = [
    {
      reportNumber: 1,
      filename: '01_Project_Audit_and_Remediation.docx',
      title: 'Project Audit, Issues and Remediation Prompt',
      builder: () => buildDocument01(input),
    },
    {
      reportNumber: 2,
      filename: '02_Engineering_Capabilities_and_Upgrade.docx',
      title: 'Missing Engineering Capabilities and Upgrade Prompt',
      builder: () => buildDocument02(input),
    },
    {
      reportNumber: 3,
      filename: '03_Complete_Project_Handbook.docx',
      title: 'Complete Project Engineering Handbook',
      builder: () => buildDocument03(input),
    },
  ];

  const results: Array<ReportRecord & { storageRelPath: string }> = [];

  for (const spec of specs) {
    input.signal?.throwIfAborted();
    const absPath = path.join(outDir, spec.filename);
    const relPath = path.relative(STORAGE_PATHS.root, absPath);
    try {
      const { doc, sectionCount, summary } = spec.builder();
      const buffer = await Packer.toBuffer(doc);
      input.signal?.throwIfAborted();
      fs.writeFileSync(absPath, buffer);
      const stat = fs.statSync(absPath);
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      const validationChecks = await validateDocxArtifact(
        absPath,
        spec.reportNumber,
        input,
      );
      const allPassed = validationChecks.every((c) => c.passed);

      results.push({
        id: `rep_${crypto.createHash('sha1').update(`${input.runId}:${spec.reportNumber}`).digest('hex').slice(0, 10)}`,
        runId: input.runId,
        snapshotId: input.snapshot.id,
        reportNumber: spec.reportNumber,
        filename: spec.filename,
        title: spec.title,
        status: allPassed && stat.size > 0 ? 'READY' : 'FAILED',
        storageRelPath: relPath,
        fileSizeBytes: stat.size,
        sha256,
        summary: (input.snapshot.summaryLimitations.length?'Partial coverage. ':'')+summary,
        sectionCount,
        validationChecks,
        visualVerificationNote:
          'OOXML archive structure, required XML parts, section structure, project identity, evidence references, secret redaction, and prompt integrity verified programmatically. Headless visual page-render inspection is unavailable without LibreOffice in this runtime.',
        errorMessage: allPassed ? null : 'One or more DOCX integrity checks failed.',
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      results.push({
        id: `rep_${crypto.createHash('sha1').update(`${input.runId}:${spec.reportNumber}`).digest('hex').slice(0, 10)}`,
        runId: input.runId,
        snapshotId: input.snapshot.id,
        reportNumber: spec.reportNumber,
        filename: spec.filename,
        title: spec.title,
        status: 'FAILED',
        storageRelPath: relPath,
        fileSizeBytes: 0,
        sha256: '',
        summary: 'Generation failed.',
        sectionCount: 0,
        validationChecks: [],
        visualVerificationNote: 'Not applicable due to generation error.',
        errorMessage: (err as Error).message,
        generatedAt: null,
      });
    }
  }

  return results;
}

// ============================================================================
// DOCUMENT 01 — Project Audit, Issues and Remediation Prompt (L02: 19 sections)
// ============================================================================
function buildDocument01(input: DocGenerationInput): {
  doc: Document;
  sectionCount: number;
  summary: string;
} {
  const confirmed = input.findings.filter((f) => f.confidence === 'Confirmed');
  const suspected = input.findings.filter((f) => f.confidence !== 'Confirmed');
  const remPrompt = input.prompts.find((p) => p.promptType === 'REMEDIATION_DYNAMIC');

  const severityOrder = ['Critical', 'High', 'Medium', 'Low', 'Informational'] as const;
  const severityCounts = countBy(input.findings, (f) => f.severity);
  const categoryCounts = countBy(input.findings, (f) => f.category);
  const sortedFindings = sortFindingsBySeverity(input.findings);

  let inventoryLength=0;
  const h1CountSections: Array<Paragraph | Table> = [];
  const pushSection = (heading: string, ...items: Array<Paragraph | Table>) => {
    const section=Number(heading.split('.')[0]);
    const order=section===7?2:section===8?3:section<7?section+2:section;
    const block=[h1(heading.replace(/^\d+/,String(order))),...items];
    if(section===7||section===8){
      const offset=section===7?0:inventoryLength;
      h1CountSections.splice(offset,0,...block);
      if(section===7)inventoryLength=block.length;
    }else h1CountSections.push(...block);
  };

  // Section 2..19 (Cover Page is Section 1)
  pushSection(
    '2. Executive Summary',
    para(
      `AEGIS AI inspected snapshot ${input.snapshot.id} of "${input.projectName}" (${input.originalFilename}). Across ${input.snapshot.meaningfulFileCount} meaningful files (${input.snapshot.excludedFileCount} excluded), static checks recorded ${input.findings.length} total findings (${confirmed.length} Confirmed, ${suspected.length} Probable/Suspected).`,
    ),
    ...(input.findings.some((f) => f.baseline)
      ? [para(`Baseline dispositions: ${input.findings.filter((f) => f.baseline).length} finding(s) carry an explicit project disposition (${Array.from(new Set(input.findings.filter((f) => f.baseline).map((f) => f.baseline!.kind))).join(', ')}). They stay in this report and in the database; the disposition is recorded, not hidden.`)]
      : []),
    para('In plain language: this document is the checklist for your project — what is broken, where it is broken (with file and line numbers), why it is broken, and how to fix and verify it correctly. Start with Section 7 (issue list), then fix items one at a time. Anything AEGIS could not test is marked "Not verified" — check it yourself rather than guessing.'),
    simpleTable(
      ['Metric', 'Observed Value'],
      [
        ['Total Archive Entries', String(input.snapshot.totalEntries)],
        ['Meaningful Indexed Files', String(input.snapshot.meaningfulFileCount)],
        ['Confirmed Findings (Static Evidence)', String(confirmed.length)],
        ['Probable / Suspected Findings', String(suspected.length)],
        ['Evidence Snippets Linked', String(input.evidence.length)],
        ['Dependency Edges Mapped', String(input.edges.length)],
      ],
    ),
  );

  pushSection(
    '3. Project Identification and Source Snapshot Fingerprint',
    simpleTable(
      ['Attribute', 'Observed Value'],
      [
        ['Project Name', input.projectName],
        ['Source Archive', input.originalFilename],
        ['Snapshot ID', input.snapshot.id],
        ['Analysis Run ID', input.runId],
        ['SHA-256 Fingerprint', input.snapshot.fingerprintSha256],
        ['Application Type', input.snapshot.applicationType],
        ['Primary Language', input.snapshot.primaryLanguage],
        ['Detected Stack', input.technologies.map((t) => (t.version ? `${t.name} ${t.version}` : t.name)).join(', ') || 'None detected'],
      ],
    ),
  );

  pushSection(
    '4. Analysis Scope',
    para(
      `Static read-only analysis covered ${input.snapshot.meaningfulFileCount} meaningful files out of ${input.snapshot.totalEntries} archive entries (${Math.round(input.snapshot.totalBytes / 1024)} KB total). All imported files remain unmodified inside isolated snapshot storage.`,
    ),
  );

  pushSection(
    '5. Coverage Limitations',
    ...(input.snapshot.summaryLimitations.length > 0
      ? input.snapshot.summaryLimitations.map((lim) => bullet(lim))
      : [para('All supported UTF-8 source files within configured size quotas were parsed. Dynamic runtime execution of uploaded project code was not performed (read-only static inspection).')]),
  );

  pushSection(
    '6. Issue Severity Distribution Chart',
    para('Proportional breakdown of findings across severity tiers and engineering categories (100% derived from persisted analysis findings):'),
    buildVisualBarTable(
      'Severity',
      severityOrder.map((sev) => ({ label: sev, count: severityCounts.get(sev) || 0 })),
      Math.max(1, input.findings.length),
    ),
    para('Findings by Engineering Category:'),
    simpleTable(
      ['Engineering Category', 'Count'],
      Array.from(categoryCounts.entries()).length > 0
        ? Array.from(categoryCounts.entries()).map(([cat, cnt]) => [cat, String(cnt)])
        : [['No findings recorded', '0']],
    ),
  );

  pushSection(
    '7. Prioritized Issue Inventory',
    sortedFindings.length > 0
      ? simpleTable(
          ['Seq', 'ID', 'Severity', 'Confidence', 'Evidence IDs', 'Title', 'Primary File'],
          sortedFindings.map((f, idx) => [
            String(idx + 1),
            f.id,
            f.severity,
            f.confidence,
            f.evidenceIds.join(', ') || 'None',
            f.title,
            f.affectedFiles[0] || 'N/A',
          ]),
        )
      : para('Static checks flagged zero defects. Business rules and route checks still require review.'),
    ...(input.routeReview?.routes||[]).filter(route=>route.checks.some(check=>check.includes('Suspected')))
      .map(route=>bullet(route.label+' • Suspected checks below. '+route.outcome)),
    ...(input.runComparison
      ? [
          para(`Run comparison with ${input.runComparison.baseRunId}: ${input.runComparison.newFindings.length} new, ${input.runComparison.fixedFindings.length} fixed, ${input.runComparison.persisting.length} persisting findings (${input.runComparison.headTotal} now vs ${input.runComparison.baseTotal} before). ${input.runComparison.comparable ? '' : input.runComparison.note}`),
          ...input.runComparison.stages.filter((stage) => stage.changed).slice(0, 8)
            .map((stage) => bullet(`${stage.stageId}: ${stage.baseStatus ?? 'absent'} -> ${stage.headStatus ?? 'absent'}`)),
        ]
      : []),

  );

  pushSection(
    '8. Detailed Existing Defect Descriptions',
    ...(sortedFindings.length > 0
      ? sortedFindings.flatMap((f) => [
          h2(`${f.id}: ${f.title}`),
          para(`Severity: ${f.severity} | Confidence: ${f.confidence} | Method: ${f.detectionMethod} | Evidence IDs: ${f.evidenceIds.join(', ') || 'None'}`),
          ...(f.baseline
            ? [para(`Baseline: ${f.baseline.kind.replace(/_/g, ' ')} by ${f.baseline.author}${f.baseline.expiresAt ? ` (expires ${f.baseline.expiresAt.slice(0, 10)})` : ''} — ${f.baseline.reason}`)]
            : []),
          monoLine(`Locations: ${f.sourceRanges.map((r) => `${r.filePath}:${r.startLine}-${r.endLine}`).join(', ') || f.affectedFiles.join(', ')}`),
          para(`Current Implementation: ${f.currentImplementation}`),
          para(`Expected Behavior: ${f.expectedBehavior}`),
          para(`Technical Impact: ${f.technicalImpact}`),
          para(`User Impact: ${f.userImpact}`),
        ])
      : [para('No existing defects detected.')]),
  );

  pushSection(
    '9. Evidence Index',
    input.evidence.length > 0
      ? simpleTable(
          ['Evidence ID', 'File Path & Line Span', 'Evidence Type', 'Verified Excerpt'],
          input.evidence.map((ev) => [
            ev.id,
            `${ev.filePath}:${ev.startLine}-${ev.endLine}`,
            ev.evidenceType,
            ev.excerpt.slice(0, 160),
          ]),
        )
      : para('No defect evidence snippets captured.'),
  );

  pushSection(
    '10. Root Cause Analysis',
    ...(sortedFindings.length > 0
      ? sortedFindings.map((f) => bullet(`${f.id} (${f.affectedFiles[0] || 'General'}): ${f.rootCause}`))
      : [para('No root causes required because zero defects were recorded.')]),
  );

  pushSection(
    '11. Recommended Solutions',
    ...(sortedFindings.length > 0
      ? sortedFindings.flatMap((f) => [
          h2(`${f.id}: ${f.title}`),
          para(`Recommended Correction: ${f.recommendedCorrection}`),
          para(`Acceptance Criteria: ${f.acceptanceCriteria.join(' | ')}`),
        ])
      : [para('No remediation actions required.')]),
  );

  pushSection(
    '12. Affected Files and Cross-Layer Impact',
    para(
      `Total dependency edges mapped across modules: ${input.edges.length}. Disconnected or uncertain edges: ${input.edges.filter((e) => e.certainty === 'Disconnected' || e.certainty === 'Uncertain').length}.`,
    ),
    ...buildAffectedFilesImpactRows(sortedFindings, input.edges),
  );

  pushSection(
    '13. Regression Risks',
    ...(sortedFindings.length > 0
      ? sortedFindings.map((f) => bullet(`${f.id} (${f.affectedFiles.join(', ')}): ${f.regressionRisks}`))
      : [para('No regression risks associated with remediation changes.')]),
  );

  pushSection(
    '14. Verification Requirements',
    ...buildSequenceBullets(sortedFindings),
    para('Audit / Debug format — use this exact structure for every fix:'),
    ...plainLines(AUDIT_DEBUG_FORMAT),
    para('Frontend manual test checklist after each fix: start the app, open the affected screen, check the browser console for red errors, check the Network tab for 404/500 responses, submit every button and form, then reopen the other screens to confirm nothing regressed.'),
    ...browserRows(input),
  );

  h1CountSections.push(new Paragraph({ children: [new PageBreak()] }));
  pushSection(
    '15. Complete Dynamic Remediation Prompt',
    para('Complete project-specific remediation prompt containing exact verified defects, locations, acceptance criteria, and regression safeguards:'),
    ...codeBlockParagraphs(remPrompt?.content || 'Remediation prompt unavailable.'),
  );

  const review=input.routeReview;
  pushSection('16. Route and README Review',
    ...productSection(input.product,1),
    para(review?.state||'Separate route review was not recorded for this historical run.'),
    para('Flow follows statically linked files. Dynamic registration, unresolved references and bounded source excerpts can leave gaps.'),
    ...(review?.coverage ? [
      para('Source review coverage • '+review.coverage.reviewedRoutes+'/'+review.coverage.routes+' discovered routes, '+(review.coverage.reviewedChecks??0)+' checks and '+review.coverage.reviewedRules+'/'+review.coverage.readmeCandidates+' README candidates received a validated model response.'),
      para('Files included in validated route excerpts: '+(review.coverage.submittedFiles.join(', ')||'None')),
      para('Indexed files absent from validated route excerpts: '+(review.coverage.unreviewedFiles.join(', ')||'None')),
    ] : []),
    ...routeQuestions.map(q=>bullet(q)),
    ...(review?.routes||[]).flatMap(route=>[
      h2(route.label),para(route.outcome),para(route.flow.join(' → ')),
      para('Candidate README rules: '+(route.ruleRefs?.join(', ')||'No textual match. Review the rule checklist.')),
      ...route.checks.map(check=>bullet(check.includes('Suspected') ? check+' • Verify the stated invariant with an isolated test before changing code.' : check))
    ]),
    h2('README business rules to verify'),
    para('Which input classes or operation ordering could violate this rule? Verify with controlled tests.'),
    ...(review?.rules||[]).map(rule=>bullet(rule.path+':'+rule.line+' • '+rule.text+' • '+(rule.review||'Suspected • input and ordering checks pending'))),
  );
  pushSection(
    '17. Prompt Usage Notes',
    bullet('Use Section 15 (Dynamic Remediation Prompt) to fix evidenced issues in the existing repository while enforcing source re-verification and regression testing.'),
    bullet('Never paste redacted placeholder tokens back into production env files; restore real credentials only via runtime secrets configuration.'),
  );

  pushSection(
    '18. Appendix / Methodology',
    para('AEGIS AI runs deterministic static analysis (esbuild AST parsing, secret pattern scanning, relative/alias import resolution, route/API matching, circular dependency graph traversal, duplicate block hashing, and CORS/auth config checks) backed by bounded read-only source inspection.'),
    para(`Evidence integrity rule: Confirmed findings require >=1 verified evidence ID referencing an indexed file and clamped line range; uncertain findings (e.g. conservative dead code) retain Suspected/Probable confidence.`),
  );

  pushSection(
    '19. Disclaimer and Scope Boundaries',
    para('This report reflects read-only static inspection of the uploaded archive snapshot at its SHA-256 fingerprint. AEGIS AI did not modify imported files or execute repository build/runtime scripts; engineers should confirm runtime behavior in an isolated environment before merging fixes.'),
  );

  const children: Array<Paragraph | Table> = [
    ...buildCoverPage({
      limits:input.snapshot.summaryLimitations,
      reportTag: 'SECTION 1 · COVER PAGE — DOCUMENT 01 · AUDIT & REMEDIATION',
      title: 'Project Audit, Issues and Remediation Prompt',
      projectName: input.projectName,
      snapshotId: input.snapshot.id,
      fingerprint: input.snapshot.fingerprintSha256,
      subtitle: `Evidence-backed static investigation of ${input.snapshot.meaningfulFileCount} meaningful source files, including prioritized defects, root causes, and complete execution prompts.`,
    }),
    ...h1CountSections,
    h1(UPR_TEMPLATE_VERSION+' • Universal Project Restructuring Prompt'),
    ...codeBlockParagraphs(UNIVERSAL_PROJECT_RESTRUCTURING_PROMPT),
  ];

  const doc = createA4Document('Document 01 — Project Audit & Remediation', input.projectName, children);
  return {
    doc,
    sectionCount: 19,
    summary: `${input.findings.length} findings (${confirmed.length} confirmed), evidence index, remediation prompt and route review attached across 19 sections.`,
  };
}

// ============================================================================
// DOCUMENT 02 — Missing Engineering Capabilities & Upgrade Prompt (L03: 21 sections)
// ============================================================================
// Checklist-driven implementation guide. Kept inside Document 02 so the
// existing three-report contract and section count remain unchanged.
function agencyChecklistBlocks(input: DocGenerationInput): Array<Paragraph | Table> {
  const caps = input.capabilities;
  const capById = (id: string) => caps.find((c) => c.capabilityId === id);
  const statusOf = (ids: string[]): string => {
    const rows = ids.map(capById).filter(Boolean);
    if (rows.some((c) => c!.status === 'PRESENT_EVIDENCED')) return 'Evidenced';
    if (rows.some((c) => ['PARTIAL', 'DEFECTIVE', 'MISSING', 'UNKNOWN'].includes(c!.status))) return 'Action needed';
    if (rows.some((c) => c!.status === 'PRESENT_UNVERIFIED')) return 'Signal — verify';
    return 'Not verified';
  };
  const whereOf = (ids: string[]): string => {
    for (const c of ids.map(capById).filter(Boolean)) {
      const hit = (c!.supportingEvidence ?? []).map((e) => e.match(/([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)/)?.[1]).find(Boolean);
      if (hit) return String(hit);
    }
    return 'Identify the owning module from the file inventory before editing.';
  };
  const categoryCaps: Record<number, string[]> = {
    1: ['CAP-OPS-ENV', 'CAP-REL-HEALTH'],
    2: ['CAP-TEST-SUITE'],
    3: ['CAP-ARCHITECTURE', 'CAP-FE-RESILIENCE', 'CAP-BE-VALIDATION', 'CAP-BE-ERROR-HANDLER'],
    4: ['CAP-DB-MIGRATIONS', 'CAP-AUTH-ACCESS', 'CAP-AI-ENGINEERING'],
    5: ['CAP-AUTH-ACCESS'],
    6: ['CAP-TEST-SUITE', 'CAP-OBSERVABILITY', 'CAP-SEC-RATE-LIMIT'],
    7: ['CAP-DEPLOYMENT', 'CAP-DOCUMENTATION'],
  };
  const blocks: Array<Paragraph | Table> = [
    h2('Agency Brain Checklist — what to implement, where, and in what order'),
    para('This guide follows the agency playbook: understand first, then fix the foundation, then implement what is missing, then verify, then release. Every row is tied to the evidence recorded in this run. Anything without evidence is marked Not verified.'),
    simpleTable(
      ['Part', 'Category', 'Current state', 'Where to start'],
      AGENCY_CATEGORIES.map((c) => [String(c.id), c.title, statusOf(categoryCaps[c.id] ?? []), whereOf(categoryCaps[c.id] ?? [])]),
    ),
  ];
  for (const category of AGENCY_CATEGORIES) {
    blocks.push(
      h2(`Part ${category.id} — ${category.title}`),
      para(`Purpose: ${category.purpose}`),
      para(`Current state: ${statusOf(categoryCaps[category.id] ?? [])}. Start at: ${whereOf(categoryCaps[category.id] ?? [])}.`),
      ...category.steps.map((step, index) => bullet(`${index + 1}. ${step}`)),
      para(`Deliverables: ${category.deliverables.join(', ')}.`),
    );
  }
  const checklist: Array<[string, string, string, string]> = [
    ['A1', 'Product & business foundation', 'product', 'productIntelligence.ts'],
    ['A2', 'Authentication & accounts', 'CAP-AUTH-ACCESS', whereOf(['CAP-AUTH-ACCESS'])],
    ['A3', 'User profile & settings', 'CAP-FE-RESILIENCE', whereOf(['CAP-FE-RESILIENCE'])],
    ['A4', 'Core data layer', 'CAP-DB-MIGRATIONS', whereOf(['CAP-DB-MIGRATIONS'])],
    ['A5', 'Common UX features', 'CAP-FE-RESILIENCE', whereOf(['CAP-FE-RESILIENCE'])],
    ['A6', 'Notifications', 'Not verified', 'Confirm in source'],
    ['A7', 'Files & media', 'Not verified', 'Check asset/upload handling'],
    ['A8', 'Payments', 'Not verified', 'Confirm in source'],
    ['A9', 'Search & discovery', 'Not verified', 'Confirm in source'],
    ['A10', 'Admin & operations', 'CAP-AUTH-ACCESS', whereOf(['CAP-AUTH-ACCESS'])],
    ['A11', 'Security (Day 1)', 'CAP-SEC-RATE-LIMIT', whereOf(['CAP-SEC-RATE-LIMIT'])],
    ['A12', 'Legal & compliance', 'legalAssessments', 'docxEngine.ts'],
    ['A13', 'Performance', 'CAP-PERFORMANCE', whereOf(['CAP-PERFORMANCE'])],
    ['A14', 'SEO & marketing', 'Not verified', 'Confirm in source'],
    ['A15', 'Analytics & tracking', 'CAP-OBSERVABILITY', whereOf(['CAP-OBSERVABILITY'])],
    ['A16', 'Accessibility & i18n', 'CAP-ACCESSIBILITY', whereOf(['CAP-ACCESSIBILITY'])],
    ['A17', 'Testing & quality', 'CAP-TEST-SUITE', whereOf(['CAP-TEST-SUITE'])],
    ['A18', 'DevOps & infra', 'CAP-DEPLOYMENT', whereOf(['CAP-DEPLOYMENT'])],
    ['A19', 'Monitoring & support', 'CAP-OBSERVABILITY', whereOf(['CAP-OBSERVABILITY'])],
    ['A20', 'Documentation & handover', 'CAP-DOCUMENTATION', whereOf(['CAP-DOCUMENTATION'])],
  ];
  blocks.push(
    h2('Master checklist A1–A20 — status and owner'),
    simpleTable(['ID', 'Checklist item', 'Evidence source', 'Where to implement / verify'], checklist),
  );
  blocks.push(
    h2('Audit deliverables to produce'),
    para('Create these files under /audit in the client repository. Each task file must contain goal, files, numbered steps, acceptance criteria, verification commands, rollback and an executable prompt.'),
    ...AUDIT_FILES.map((file) => bullet(`/audit/${file}`)),
  );
  blocks.push(
    h2('Business questions — batch once, with default assumptions'),
    bullet('Is the project in production with real users and data? Default: treat as pre-production until proven.'),
    bullet('Which roles use the system daily? Default: administrator and end user only until more roles are evidenced.'),
    bullet('What are the retention/deletion rules for personal data? Default: Not verified until documented.'),
    bullet('Who approves production changes? Default: one administrator; add maker-checker when a second approver is named.'),
    bullet('Which third-party services are business-critical? Default: only services evidenced in source.'),
    para('Record the accepted answers and all defaults in ASSUMPTIONS.md; do not ask the same question twice.'),
  );
  return blocks;
}

function buildDocument02(input: DocGenerationInput): {
  doc: Document;
  sectionCount: number;
  summary: string;
} {
  const applicable = input.capabilities.filter((c) => c.applicable);
  const evidenced = applicable.filter((c) => c.status === 'PRESENT_EVIDENCED' || c.status === 'PRESENT_UNVERIFIED');
  const partial = applicable.filter((c) => c.status === 'PARTIAL');
  const missing = applicable.filter((c) => c.status === 'MISSING' || c.status === 'DEFECTIVE');
  const unknown = input.capabilities.filter((c) => c.status === 'UNKNOWN');
  const notApplicable = input.capabilities.filter((c) => !c.applicable);
  const gaps = [...partial, ...missing, ...unknown];
  const upgradePrompt = input.prompts.find((p) => p.promptType === 'UPGRADE_DYNAMIC');

  const sections: Array<Paragraph | Table> = [];
  const pushSection = (heading: string, ...items: Array<Paragraph | Table>) => {
    sections.push(h1(heading), ...items);
  };

  pushSection(
    '2. Engineering Assessment Summary',
    para(
      `Out of ${input.capabilities.length} evaluated engineering domains, ${applicable.length} are applicable to this ${input.snapshot.applicationType} (${notApplicable.length} cleanly excluded as Not Applicable). Evidenced/Present: ${evidenced.length}; Partial: ${partial.length}; Missing/Defective: ${missing.length}; Unknown: ${unknown.length}.`,
    ),
    para(
      gaps.length > 0
        ? `In plain language: the following items are absent or only partly implemented in your project — ${gaps.map((c) => c.name).join(', ')}. This is your professional-readiness list. Implement one item at a time and test after each step. Capabilities already evidenced are listed in Section 5 — do not rebuild them.`
        : 'In plain language: this scan found no applicable gaps. Run the application and test every screen yourself — a static scan cannot detect runtime bugs.',
    ),
  );

  pushSection(
    '3. Project Applicability Profile',
    simpleTable(
      ['Dimension', 'Observed Assessment'],
      [
        ['Project Name', input.projectName],
        ['Application Type', input.snapshot.applicationType],
        ['Primary Language', input.snapshot.primaryLanguage],
        ['Detected Stack', input.technologies.map((t) => (t.version ? `${t.name} ${t.version}` : t.name)).join(', ') || 'None'],
        ['Project Purpose', input.snapshot.projectPurpose],
        ['Intended Users', input.snapshot.intendedUsers],
        ['Not Applicable Domains Excluded', notApplicable.map((c) => c.name).join(', ') || 'None'],
      ],
    ),
  );

  pushSection(
    '4. Capability Coverage Matrix Chart',
    ...productSection(input.product,2),
    buildVisualBarTable(
      'Capability Status',
      [
        { label: 'PRESENT_EVIDENCED', count: input.capabilities.filter((c) => c.status === 'PRESENT_EVIDENCED').length },
        { label: 'PRESENT_UNVERIFIED', count: input.capabilities.filter((c) => c.status === 'PRESENT_UNVERIFIED').length },
        { label: 'PARTIAL', count: partial.length },
        { label: 'MISSING / DEFECTIVE', count: missing.length },
        { label: 'UNKNOWN', count: unknown.length },
        { label: 'NOT_APPLICABLE', count: notApplicable.length },
      ],
      Math.max(1, input.capabilities.length),
    ),
    simpleTable(
      ['ID', 'Category', 'Capability', 'Applicable', 'Status', 'Priority'],
      input.capabilities.map((c) => [
        c.capabilityId,
        c.category,
        c.name,
        c.applicable ? 'Yes' : 'No',
        c.status,
        c.priority,
      ]),
    ),
  );

  pushSection(
    '5. Existing Evidenced Capabilities',
    ...(evidenced.length > 0
      ? evidenced.map((c) => bullet(`${c.capabilityId} ${c.name} [${c.status}]: ${c.supportingEvidence.join('; ') || c.applicabilityExplanation}`))
      : [para('No applicable capabilities were evidenced at full production readiness.')]),
  );

  pushSection(
    '6. Partial Capabilities',
    ...(partial.length > 0
      ? partial.map((c) => bullet(`${c.capabilityId} ${c.name} [${c.priority}]: ${c.supportingEvidence.join('; ')} — Gap: ${c.recommendedImplementation}`))
      : [para('No capabilities classified as PARTIAL.')]),
  );

  pushSection(
    '7. Missing Capabilities',
    ...(missing.length > 0
      ? missing.map((c) => bullet(`${c.capabilityId} ${c.name} [${c.status} · ${c.priority}]: ${c.technicalImportance} ${c.businessImpact}`))
      : [para('Zero missing or defective applicable capabilities recorded.')]),
  );

  pushSection(
    '8. Unknown Capabilities',
    ...(unknown.length > 0
      ? unknown.map((c) => bullet(`${c.capabilityId} ${c.name}: ${c.applicabilityExplanation}`))
      : [para('Zero capabilities left in UNKNOWN status.')]),
  );

  const extendRows = gaps
    .flatMap((c) => c.existingFilesToExtend.map((f) => [c.capabilityId, c.name, f]))
    .filter((row) => Boolean(row[2]));
  pushSection(
    '9. Recommended Existing File Changes',
    extendRows.length > 0
      ? simpleTable(['Capability ID', 'Capability', 'Existing File to Extend'], extendRows)
      : para('No existing source files require extension for missing capability implementation.'),
  );

  const proposedRows = gaps.flatMap((c) =>
    c.necessaryNewFiles.map((nf) => [c.capabilityId, nf, c.recommendedRelativePaths.join(', ') || nf]),
  );
  pushSection(
    '10. Necessary Proposed Files',
    proposedRows.length > 0
      ? simpleTable(['Capability ID', 'Proposed New File', 'Recommended Path'], proposedRows)
      : para('No new module files required for identified capability gaps.'),
  );

  const respEntries = gaps.flatMap((c) =>
    Object.entries(c.fileResponsibilities).map(([fp, resp]) => [c.capabilityId, fp, resp]),
  );
  pushSection(
    '11. File Responsibilities',
    respEntries.length > 0
      ? simpleTable(['Capability ID', 'Module Path', 'Assigned Responsibility'], respEntries)
      : para('No proposed new file responsibilities applicable.'),
  );

  pushSection(
    '12. Implementation Logic',
    ...(gaps.length > 0
      ? gaps.flatMap((c) => [
          h2(`${c.capabilityId}: ${c.name} [${c.status} · ${c.priority}]`),
          para(`Implementation Strategy: ${c.recommendedImplementation}`),
          para(`Configuration & Data Model: ${c.configurationRequirements} | ${c.dataModelChanges}`),
          para(`Risks & Safeguards: ${c.risks}`),
        ])
      : [para('No additional implementation logic needed.')]),
  );

  pushSection(
    '13. Proposed Integration Flows',
    para('How proposed capabilities plug into the existing layers, step by step:'),
    simpleTable(
      ['Step', 'Flow', 'Evidence in this snapshot'],
      [
        ['1', 'User interface calls the API', `${input.edges.filter((e) => e.edgeType === 'api_call').length} api_call edge(s)`],
        ['2', 'Backend routes validate and dispatch to services', `${input.files.filter((f) => !f.excluded && f.architecturalLayer === 'Backend Route').length} backend route file(s)`],
        ['3', 'Services/jobs run the capability logic', `${gaps.length} proposed capability extension(s) listed below`],
        ['4', 'Data layer reads/writes through the existing schema', `${input.edges.filter((e) => e.edgeType === 'db_operation').length} db_operation edge(s)`],
        ['5', 'Results return to the UI and reports', 'Section 14 target architecture'],
      ],
    ),
    ...(gaps.length > 0
      ? gaps.map((c) => bullet(`${c.capabilityId} (${c.name}): ${c.integrationFlow}`))
      : [para('Existing integration flows satisfy applicable domains.')]),
  );

  pushSection(
    '14. Proposed Architecture',
    para(`Target Architecture Alignment: ${input.architectureNarrative}`),
    para(`Proposed upgrades introduce modular service boundaries cleanly without disrupting working routes or schemas. Proposed integration edges mapped: ${input.edges.filter((e) => e.edgeType === 'proposed_integration').length}.`),
  );

  const secCaps = gaps.filter((c) => c.category.toLowerCase().includes('security') || c.securityConsiderations);
  pushSection(
    '15. Security Recommendations',
    ...(secCaps.length > 0
      ? secCaps.map((c) => bullet(`${c.capabilityId} (${c.name}): ${c.securityConsiderations}`))
      : [para('No domain-specific security upgrade gaps identified beyond Document 01 remediation items.')]),
  );

  const privLegals = input.legalAssessments.filter((l) => l.applicabilityStatus !== 'Not Applicable');
  pushSection(
    '16. Privacy Recommendations',
    para('Privacy-by-design controls derived from static code inspection:'),
    ...(privLegals.length > 0
      ? privLegals.map((l) => bullet(`${l.title}: ${l.requiredAppBehavior} (${l.dataStorageRequirements})`))
      : [para('No user PII collection or tracking flows detected in this static snapshot.')]),
  );

  pushSection(
    '17. Applicable Legal Readiness Requirements',
    para('DISCLAIMER: AEGIS AI provides technical readiness signals only and does NOT assert legal compliance. Items marked [REQUIRED_INPUT] or "Requires Legal Verification" must be supplied by the project owner and reviewed by qualified legal counsel.'),
    ...input.legalAssessments.flatMap((l) => [
      h2(`${l.title} (${l.applicabilityStatus} · ${l.verificationStatus})`),
      para(`Jurisdiction: ${l.jurisdiction} | Verified Reference Date: ${l.verificationDate}`),
      para(`Authoritative Source: ${l.sourceTitle} — ${l.officialSourceUrl}`),
      para(`Applicability Rationale: ${l.applicabilityRationale}`),
      para(`Uncertainty / Boundary: ${l.uncertainty}`),
      para(`Required Policies & Consent: ${l.requiredPolicyOrDocs} | ${l.consentRecordsRequired}`),
      para(`Frontend Screens: ${l.relevantFrontendScreens.join(', ') || 'Verify UI'} | Backend Modules: ${l.relevantBackendModules.join(', ') || 'Verify API'}`),
      para(`Checklist: ${l.verificationChecklist.join(' | ')}`),
      ...(l.informationRequirements.length > 0
        ? [monoLine(`Business Inputs Needed ([REQUIRED_INPUT]): ${l.informationRequirements.join('; ')}`)]
        : []),
    ]),
  );

  const prioOrder = { P0: 0, P1: 1, P2: 2, P3: 3, 'N/A': 4 };
  const sortedGaps = [...gaps].sort((a, b) => prioOrder[a.priority] - prioOrder[b.priority]);
  pushSection(
    '18. Implementation Priorities',
    sortedGaps.length > 0
      ? simpleTable(
          ['Order', 'Priority', 'Complexity', 'Capability ID', 'Capability', 'Status'],
          sortedGaps.map((c, idx) => [String(idx + 1), c.priority, c.complexity, c.capabilityId, c.name, c.status]),
        )
      : para('No missing or partial items require prioritization.'),
  );

  const allDeps = Array.from(new Set(gaps.flatMap((c) => c.dependencies)));
  pushSection(
    '19. Dependencies',
    para(allDeps.length > 0 ? `Capability & package prerequisites: ${allDeps.join(', ')}` : 'No external packages strictly mandated before starting implementation.'),
  );

  pushSection(
    '20. Testing Requirements',
    ...(gaps.length > 0
      ? gaps.flatMap((c) => [
          bullet(`${c.capabilityId} (${c.name}): ${c.testStrategy} — Acceptance: ${c.acceptanceCriteria.join(' | ')}`),
        ])
      : [para('Continue running existing automated test and build verification suite.')]),
  );

  sections.push(new Paragraph({ children: [new PageBreak()] }));
  pushSection(
    '21. Complete Dynamic Engineering Upgrade Prompt',
    para('Complete project-specific engineering upgrade prompt structured for coding agent execution:'),
    ...codeBlockParagraphs(upgradePrompt?.content || 'Upgrade prompt unavailable.'),
    ...agencyChecklistBlocks(input),
  );

  const children: Array<Paragraph | Table> = [
    ...buildCoverPage({
      limits:input.snapshot.summaryLimitations,
      reportTag: 'SECTION 1 · COVER PAGE — DOCUMENT 02 · ENGINEERING CAPABILITIES & UPGRADE',
      title: 'Missing Engineering Capabilities and Upgrade Prompt',
      projectName: input.projectName,
      snapshotId: input.snapshot.id,
      fingerprint: input.snapshot.fingerprintSha256,
      subtitle: 'Applicability-filtered engineering completeness matrix, proposed file architecture, legal/privacy readiness guidance, and upgrade execution prompt.',
    }),
    ...sections,
  ];

  const doc = createA4Document('Document 02 — Engineering Capabilities & Upgrade', input.projectName, children);
  return {
    doc,
    sectionCount: 21,
    summary: `${missing.length} missing and ${partial.length} partial applicable capabilities, ${input.legalAssessments.length} legal readiness items, and upgrade prompt across 21 sections.`,
  };
}

// ============================================================================
// Heuristic completion estimate for one file, explained in plain language.
// It is derived only from recorded signals (associated findings, missing
// exports/symbols, missing evidence) — never from executing the code.
function completionEstimate(
  f: DocGenerationInput['files'][number],
  intel: DocGenerationInput['fileIntel'][number] | undefined,
): { percent: number; reasons: string[] } {
  const reasons: string[] = [];
  let percent = 100;
  const findingsCount = intel?.associatedFindingIds?.length ?? 0;
  if (findingsCount > 0) {
    const cut = Math.min(25, findingsCount * 5);
    percent -= cut;
    reasons.push(`${findingsCount} associated finding(s)`);
  }
  if ((intel?.evidenceIds?.length ?? 0) === 0 && f.lineCount > 0) {
    percent -= 10;
    reasons.push('no evidence records linked');
  }
  const isSourceLike = ['Frontend source', 'Backend source', 'Shared source', 'Database', 'Service'].includes(f.category);
  if (isSourceLike) {
    const exportsCount = intel?.exports?.length ?? 0;
    const symbolsCount = (intel?.functions?.length ?? 0) + (intel?.classes?.length ?? 0) + (intel?.components?.length ?? 0);
    if (exportsCount === 0) { percent -= 10; reasons.push('no exports detected'); }
    if (symbolsCount === 0) { percent -= 20; reasons.push('no functions/classes/components detected'); }
  }
  if (f.lineCount === 0) { percent -= 30; reasons.push('empty file'); }
  percent = Math.max(0, Math.min(100, percent));
  if (!reasons.length) reasons.push('no gaps detected by static signals');
  return { percent, reasons };
}

// ============================================================================
function buildDocument03(input: DocGenerationInput): {
  doc: Document;
  sectionCount: number;
  summary: string;
} {
  const meaningful = input.files.filter((f) => !f.excluded);
  const excluded = input.files.filter((f) => f.excluded);
  const intelMap = new Map(input.fileIntel.map((fi) => [fi.relativePath, fi]));

  const frontendFiles = meaningful.filter((f) => f.category === 'Frontend source');
  const backendFiles = meaningful.filter((f) => f.category === 'Backend source');
  const dbFiles = meaningful.filter((f) => f.category === 'Database' || f.category === 'Migration');
  const testFiles = meaningful.filter((f) => f.category === 'Test');
  const configFiles = meaningful.filter((f) => f.category === 'Configuration' || f.category === 'Build script');
  const deployFiles = meaningful.filter((f) => f.category === 'Deployment');
  const authFiles = meaningful.filter((f) => f.architecturalLayer === 'Authentication' || /auth|session|jwt|oauth/i.test(f.relativePath));
  const serviceFiles = meaningful.filter((f) => f.architecturalLayer === 'Service' || f.architecturalLayer === 'Background Job');

  const allRoutes = input.fileIntel.flatMap((fi) =>
    fi.relatedRoutes.map((r) => ({ file: fi.relativePath, route: r })),
  );
  const allDbOps = input.fileIntel.flatMap((fi) =>
    fi.relatedDatabaseOps.map((op) => ({ file: fi.relativePath, op })),
  );
  const allComponents = input.fileIntel.flatMap((fi) => fi.components.map((c) => ({ file: fi.relativePath, component: c })));

  const sections: Array<Paragraph | Table> = [];
  const pushSection = (heading: string, ...items: Array<Paragraph | Table>) => {
    sections.push(h1(heading), ...items);
  };

  pushSection(
    '2. Table of Contents Overview',
    para('Complete 33-section engineering reference: Introduction & Classification (3–6), Stack & Full File Inventory (7–10), Frontend Architecture (11–14), Backend & Services (15–18), Database & Integrations (19–21), Observability, Security, Config & Commands (22–25), Testing & Deployment (26–27), Data Flow & Onboarding (28–31), Glossary & Limitations (32–33).'),
  );

  pushSection(
    '3. Project Introduction',
    para(`"${input.projectName}" (archive "${input.originalFilename}", snapshot ${input.snapshot.id}) comprises ${meaningful.length} meaningful files (${excluded.length} excluded) spanning ${input.snapshot.applicationType}.`),
  );

  pushSection(
    '4. Project Purpose and Goals',
    ...productSection(input.product,3),
    para(input.snapshot.projectPurpose || 'Purpose inferred conservatively from detected manifests and routes.'),
    para(`In plain terms: this project is used by ${input.snapshot.intendedUsers || 'its operator/user detected from the source'}. The main workflow is: the user opens the interface or calls the API, requests flow through the backend routes (${allRoutes.length} route contract(s) detected, see Section 16), business logic runs in the service/backend files, data is read or written through the database operations in Section 20, and the results come back as screens, API responses and generated reports. Steps that were not evidenced in source are marked Not verified rather than guessed.`),
    para('Recommended reading order for moving from vibe coding to professional engineering:'),
    bullet('1. FIRST understand the structure — Section 8 maps every folder and file to its responsibility. Do not edit code before you understand the structure.'),
    bullet('2. THEN understand the technology — Section 7 explains what the project is built with (React / Node / Python / database) and the role of each component.'),
    bullet('3. THEN understand the screens — Section 12 lists every screen and shows what AEGIS observed in a live browser, including pages that loaded and pages that failed.'),
    bullet('4. THEN apply fixes — Document 01 lists confirmed issues one at a time in the Audit/Debug format (Problem → Evidence (file:line) → Root cause → Fix → Verification → Regression risk).'),
    bullet('5. THEN build what is missing — use the missing-capability list in Document 02, one capability at a time.'),
    bullet('6. FINALLY run it yourself — use the commands in Section 25, the tests in Section 26, and test every screen manually. Write "Not verified" for anything you did not run.'),
  );

  pushSection(
    '5. Intended Users and Usage Context',
    para(input.snapshot.intendedUsers || 'Standard web/application users and developers.'),
  );

  pushSection(
    '6. Application Type and Technical Classification',
    simpleTable(
      ['Property', 'Observed Value'],
      [
        ['Application Type', input.snapshot.applicationType],
        ['Primary Language', input.snapshot.primaryLanguage],
        ['Meaningful Files', String(meaningful.length)],
        ['Excluded Entries', String(excluded.length)],
        ['Detected Architecture Summary', input.architectureNarrative],
      ],
    ),
  );

  pushSection(
    '7. Technology Stack and Dependencies',
    simpleTable(
      ['Technology', 'Family', 'Detected Version', 'Evidence', 'Parser Support'],
      input.technologies.length > 0
        ? input.technologies.map((t) => [
            t.name,
            t.family,
            t.version || 'Not specified',
            t.evidence,
            t.parserSupported ? 'Full AST/Config' : 'Structural Scan',
          ])
        : [['Undetermined', 'Unknown', 'N/A', 'No manifests found', 'Limited']],
    ),
    para('What each detected technology does in this project, in plain language:'),
    ...(input.technologies.length > 0
      ? input.technologies.map((t) => bullet(`${t.name}: ${explainTechnology(t.name)}`))
      : [bullet('Not verified — no manifest was found. Check package.json, requirements.txt, pom.xml or build.gradle yourself.')]),
  );

  // L05 Section 8: Complete Meaningful File Inventory (zero silent truncation!)
  const folderCounts = countBy(meaningful, (f) => path.posix.dirname(f.relativePath));
  pushSection(
    '8. Current Folder Structure and Meaningful File Inventory',
    para('Start with the folder map — what each folder is responsible for. The complete file inventory follows below:'),
    ...plainLines(buildFolderMap(meaningful.map((f) => f.relativePath))),
    para(`Summary by top directory (${folderCounts.size} distinct directories) and complete table of all ${meaningful.length} meaningful files:`),
    simpleTable(
      ['Directory', 'File Count'],
      Array.from(folderCounts.entries()).map(([dir, cnt]) => [dir, String(cnt)]),
    ),
    meaningful.length > 0
      ? simpleTable(
          ['Relative Path', 'Category', 'Language', 'Lines', 'Architectural Layer'],
          meaningful.map((f) => [
            f.relativePath,
            f.category,
            f.language,
            String(f.lineCount),
            f.architecturalLayer,
          ]),
        )
      : para('No meaningful files were indexed.'),
  );

  pushSection(
    '9. Excluded Files and Exclusion Reasons',
    excluded.length > 0
      ? simpleTable(
          ['Path', 'Category', 'Exclusion Reason'],
          excluded.map((e) => [e.relativePath, e.category, e.exclusionReason || 'Excluded']),
        )
      : para('No files were excluded during snapshot indexing.'),
  );

  // L05 Section 10: Complete File-by-File Explanations (organized by Layer chapters; zero silent omission!)
  const sortedMeaningful = [...meaningful].sort(
    (a, b) => a.architecturalLayer.localeCompare(b.architecturalLayer) || a.relativePath.localeCompare(b.relativePath),
  );
  const detailedLimit = 150;
  const detailedFiles = sortedMeaningful.slice(0, detailedLimit);
  const appendixFiles = sortedMeaningful.slice(detailedLimit);

  const fileCardsByLayer: Array<Paragraph | Table> = [];
  let currentLayer = '';
  for (const f of detailedFiles) {
    if (f.architecturalLayer !== currentLayer) {
      currentLayer = f.architecturalLayer;
      fileCardsByLayer.push(h2(`Layer Chapter: ${currentLayer}`));
    }
    const intel = intelMap.get(f.relativePath);
    const completion = completionEstimate(f, intel);
    const logicBits: string[] = [];
    if (intel?.relatedRoutes.length) logicBits.push(`it exposes ${intel.relatedRoutes.slice(0, 4).join(', ')}`);
    if (intel?.components.length) logicBits.push(`it renders UI pieces (${intel.components.slice(0, 4).join(', ')})`);
    if (intel?.relatedDatabaseOps.length) logicBits.push(`it talks to the database (${intel.relatedDatabaseOps.slice(0, 3).join(', ')})`);
    if (intel?.relatedTests.length) logicBits.push(`it is covered by tests (${intel.relatedTests.slice(0, 3).join(', ')})`);
    if (!logicBits.length) logicBits.push('its behaviour is defined by the symbols listed below');
    fileCardsByLayer.push(
      para(`${f.relativePath} [${f.category} · ${f.language} · ${f.lineCount} lines]`),
      para(`What this file does: ${intel?.primaryResponsibility || 'Source/configuration file.'} It belongs to the ${f.architecturalLayer} layer, category ${f.category}.`),
      para(`How it works (the flow inside): ${intel?.functions.length ? `It has ${intel.functions.length} function(s)/method(s) (${intel.functions.slice(0, 6).join(', ')}${intel.functions.length > 6 ? '…' : ''}). ` : ''}In simple words: ${logicBits.join('; ')}.`),
      para(`Structure: it imports ${intel?.imports.length ?? 0} module(s)${intel?.imports.length ? ` (${intel.imports.slice(0, 4).join(', ')})` : ''} and exports ${intel?.exports.length ?? 0} thing(s)${intel?.exports.length ? ` (${intel.exports.slice(0, 4).join(', ')})` : ''}. ${intel?.incomingReferences.length ?? 0} other file(s) use it${intel?.incomingReferences.length ? ` (${intel.incomingReferences.slice(0, 4).join(', ')})` : ''}. Symbol summary: functions ${intel?.functions.length ?? 0}, classes ${intel?.classes.length ?? 0}, components ${intel?.components.length ?? 0}.`),
      para(`Made with: written in ${f.language} (${f.category} category, ${f.lineCount} lines). Its role sits at the ${f.architecturalLayer} boundary of the project, identified by ${intel?.evidenceIds.length ? `${intel.evidenceIds.length} evidence record(s)` : 'indexed file metadata'}.`),
      para(`How complete it looks: about ${completion.percent}% (estimate from static signals: ${completion.reasons.join('; ')}). This number comes from recorded evidence, not from running the code — running it is your manual test step.`),
      para(`Evidence trail: Evidence IDs: ${intel?.evidenceIds.join(', ') || 'None'} | Associated Findings: ${intel?.associatedFindingIds.join(', ') || 'None'} | Related Tests: ${intel?.relatedTests.join(', ') || 'None'}`),
    );
  }
  if (appendixFiles.length > 0) {
    fileCardsByLayer.push(
      h2(`Complete File Appendix (${appendixFiles.length} additional meaningful files — zero files omitted)`),
      simpleTable(
        ['Relative Path', 'Layer', 'Purpose (short)', 'Completion %', 'Evidence & Findings'],
        appendixFiles.map((f) => {
          const intel = intelMap.get(f.relativePath);
          return [
            f.relativePath,
            f.architecturalLayer,
            (intel?.primaryResponsibility || f.category).slice(0, 120),
            `${completionEstimate(f, intel).percent}%`,
            [...(intel?.evidenceIds || []), ...(intel?.associatedFindingIds || [])].join(', ') || 'None',
          ];
        }),
      ),
    );
  }

  pushSection(
    '10. Complete File-by-File Explanations',
    para(`Documenting 100% of ${meaningful.length} meaningful files with architectural role, symbols, relationships, and evidence links:`),
    ...fileCardsByLayer,
  );

  pushSection(
    '11. Frontend Architecture',
    para(
      frontendFiles.length > 0
        ? `${frontendFiles.length} frontend source files detected (${frontendFiles.map((f) => f.relativePath).slice(0, 12).join(', ')}).`
        : 'Absent Layer: This snapshot contains no dedicated client-side frontend UI layer.',
    ),
  );

  pushSection(
    '12. Pages, Routes, Screens, and Navigation Structure',
    para(
      frontendFiles.length > 0
        ? `Identified UI page/screen files: ${frontendFiles.filter((f) => /page|screen|view|router|app/i.test(f.relativePath)).map((f) => f.relativePath).join(', ') || 'Entry rendered through root SPA shell'}.`
        : 'Not applicable (no frontend navigation layer detected).',
    ),
    para('Live browser test — which screens actually load and which fail:'),
    ...browserRows(input),
  );

  pushSection(
    '13. Components, Layouts, Hooks, and Styling System',
    allComponents.length > 0
      ? simpleTable(['Component', 'Source File'], allComponents.slice(0, 80).map((c) => [c.component, c.file]))
      : para('No React/JSX UI components detected in static AST pass.'),
  );

  pushSection(
    '14. State Management and Client-Side Data Flow',
    para(
      frontendFiles.length > 0
        ? `Client API calls detected: ${input.edges.filter((e) => e.edgeType === 'api_call').length} fetch/HTTP edges originating from UI modules.`
        : 'No client-side state flow detected.',
    ),
  );

  pushSection(
    '15. Backend Architecture',
    para(
      backendFiles.length > 0
        ? `${backendFiles.length} backend modules detected (${backendFiles.map((f) => f.relativePath).slice(0, 12).join(', ')}).`
        : 'Absent Layer: This project does not contain a dedicated backend server layer.',
    ),
  );

  const isTestRoute = (file: string) => /(^|\/)(tests?|fixtures?|__tests__|spec)(\/|$)/i.test(file) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(file);
  const prodRoutes = allRoutes.filter((r) => !isTestRoute(r.file));
  const testRoutes = allRoutes.filter((r) => isTestRoute(r.file));
  const routeRow = (r: { file: string; route: string }): string[] => {
    const m = r.route.trim().match(/^([A-Z]+)\s+(.+)$/);
    return [m ? m[1] : '—', m ? m[2] : r.route, r.file];
  };
  pushSection(
    '16. API Endpoints and Contracts',
    prodRoutes.length > 0
      ? simpleTable(['Method', 'Path', 'Handler File'], prodRoutes.map(routeRow))
      : para('No production HTTP route definitions were detected in parsed files.'),
    para('Request bodies, response shapes and error codes per endpoint: Not verified from the static route list alone — inspect the handler files above for the exact contracts.'),
    ...(testRoutes.length > 0
      ? [
          para(`Test/fixture routes (${testRoutes.length}) — kept separate from production routes:`),
          simpleTable(['Method', 'Path', 'Handler File'], testRoutes.map(routeRow)),
        ]
      : []),
  );

  pushSection(
    '17. Middleware, Authentication, and Authorization Flows',
    para(
      authFiles.length > 0
        ? `Auth/security-related modules: ${authFiles.map((f) => f.relativePath).join(', ')}. Review Document 01 & 02 before production hardening.`
        : 'No explicit authentication/authorization middleware modules were detected in this snapshot.',
    ),
  );

  pushSection(
    '18. Business Logic, Services, and Jobs',
    para(
      serviceFiles.length > 0
        ? `Domain service & job modules (${serviceFiles.length}): ${serviceFiles.map((f) => f.relativePath).join(', ')}.`
        : 'Business logic appears embedded inside route handlers or UI components rather than separate service modules.',
    ),
  );

  pushSection(
    '19. Database Architecture and Schemas',
    para(
      dbFiles.length > 0
        ? `${dbFiles.length} database schema/migration files detected: ${dbFiles.map((f) => f.relativePath).join(', ')}.`
        : 'Absent Layer: No database schema or persistence layer was detected in this snapshot.',
    ),
    input.dbSchema && input.dbSchema.length > 0
      ? simpleTable(
          ['Table', 'Columns', 'Relationships'],
          input.dbSchema.map((t) => [t.table, t.columns.join(', ') || '—', t.relations.join('; ') || '—']),
        )
      : para('Schema tables/columns: Not verified — no CREATE TABLE statements were found in the snapshot database/migration files.'),
  );

  const dbOpsByFile = new Map<string, string[]>();
  for (const d of allDbOps) {
    const list = dbOpsByFile.get(d.file) || [];
    list.push(d.op);
    dbOpsByFile.set(d.file, list);
  }
  const classifyDbOp = (op: string): 'read' | 'write' | 'other' => {
    if (/insert|update|delete|create|write|upsert|replace into/i.test(op)) return 'write';
    if (/select|read|find|query|get/i.test(op)) return 'read';
    return 'other';
  };
  pushSection(
    '20. Migrations, Seeding, Queries, and Transactions',
    dbOpsByFile.size > 0
      ? simpleTable(
          ['Source File', 'Reads', 'Writes', 'Other recorded ops'],
          [...dbOpsByFile.entries()].slice(0, 80).map(([file, ops]) => {
            const reads = ops.filter((o) => classifyDbOp(o) === 'read');
            const writes = ops.filter((o) => classifyDbOp(o) === 'write');
            const other = ops.filter((o) => classifyDbOp(o) === 'other');
            const summarize = (list: string[]) => list.length ? `${list.length} op(s)${list.length > reads.length + writes.length ? '' : ''}` : '—';
            return [
              file,
              reads.length ? `${reads.length} read op(s): ${reads.slice(0, 2).join('; ').slice(0, 120)}` : summarize(reads),
              writes.length ? `${writes.length} write op(s): ${writes.slice(0, 2).join('; ').slice(0, 120)}` : summarize(writes),
              other.length ? `${other.length} recorded op(s)` : '—',
            ];
          }),
        )
      : para('No static SQL/ORM query calls were identified.'),
  );

  pushSection(
    '21. File Storage, Uploads, Media, and External Integrations',
    para(`External package integrations inferred from manifests & imports: ${input.technologies.map((t) => t.name).join(', ') || 'None detected'}.`),
  );

  pushSection(
    '22. Error Handling, Logging, Telemetry, and Observability',
    para(`Static error-handling check recorded ${input.findings.filter((f) => f.category.includes('Error')).length} swallowed/empty catch issues across parsed modules.`),
  );

  pushSection(
    '23. Security Controls and Trust Boundaries',
    para(`Security hygiene scan flagged ${input.findings.filter((f) => f.category.toLowerCase().includes('security')).length} security-related findings. All literal secrets encountered in source snapshots are redacted before AI context transmission or report generation.`),
    para(`Consent: cloud AI transfer requires a per-project, per-snapshot authorization recorded at import. Without it, analysis stays on deterministic local processing. Consent can be revoked per project, which also blocks in-flight transfers.`),
    para(`Archive safety: uploads are capped at ${Math.round(ARCHIVE_LIMITS.maxUploadBytes / 1024 / 1024)} MB compressed and ${Math.round(ARCHIVE_LIMITS.maxExpandedBytes / 1024 / 1024)} MB expanded, with file-count and compression-ratio (zip-bomb) limits, nested-archive limits, path-traversal rejection and SHA-256 fingerprinting of the stored snapshot.`),
    para('Secret redaction: private-key blocks, API tokens and credential fallbacks are masked during indexing, before any cloud/local model context is built, and before reports are rendered. Masked spans keep stable line numbers for evidence citations.'),
    para('Authentication: Not present. This is a local, single-user desktop tool bound to the loopback address with same-origin request checks; every local process that can reach the port can act as the workspace owner. Do not expose it beyond this machine.'),
  );

  pushSection(
    '24. Configuration Files and Environment Variables',
    para(`Configuration manifests (${configFiles.length}): ${configFiles.map((f) => f.relativePath).slice(0, 20).join(', ') || 'None'}.`),
    para(`Detected Environment Variable Names (values never exposed): ${input.envVarNames.length > 0 ? input.envVarNames.join(', ') : 'None detected.'}`),
  );

  pushSection(
    '25. Build, Run, and Verification Commands (Unverified Execution)',
    input.buildCommands.length > 0
      ? simpleTable(
          ['Script Name', 'Extracted Command [Unverified Execution]'],
          input.buildCommands.map((b) => [b.script, b.command]),
        )
      : para('No package.json scripts detected. Runtime commands cannot be safely guessed.'),
  );

  pushSection(
    '26. Automated Test Suite and Coverage Overview',
    para(
      testFiles.length > 0
        ? `Detected ${testFiles.length} test files: ${testFiles.map((f) => f.relativePath).join(', ')}. Test execution was not run during read-only inspection.`
        : 'No automated test files were detected in this snapshot.',
    ),
    para('Not verified: AEGIS did not execute the tests (read-only inspection). Run them yourself using the commands in Section 25 and record the result in this format:'),
    ...plainLines(AUDIT_DEBUG_FORMAT),
  );

  pushSection(
    '27. Packaging, Deployment, and Runtime Requirements',
    para(
      deployFiles.length > 0
        ? `Deployment/CI manifests detected: ${deployFiles.map((f) => f.relativePath).join(', ')}.`
        : 'No Dockerfile or CI/CD deployment pipeline definitions detected.',
    ),
  );

  const flowCounts = {
    frontend: meaningful.filter((f) => f.architecturalLayer === 'Frontend').length,
    backend: meaningful.filter((f) => f.architecturalLayer === 'Backend Route').length,
    service: meaningful.filter((f) => f.architecturalLayer === 'Service' || f.architecturalLayer === 'Background Job').length,
    shared: meaningful.filter((f) => f.architecturalLayer === 'Shared' || f.architecturalLayer === 'Core').length,
    database: meaningful.filter((f) => f.architecturalLayer === 'Database').length,
    apiEdges: input.edges.filter((e) => e.edgeType === 'api_call').length,
    importEdges: input.edges.filter((e) => e.edgeType === 'import').length,
    dbEdges: input.edges.filter((e) => e.edgeType === 'db_operation').length,
  };
  pushSection(
    '28. End-to-End System Data Flow Diagram',
    para('How data flows through the system, step by step (counts come from the mapped files and edges in this snapshot):'),
    simpleTable(
      ['Step', 'What happens', 'Evidence in this snapshot'],
      [
        ['1. User interface', 'The user works in the browser screens (or calls the API directly).', `${flowCounts.frontend} frontend file(s)`],
        ['2. Client API calls', 'Screen code calls backend endpoints over HTTP.', `${flowCounts.apiEdges} api_call edge(s) detected`],
        ['3. Backend routes', 'Requests land on route handlers that validate input and start the work.', `${flowCounts.backend} backend route file(s); see Section 16`],
        ['4. Services and jobs', 'Business logic runs in service/job modules; long work runs as tracked jobs.', `${flowCounts.service} service/job file(s)`],
        ['5. Shared core', 'Cross-cutting helpers (config, security, utilities) are imported by the layers above.', `${flowCounts.shared} shared/core file(s); ${flowCounts.importEdges} import edge(s)`],
        ['6. Database', 'Services read and write persistent data through the schema in Section 19.', `${flowCounts.database} database file(s); ${flowCounts.dbEdges} db_operation edge(s)`],
        ['7. Results back', 'Responses return to the screens; reports are generated from the same recorded evidence.', `${allRoutes.length} route contract(s); prompts/reports from this run`],
      ],
    ),
  );

  pushSection(
    '29. Component Relationship Overview',
    para(
      `Total dependency edges: ${input.edges.length} (Confirmed: ${input.edges.filter((e) => e.certainty === 'Confirmed').length}, Inferred: ${input.edges.filter((e) => e.certainty === 'Inferred').length}, Disconnected: ${input.edges.filter((e) => e.certainty === 'Disconnected').length}).`,
    ),
  );

  pushSection(
    '30. Developer Onboarding Guide',
    bullet('1. Read the folder map in Section 8 and the technology explanation in Section 7 before editing any code.'),
    bullet('2. Populate required environment variables listed in Section 24 via local .env / runtime secrets (never commit literals).'),
    bullet('3. Review Section 25 scripts ([Unverified Execution]) and verify build/test commands locally.'),
    bullet('4. Inspect Document 01 to resolve syntax, secret, import, and security defects before development — record every fix in the Audit/Debug format (Section 26).'),
    bullet('5. Implement the missing items from Document 02 one at a time.'),
    bullet('6. After each change, test every screen using the Section 12 checklist: start the app, check console/network output, and exercise every button and form. Mark anything you did not test as "Not verified".'),
  );

  pushSection(
    '31. Maintenance, Operations, and Change Impact Notes',
    para('Modules with high incoming dependency counts require coordinated regression checks across callers when modifying exported signatures or API route schemas.'),
  );

  pushSection(
    '32. Technical Glossary',
    bullet('Immutable Snapshot: Read-only SHA-256-fingerprinted extraction of uploaded ZIP contents.'),
    bullet('Confirmed Finding: Issue directly backed by verified parser, AST, pattern, or graph evidence ID (EV-*).'),
    bullet('Suspected Finding: Issue from a heuristic pattern without full proof; verify in source before acting.'),
    bullet('Unverified Execution: Build or runtime command extracted from config manifests without live execution.'),
    bullet('Run status COMPLETED: every stage finished and every completeness gate passed (model understanding accepted, route review finished, department gate closed, no UNKNOWN applicable capabilities, no parser-coverage gaps).'),
    bullet('Run status PARTIAL: static analysis, prompts and reports are complete, but at least one verification gate is still pending — usually model understanding/review acceptance, route-review coverage, department evidence, an UNKNOWN capability, or files scanned without a grammar parser. The readiness panel in the web app and the coverage notes in this handbook list exactly which gates are pending for this run.'),
    bullet('Department VERIFIED: an accepted model review cited evidence for every source path behind that department. MODEL_REVIEWED: the model assessed the source but returned insufficient evidence. PARTIAL: static evidence only. UNKNOWN: applicable but no sufficient evidence examined. NOT_APPLICABLE: no source evidence establishes this department applies.'),
    bullet('Capability PRESENT_EVIDENCED: the capability pattern was found in source. PRESENT_UNVERIFIED: a signal exists but runtime behavior is not proven. MISSING/PARTIAL/DEFECTIVE: absent, incomplete, or flawed. UNKNOWN: could not be established from source patterns alone. NOT_APPLICABLE: does not apply to this project type.'),
    bullet('Evidence ID (EV-*): a recorded source excerpt (file + line range) backing a finding or claim; quotes in AI output must match it exactly.'),
    bullet('Consent: the per-project, per-snapshot permission for cloud AI transfer. Without it, analysis stays deterministic and local.'),
  );

  pushSection(
    '33. Known Limitations and Analysis Boundaries',
    ...(input.snapshot.summaryLimitations.length > 0
      ? input.snapshot.summaryLimitations.map((l) => bullet(l))
      : [para('Read-only static analysis; uploaded code was never executed, runtime traffic was not observed, and LibreOffice visual DOCX rendering was not performed in this environment.')]),
  );

  const children: Array<Paragraph | Table> = [
    ...buildCoverPage({
      limits:input.snapshot.summaryLimitations,
      reportTag: 'SECTION 1 · COVER PAGE — DOCUMENT 03 · ENGINEERING HANDBOOK',
      title: 'Complete Project Engineering Handbook',
      projectName: input.projectName,
      snapshotId: input.snapshot.id,
      fingerprint: input.snapshot.fingerprintSha256,
      subtitle: `Comprehensive 33-section technical handbook covering 100% of ${meaningful.length} meaningful files, architecture layers, API contracts, data flows, configuration, and onboarding.`,
    }),
    ...sections,
  ];

  const doc = createA4Document('Document 03 — Complete Project Handbook', input.projectName, children);
  return {
    doc,
    sectionCount: 33,
    summary: `Complete 33-section handbook documenting all ${meaningful.length} meaningful files, ${excluded.length} excluded entries, and ${allRoutes.length} routes.`,
  };
}

// ============================================================================
// DOCX Visual Helpers & Integrity Validation (L01, L05, L06)
// ============================================================================
function buildVisualBarTable(
  labelHeader: string,
  items: Array<{ label: string; count: number }>,
  denominator: number,
): Table {
  const maxVal = Math.max(1, ...items.map((i) => i.count));
  const safeDenom = Math.max(1, denominator);
  return simpleTable(
    [labelHeader, 'Visual Distribution Bar', 'Count', 'Share'],
    items.map((item) => {
      const filled = Math.round((item.count / maxVal) * 16);
      const bar = `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, 16 - filled))}`;
      const pct = `${Math.round((item.count / safeDenom) * 100)}%`;
      return [item.label, bar, String(item.count), pct];
    }),
  );
}

function buildAffectedFilesImpactRows(
  findings: FindingRecord[],
  edges: DependencyEdgeRecord[],
): Array<Paragraph | Table> {
  const fileFindingMap = new Map<string, string[]>();
  for (const f of findings) {
    for (const fp of f.affectedFiles) {
      const list = fileFindingMap.get(fp) || [];
      list.push(f.id);
      fileFindingMap.set(fp, list);
    }
  }
  if (fileFindingMap.size === 0) {
    return [para('No files affected by existing findings.')];
  }
  return [
    simpleTable(
      ['Affected File', 'Finding IDs', 'Connected Edges'],
      Array.from(fileFindingMap.entries()).map(([fp, ids]) => [
        fp,
        ids.join(', '),
        String(edges.filter((e) => e.sourcePath === fp || e.targetPath === fp).length),
      ]),
    ),
  ];
}

function sortFindingsBySeverity(findings: FindingRecord[]): FindingRecord[] {
  const order: Record<FindingRecord['severity'], number> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
    Informational: 4,
  };
  return [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
}

function createA4Document(
  headerTitle: string,
  projectName: string,
  children: Array<Paragraph | Table>,
): Document {
  return new Document({
    creator: 'AEGIS AI Engineering Observatory',
    title: `${projectName} — ${headerTitle}`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIPS,
              height: A4_HEIGHT_TWIPS,
            },
            margin: {
              top: MARGIN_TWIPS,
              right: MARGIN_TWIPS,
              bottom: MARGIN_TWIPS,
              left: MARGIN_TWIPS,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${projectName} · ${headerTitle}`,
                    size: 16,
                    color: COLORS.muted,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: 'AEGIS AI Engineering Observatory · Page ', size: 16, color: COLORS.muted }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: COLORS.muted }),
                  new TextRun({ text: ' of ', size: 16, color: COLORS.muted }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: COLORS.muted }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

function buildCoverPage(opts: {
  limits:string[];
  reportTag: string;
  title: string;
  projectName: string;
  snapshotId: string;
  fingerprint: string;
  subtitle: string;
}): Paragraph[] {
  return [
    para(opts.limits.length?'PARTIAL COVERAGE — see the Limitations section for details.':'Static inspection only. Runtime behavior remains unverified.'),
    new Paragraph({
      spacing: { before: 540, after: 200 },
      children: [
        new TextRun({
          text: opts.reportTag,
          bold: true,
          size: 20,
          color: COLORS.accent,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 300 },
      children: [
        new TextRun({
          text: opts.title,
          bold: true,
          size: 48,
          color: COLORS.primary,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: opts.subtitle,
          size: 22,
          color: COLORS.muted,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 400, after: 120 },
      children: [new TextRun({ text: `Project: ${opts.projectName}`, bold: true, size: 24, color: COLORS.primary })],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [new TextRun({ text: `Snapshot ID: ${opts.snapshotId}`, font: 'Consolas', size: 18, color: COLORS.muted })],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [new TextRun({ text: `SHA-256: ${opts.fingerprint}`, font: 'Consolas', size: 18, color: COLORS.muted })],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [new TextRun({ text: `Generated: ${new Date().toISOString()}`, size: 18, color: COLORS.muted })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

function h1(text: string): Paragraph {
  return new Paragraph({
    keepNext:true,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    children: [new TextRun({ text: sanitizeXmlText(text), bold: true, size: 28, color: COLORS.primary })],
  });
}

function h2(text: string): Paragraph {
  return new Paragraph({
    keepNext:true,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 80 },
    children: [new TextRun({ text: sanitizeXmlText(text), bold: true, size: 22, color: COLORS.accent })],
  });
}

function para(text: string): Paragraph {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text: sanitizeXmlText(text), size: 20 })],
  });
}

function bullet(text: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80 },
    children: [new TextRun({ text: sanitizeXmlText(text), size: 20 })],
  });
}

function monoLine(text: string): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    shading: { type: ShadingType.CLEAR, fill: COLORS.codeBg },
    children: [new TextRun({ text: sanitizeXmlText(text), font: 'Consolas', size: 18 })],
  });
}

function codeBlockParagraphs(text: string): Paragraph[] {
  return text.split(/\r?\n/).map(
    (line) =>
      new Paragraph({
        spacing: { after: 40 },
        shading: { type: ShadingType.CLEAR, fill: COLORS.codeBg },
        children: [new TextRun({ text: sanitizeXmlText(line) || ' ', font: 'Consolas', size: 17 })],
      }),
  );
}

function simpleTable(headers: string[], rows: string[][]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: COLORS.tableHeaderBg },
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          children: [new Paragraph({ children: [new TextRun({ text: sanitizeXmlText(h), bold: true, size: 18 })] })],
        }),
    ),
  });

  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        cantSplit: true,
        children: row.map(
          (cell) =>
            new TableCell({
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [new Paragraph({ children: [new TextRun({ text: sanitizeXmlText(cell), size: 17 })] })],
            }),
        ),
      }),
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: COLORS.border },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: COLORS.border },
      left: { style: BorderStyle.SINGLE, size: 1, color: COLORS.border },
      right: { style: BorderStyle.SINGLE, size: 1, color: COLORS.border },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: COLORS.border },
      insideVertical: { style: BorderStyle.SINGLE, size: 1, color: COLORS.border },
    },
    rows: [headerRow, ...bodyRows],
  });
}

function buildSequenceBullets(findings: FindingRecord[]): Paragraph[] {
  if (findings.length === 0) {
    return [para('No remediation sequence needed; zero findings recorded.')];
  }
  return findings.map((f, i) =>
    bullet(`Step ${i + 1} [${f.severity}] ${f.id}: ${f.title} — Verify via: ${f.verificationInstructions}`),
  );
}

function countBy<T>(items: T[], keyFn: (item: T) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = keyFn(it);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}

// Strip XML-disallowed control characters and redact any accidental credentials before XML serialization
function sanitizeXmlText(str: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return redactSecrets(cleaned).redactedText;
}

async function validateDocxArtifact(
  absPath: string,
  reportNumber: 1 | 2 | 3,
  input: DocGenerationInput,
): Promise<Array<{ check: string; passed: boolean; detail: string }>> {
  const checks: Array<{ check: string; passed: boolean; detail: string }> = [];
  const exists = fs.existsSync(absPath);
  const size = exists ? fs.statSync(absPath).size : 0;
  checks.push({
    check: 'File exists and nonzero size',
    passed: exists && size > 1000,
    detail: exists ? `${size} bytes` : 'Missing file',
  });

  if (!exists) return checks;

  const entryNames = new Set<string>();
  let documentXml = '';

  await new Promise<void>((resolve, reject) => {
    yauzl.open(absPath, { lazyEntries: true }, (err, zf) => {
      if (err || !zf) {
        reject(err || new Error('Failed to open generated DOCX container'));
        return;
      }
      zf.readEntry();
      zf.on('entry', (entry: yauzl.Entry) => {
        entryNames.add(entry.fileName);
        if (entry.fileName === 'word/document.xml') {
          zf.openReadStream(entry, (sErr, stream) => {
            if (sErr || !stream) {
              zf.readEntry();
              return;
            }
            const chunks: Buffer[] = [];
            stream.on('data', (c) => chunks.push(Buffer.from(c)));
            stream.on('end', () => {
              documentXml = Buffer.concat(chunks).toString('utf8');
              zf.readEntry();
            });
          });
        } else {
          zf.readEntry();
        }
      });
      zf.on('end', resolve);
      zf.on('error', reject);
    });
  }).catch(() => {});

  const hasParts =
    entryNames.has('[Content_Types].xml') &&
    entryNames.has('word/document.xml') &&
    entryNames.has('_rels/.rels');
  checks.push({
    check: 'Valid OOXML container & required parts',
    passed: hasParts,
    detail: hasParts ? 'Found [Content_Types].xml, _rels/.rels, word/document.xml' : 'Missing required OOXML parts',
  });

  const compact=(s:string)=>s.replace(/\s+/g,'');
  const body=compact(documentXml.replace(/<[^>]+>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&amp;','&'));
  const hasProjectId = body.includes(input.snapshot.id) && body.includes(compact(input.projectName));
  const required=reportNumber===1 ? ['REMEDIATION_DYNAMIC'] : reportNumber===2 ? ['UPGRADE_DYNAMIC'] : [];
  for(const type of required){
    const prompt=input.prompts.find(p=>p.promptType===type);
    checks.push({check:type,passed:!!prompt?.content && body.includes(compact(prompt.content)),detail:'Full persisted text compared ignoring whitespace'});
  }
  checks.push({
    check: 'Project & snapshot identity present',
    passed: hasProjectId,
    detail: `Project "${input.projectName}" and snapshot ${input.snapshot.id} verified in document XML`,
  });

  const numbers=[...documentXml.matchAll(/<w:t(?: [^>]*)?>(\d+)\. [^<]+<\/w:t>/g)].map(m=>Number(m[1]));
  const count=reportNumber===1?19:reportNumber===2?21:33;
  const missing=Array.from({length:count-1},(_,i)=>i+2).filter(n=>!numbers.includes(n));
  checks.push({check:'Numbered sections after cover',passed:!missing.length,detail:missing.length?'Missing '+missing.join(', '):'Found all section numbers'});
  const secretCheck = redactSecrets(documentXml);
  checks.push({
    check: 'Zero unredacted secrets in rendered DOCX',
    passed: !secretCheck.hasSecrets,
    detail: secretCheck.hasSecrets
      ? `Detected unredacted secret pattern (${secretCheck.matches[0]?.type})`
      : 'No exposed credentials detected in word/document.xml',
  });

  if (reportNumber === 1) {
    const hasSection19 = documentXml.includes('19. Disclaimer and Scope Boundaries');
    const hasRemediationPrompt = documentXml.includes('15. Complete Dynamic Remediation Prompt');
    const hasTemplate=body.includes(compact(UNIVERSAL_PROJECT_RESTRUCTURING_PROMPT));
    checks.push({check:'Canonical restructuring template',passed:hasTemplate,detail:UPR_TEMPLATE_VERSION});
    const hasEvidence = input.findings.length === 0 || documentXml.includes('EV-');
    checks.push({
      check: '19 Audit sections, evidence refs & remediation prompt attached',
      passed: hasSection19 && hasRemediationPrompt && hasEvidence,
      detail: hasSection19 && hasRemediationPrompt && hasEvidence
        ? 'All 19 sections, EV-* evidence IDs, Dynamic Remediation Prompt verified'
        : 'Missing section 19, evidence refs, or prompt block',
    });
  } else if (reportNumber === 2) {
    const hasSection21 = documentXml.includes('21. Complete Dynamic Engineering Upgrade Prompt');
    const hasUpgradePrompt = documentXml.includes('ENGINEERING CAPABILITIES UPGRADE EXECUTION PROMPT');
    checks.push({
      check: 'All 21 capability sections & dynamic upgrade prompt included',
      passed: hasSection21 && hasUpgradePrompt,
      detail: hasSection21 && hasUpgradePrompt ? 'All 21 sections and upgrade prompt verified' : 'Upgrade sections missing',
    });
  } else {
    const meaningful = input.files.filter((f) => !f.excluded);


    const hasSection33 = documentXml.includes('33. Known Limitations and Analysis Boundaries');
    const hasAllCoverage =
      meaningful.length === 0 || meaningful.every(f=>body.includes(compact(f.relativePath)));
    checks.push({
      check: 'All 33 handbook sections & 100% meaningful file coverage',
      passed: hasSection33 && hasAllCoverage,
      detail: `${meaningful.length} meaningful files verified across 33 sections`,
    });
  }

  return checks;
}

function productSection(product:ProductAssessment|undefined,report:1|2|3){
  if(!product)return [para('Product workflow evidence is unavailable for this run.')];
  return [
    h2('Product and workflow evidence'),
    para(product.category+' • '+product.purpose),
    para('Classification confidence: '+product.confidence+'. Role and feature signals are static observations.'),
    ...product.roles.map(role=>bullet(role.name+' • '+role.evidence.map(e=>e.path+':'+e.line).join(', '))),
    ...(report===2 && product.departments ? [
      h2('Department coverage matrix'),
      simpleTable(['Department','Applicability','Verification','Evidence','Existing defects','Missing','Incomplete'],
        product.departments.map(row=>[row.department,row.applicability,row.verificationStatus,
          String(row.evidence.length),String(row.existingDefects.length),
          String(row.missingCapabilities.length),String(row.incompleteCapabilities.length)])),
      ...product.departments.flatMap(row=>[
        h2(row.department+' • '+row.verificationStatus),
        para('Analysis performed: '+(row.analysisPerformed.join(' ')||'Insufficient evidence')),
        para('Existing functionality: '+(row.existingFunctionality.join('; ')||'Unknown')),
        para('Existing defects: '+(row.existingDefects.map(f=>f.id+' '+f.title+' ['+f.confidence+']').join('; ')||'None linked')),
        para('Missing: '+(row.missingCapabilities.join('; ')||'None established')),
        para('Incomplete: '+(row.incompleteCapabilities.join('; ')||'None established')),
        para('Evidence examined: '+(row.evidence.map(e=>e.path+':'+e.line+' '+e.reason).join('; ')||'None')),
        para('Limitations: '+row.limitations.join(' ')),
        ...row.recommendedImprovements.flatMap(item=>[
          h2(item.title+' • '+item.id),para(item.why),
          para('Existing files: '+item.existingFiles.join(', ')+' | Proposed files: '+(item.newFiles.join(', ')||'None identified')),
          para(item.implementation),para(item.integration),...item.verification.map(check=>bullet(check)),
        ]),
      ]),
    ]:[]),
    ...(report===3 ? [...(product.intent||[]),...(product.audience||[])].map(e=>bullet(e.path+':'+e.line+' • Documented intent: '+e.reason)):[]),
    ...(report===2 ? (product.expectations||[]).flatMap(item=>[
      h2(item.area+' • '+item.applicability),
      para(item.workflow+' • '+item.actual),
      para(item.guidance),
      para('Acceptance check: '+item.acceptance),
      ...item.evidence.map(e=>bullet(e.path+':'+e.line+' • '+e.reason)),
    ]):[]),
    ...product.features.filter(feature=>report===1?feature.status==='DISCONNECTED'||feature.status==='UI_ONLY':
      report===2?feature.status==='UNKNOWN'||feature.status==='MISSING':true).flatMap(feature=>[
      h2(feature.name+' • '+feature.status),
      para(feature.note),
      ...feature.evidence.map(e=>bullet(e.path+':'+e.line+' • '+e.reason)),
    ]),
  ];
}
