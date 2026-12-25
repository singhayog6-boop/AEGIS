import crypto from 'node:crypto';
import type {
  EvidenceRecord,
  FindingConfidence,
  FindingRecord,
  FindingSeverity,
} from '../../shared/contracts.ts';
import type { ArchitectureBuildResult } from './architectureMapper.ts';
import { calibrateConfidence } from './confidenceCalibration.ts';
import { analyzeCrossFileTaint } from './crossFileTaint.ts';
import { findingFingerprint } from './findingFingerprint.ts';
import { groupKeyFor, taintGroupKey } from './findingGrouping.ts';
import { matchRulePack, type RuleDefinition } from './rulePacks.ts';
import type { ParsedFileAnalysis } from './fileIntelligence.ts';
import { isTestOrFixturePath } from './fileTypes.ts';
import type { ProjectDetectionSummary } from './frameworkDetector.ts';

export interface InvestigationOutput {
  findings: FindingRecord[];
  evidence: EvidenceRecord[];
}

export function investigateExistingIssues(
  runId: string,
  snapshotId: string,
  files: ParsedFileAnalysis[],
  arch: ArchitectureBuildResult,
  detection: ProjectDetectionSummary,
  projectRules: RuleDefinition[] = [],
): InvestigationOutput {
  const meaningful = files.filter((f) => !f.excluded);
  const fileMap = new Map(meaningful.map((f) => [f.relativePath, f]));

  const evidence: EvidenceRecord[] = [];
  const findings: FindingRecord[] = [];
  const dedupKeys = new Set<string>();

  const createEvidence = (
    filePath: string,
    startLine: number,
    endLine: number,
    evidenceType: EvidenceRecord['evidenceType'],
    fallbackExcerpt: string,
  ): string | null => {
    const file = fileMap.get(filePath);
    if (!file) return null;
    const clampedStart = Math.max(1, Math.min(startLine, Math.max(1, file.lineCount)));
    const clampedEnd = Math.max(clampedStart, Math.min(endLine, Math.max(1, file.lineCount)));

    let excerpt = fallbackExcerpt;
    if (file.rawRedactedContent) {
      const lines = file.rawRedactedContent.split(/\r?\n/);
      const slice = lines.slice(clampedStart - 1, clampedEnd);
      if (slice.length > 0) {
        excerpt = slice.join('\n').slice(0, 600);
      }
    }

    const hash = crypto
      .createHash('sha1')
      .update(`${snapshotId}:${filePath}:${clampedStart}:${clampedEnd}:${excerpt}`)
      .digest('hex')
      .slice(0, 12);
    const id = `EV-${hash.toUpperCase()}`;
    if (!evidence.some((e) => e.id === id)) {
      evidence.push({
        id,
        snapshotId,
        filePath,
        startLine: clampedStart,
        endLine: clampedEnd,
        excerpt,
        evidenceType,
        hash,
      });
    }
    return id;
  };

  let seq = 1;
  const addFinding = (params: {
    dedupKey: string;
    title: string;
    category: string;
    severity: FindingSeverity;
    confidence: FindingConfidence;
    detectionMethod: string;
    affectedFiles: string[];
    sourceRanges: Array<{ filePath: string; startLine: number; endLine: number }>;
    evidenceIds: string[];
    currentImplementation: string;
    expectedBehavior: string;
    rootCause: string;
    technicalImpact: string;
    userImpact: string;
    dependencies: string[];
    recommendedCorrection: string;
    regressionRisks: string;
    acceptanceCriteria: string[];
    verificationInstructions: string;
    groupKey?: string;
  }) => {
    if (dedupKeys.has(params.dedupKey)) return;
    // Evidence integrity check (G04): all affected files must exist in snapshot and confirmed findings require >=1 valid evidence ID
    const validFiles = params.affectedFiles.filter((fp) => fileMap.has(fp));
    if (validFiles.length === 0) return;
    params.evidenceIds=params.evidenceIds.filter(id=>evidence.some(e=>e.id===id && validFiles.includes(e.filePath) && !!e.excerpt.trim()));
    if (params.confidence === 'Confirmed' && params.evidenceIds.length === 0) {
      params.confidence = 'Suspected';
    }

    dedupKeys.add(params.dedupKey);
    const idNum = String(seq).padStart(3, '0');
    const findingId = `AEGIS-${idNum}-${runId}`;
    seq += 1;
    const calibration = calibrateConfidence({
      confidence: params.confidence,
      detectionMethod: params.detectionMethod,
      evidenceCount: params.evidenceIds.length,
      affectedFileCount: validFiles.length,
      isStaticEvidence: true,
    });

    findings.push({
      id: findingId,
      runId,
      snapshotId,
      title: params.title,
      category: params.category,
      severity: params.severity,
      confidence: params.confidence,
      confidenceScore: calibration.score,
      confidenceFactors: calibration.factors,
      groupKey: params.groupKey ?? groupKeyFor(params.category, params.detectionMethod),
      fingerprint: findingFingerprint({
        rule: params.detectionMethod,
        files: validFiles,
        excerpts: params.evidenceIds.map((id) => evidence.find((item) => item.id === id)?.excerpt ?? ''),
      }),
      detectionMethod: params.detectionMethod,
      affectedFiles: validFiles,
      sourceRanges: params.sourceRanges.filter(r=>fileMap.has(r.filePath)).map(r=>{
        const max=Math.max(1,fileMap.get(r.filePath)!.lineCount);
        const startLine=Math.min(max,Math.max(1,r.startLine));
        return {...r,startLine,endLine:Math.max(startLine,Math.min(max,r.endLine))};
      }),
      evidenceIds: params.evidenceIds,
      currentImplementation: params.currentImplementation,
      expectedBehavior: params.expectedBehavior,
      rootCause: params.rootCause,
      technicalImpact: params.technicalImpact,
      userImpact: params.userImpact,
      dependencies: params.dependencies,
      recommendedCorrection: params.recommendedCorrection,
      implementationSequence: seq - 1,
      regressionRisks: params.regressionRisks,
      acceptanceCriteria: params.acceptanceCriteria,
      verificationInstructions: params.verificationInstructions,
      isStaticEvidence: true,
    });
  };

  // 1. Syntax / parse diagnostics from TS Compiler API or JSON parser
  for (const f of meaningful) {
    for (const err of f.syntaxErrors) {
      const evId = createEvidence(f.relativePath, err.line, err.line + 1, 'static_ast', err.message);
      addFinding({
        dedupKey: `syntax:${f.relativePath}:${err.line}:${err.message}`,
        title: `Syntax error in ${f.relativePath} (line ${err.line})`,
        category: 'Syntax & Build Integrity',
        severity: 'Critical',
        confidence: f.extension==='.py'?'Suspected':'Confirmed',
        detectionMethod: f.extension==='.py'?'Lezer Python grammar':f.extension === '.json' ? 'Deterministic JSON Parser' : 'esbuild Syntax Parser',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: err.line, endLine: err.line + 1 }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `Parser reported: ${err.message} at line ${err.line}, column ${err.column}.`,
        expectedBehavior: 'Source file must parse cleanly without syntax errors.',
        rootCause: 'Invalid syntax token or malformed structure in source file.',
        technicalImpact: 'Prevents compilation, bundling, or runtime loading of this module.',
        userImpact: 'Application build or affected feature fails to load.',
        dependencies: [],
        recommendedCorrection: `Inspect ${f.relativePath} around line ${err.line} and resolve the syntax error reported by the parser.`,
        regressionRisks: 'Low when fixing malformed syntax; verify surrounding scope behavior after correction.',
        acceptanceCriteria: [`${f.relativePath} parses with zero syntax diagnostics.`],
        verificationInstructions: 'Run the project compiler/linter (e.g., tsc --noEmit or JSON validation) and confirm zero parse errors.',
      });
    }
  }

  // 2. Hardcoded secrets / credential exposure
  for (const f of meaningful) {
    for (const match of f.secretMatches.slice(0, 3)) {
      const evId = createEvidence(f.relativePath, match.line, match.line, 'pattern_match', match.previewRedacted);
      addFinding({
        dedupKey: `secret:${f.relativePath}:${match.line}:${match.type}`,
        title: `Exposed ${match.type} in ${f.relativePath}`,
        category: 'Security & Secret Hygiene',
        severity: 'Critical',
        confidence: 'Confirmed',
        detectionMethod: 'Deterministic Secret Pattern Scanner',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: match.line, endLine: match.line }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `Detected credential pattern (${match.type}) at line ${match.line}: ${match.previewRedacted}`,
        expectedBehavior: 'Secrets, API keys, passwords, and connection credentials must be supplied via runtime environment variables and excluded from source.',
        rootCause: 'Sensitive credential literal committed directly inside repository file.',
        technicalImpact: 'Any user or tool with repository/bundle access can extract and abuse the credential.',
        userImpact: 'Account compromise, unauthorized API billing, or data breach.',
        dependencies: [],
        recommendedCorrection: `Remove the literal credential from ${f.relativePath}:${match.line}, rotate the compromised credential, and reference process.env / server-side secrets instead.`,
        regressionRisks: 'Runtime failure if environment variable is not configured in deployment.',
        acceptanceCriteria: [
          `No credential literals remain in ${f.relativePath}.`,
          'Configuration reads from environment secrets with startup validation.',
        ],
        verificationInstructions: 'Re-run secret scanning across the snapshot and verify runtime reads from environment configuration.',
      });
    }
  }

  // 3. Broken relative imports & missing HTML assets/stylesheets
  for (const broken of arch.brokenImports) {
    const f = fileMap.get(broken.sourcePath);
    if (!f) continue;
    const lineNum = findLineContaining(f.rawRedactedContent, broken.specifier) || 1;
    const evId = createEvidence(broken.sourcePath, lineNum, lineNum, 'dependency_graph', broken.reason);
    const isStyleOrAsset = /\.(css|scss|png|jpg|jpeg|svg|ico)$/i.test(broken.specifier);
    addFinding({
      dedupKey: `broken_import:${broken.sourcePath}:${broken.specifier}`,
      title: `${isStyleOrAsset ? 'Missing asset or stylesheet' : 'Unresolved module import'}: ${broken.specifier}`,
      category: 'Imports & Asset Integrity',
      severity: 'High',
      confidence: f.rawRedactedContent?.includes(broken.specifier) && !/[$*{]/.test(broken.specifier) && /\.[cm]?[jt]sx?$/.test(broken.specifier) ? 'Confirmed':'Suspected',
      detectionMethod: 'Deterministic Dependency Resolver',
      affectedFiles: [broken.sourcePath],
      sourceRanges: [{ filePath: broken.sourcePath, startLine: lineNum, endLine: lineNum }],
      evidenceIds: evId ? [evId] : [],
      currentImplementation: `${broken.sourcePath}:${lineNum} references "${broken.specifier}", which the local resolver could not match.`,
      expectedBehavior: 'All local module imports and asset/stylesheet references resolve to existing files in the repository.',
      rootCause: broken.reason,
      technicalImpact: 'Module bundling or asset loading fails with 404 or module-not-found errors.',
      userImpact: 'Broken UI styles, missing images, or non-functional page scripts.',
      dependencies: [],
      recommendedCorrection: `Inspect ${broken.sourcePath} line ${lineNum}; either restore the missing target file or correct the relative path "${broken.specifier}".`,
      regressionRisks: 'Verify downstream consumers if the target file was intentionally renamed.',
      acceptanceCriteria: [`Import "${broken.specifier}" resolves cleanly to a valid file in the project.`],
      verificationInstructions: 'Run the project build (e.g., vite build / tsc) and verify zero unresolved import warnings or 404s.',
    });
  }

  // Compare explicit ES module bindings only when both syntax trees are complete.
  const bySource=new Map<string,typeof arch.edges>();
  for(const e of arch.edges){
    const group=bySource.get(e.sourcePath)||[];
    group.push(e);bySource.set(e.sourcePath,group);
  }
  for(const caller of meaningful){
    if(caller.syntaxErrors.length)continue;
    for(const use of caller.namedImports||[]){
      const edge=bySource.get(caller.relativePath)?.find(e=>e.certainty==='Confirmed' && e.evidenceRef?.endsWith('imports "'+use.specifier+'"'));
      const target=edge && fileMap.get(edge.targetPath);
      if(!target?.exports.length || target.reexportsAll || target.syntaxErrors.length || !target.parserNote?.includes('Babel') ||
        target.exports.includes(use.name) || /module\.exports|exports\[|exports\./.test(target.rawRedactedContent||''))continue;
      const from=caller.relativePath,to=target.relativePath;
      const anchor=findLineContaining(target.rawRedactedContent,'export')||1;
      const ids=[createEvidence(from,use.line,use.line,'dependency_graph',use.name),createEvidence(to,anchor,anchor,'dependency_graph',to)].filter((id):id is string=>!!id);
      addFinding({dedupKey:'binding:'+from+':'+to+':'+use.name,title:'Check named import '+use.name,
        category:'Imports & Asset Integrity',severity:'High',confidence:'Probable',detectionMethod:'Babel import and export comparison',
        affectedFiles:[from,to],sourceRanges:[{filePath:from,startLine:use.line,endLine:use.line},{filePath:to,startLine:anchor,endLine:anchor}],evidenceIds:ids,
        currentImplementation:from+' requests '+use.name+' from '+to+'. Static exports include '+target.exports.join(', '),
        expectedBehavior:'The imported binding resolves through the declared public interface.',
        rootCause:'A rename or an omitted re-export may have left a stale consumer.',
        technicalImpact:'Linking may fail.',userImpact:'The consuming feature may not load.',dependencies:[to],
        recommendedCorrection:'Inspect '+to+' for the intended public name and update '+from+' or its export contract.',
        regressionRisks:'Changing a public name can break other imports.',acceptanceCriteria:['The project resolver binds '+use.name+' or its replacement.'],
        verificationInstructions:'Check compiler path mappings and generated exports before editing. Verify the consumer with the existing type check.'});
    }
  }

  // 4. Disconnected frontend API calls
  for (const disc of arch.disconnectedApiCalls) {
    const evId = createEvidence(disc.sourcePath, disc.line, disc.line, 'dependency_graph', `Calls ${disc.target}`);
    addFinding({
      dedupKey: `disc_api:${disc.sourcePath}:${disc.target}`,
      title: `Potentially disconnected API call to ${disc.target}`,
      category: 'Architecture & API Contracts',
      severity: 'Medium',
      confidence: 'Probable',
      detectionMethod: 'Cross-Layer Route & API Call Graph',
      affectedFiles: [disc.sourcePath],
      sourceRanges: [{ filePath: disc.sourcePath, startLine: disc.line, endLine: disc.line }],
      evidenceIds: evId ? [evId] : [],
      currentImplementation: `${disc.sourcePath}:${disc.line} invokes "${disc.target}", but no matching backend route handler was statically identified in this snapshot.`,
      expectedBehavior: 'Every frontend API call maps to a corresponding implemented backend route or documented external proxy.',
      rootCause: 'Backend route may be missing, mounted under a different prefix, or dynamically constructed.',
      technicalImpact: 'API requests may return 404 Not Found at runtime if no matching handler exists.',
      userImpact: 'Triggered UI action fails to load or persist data.',
      dependencies: [],
      recommendedCorrection: `Verify whether "${disc.target}" is mounted via router prefix or missing from backend routes; align frontend URL and backend route contract.`,
      regressionRisks: 'Changing route paths may break other callers if not updated together.',
      acceptanceCriteria: [`Route "${disc.target}" is either implemented on the backend or matched to its actual router prefix.`],
      verificationInstructions: 'Inspect backend router mounting and execute an integration request against the endpoint.',
    });
  }

  // 5. Circular dependencies
  for (const cycle of arch.circularDependencies) {
    const firstFile = cycle[0];
    const evId = createEvidence(firstFile, 1, 15, 'dependency_graph', `Cycle: ${cycle.join(' -> ')}`);
    addFinding({
      dedupKey: `cycle:${[...cycle].sort().join('>')}`,
      title: `Circular module dependency (${cycle.length - 1} modules)`,
      category: 'Architecture & Modularity',
      severity: 'Medium',
      confidence: 'Confirmed',
      detectionMethod: 'Deterministic Dependency Cycle Detector',
      affectedFiles: Array.from(new Set(cycle)),
      sourceRanges: [{ filePath: firstFile, startLine: 1, endLine: 10 }],
      evidenceIds: evId ? [evId] : [],
      currentImplementation: `Import cycle detected: ${cycle.join(' -> ')}`,
      expectedBehavior: 'Module dependency graph should be acyclic (DAG) with shared contracts extracted into neutral modules.',
      rootCause: 'Mutual imports between peer modules without extracting shared types or helper functions.',
      technicalImpact: 'Can cause undefined exports during module initialization and complicates refactoring/testing.',
      userImpact: 'Risk of subtle initialization-order runtime failures.',
      dependencies: [],
      recommendedCorrection: 'Extract shared types/utilities referenced by both modules into a separate shared module so imports flow in one direction.',
      regressionRisks: 'Update all import paths across participating modules.',
      acceptanceCriteria: ['Dependency graph cycle check reports zero circular edges among these modules.'],
      verificationInstructions: 'Re-run dependency graph analysis or madge/bundler circular check after refactoring.',
    });
  }

  // 6. Unsafe security patterns (eval, dangerouslySetInnerHTML, SQL template interpolation)
  for (const f of meaningful) {
    for (const pat of f.unsafePatterns) {
      const evId = createEvidence(f.relativePath, pat.line, pat.line, 'static_ast', pat.detail);
      addFinding({
        dedupKey: `unsafe:${f.relativePath}:${pat.line}:${pat.kind}`,
        title: `${pat.kind} in ${f.relativePath}`,
        category: 'Security Weaknesses',
        severity: pat.kind.includes('SQL') || pat.kind.includes('eval') ? 'High' : 'Medium',
        confidence: 'Suspected',
        detectionMethod: 'Deterministic TS/JS Pattern Check',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: pat.line, endLine: pat.line }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `${pat.kind} detected at ${f.relativePath}:${pat.line}. ${pat.detail}`,
        expectedBehavior: 'Use parameterized SQL queries, safe React/DOM bindings, and avoid dynamic code evaluation.',
        rootCause: 'Direct interpolation or unsafe sink used without parameterization or sanitization.',
        technicalImpact: 'Increases injection vulnerability surface (XSS, SQL injection, or arbitrary code execution).',
        userImpact: 'Potential unauthorized data exposure or client-side script execution.',
        dependencies: [],
        recommendedCorrection: `Replace ${pat.kind} in ${f.relativePath}:${pat.line} with parameterized queries or safe declarative rendering.`,
        regressionRisks: 'Ensure query outputs or formatted markup render identically with safe bindings.',
        acceptanceCriteria: [`Unsafe sink (${pat.kind}) is eliminated or protected with strict sanitization/parameterization.`],
        verificationInstructions: 'Inspect updated AST and add negative security test with crafted payload input.',
      });
    }
  }

  // 7. Empty catch blocks / unhandled errors
  for (const f of meaningful) {
    for (const ec of f.emptyCatches.slice(0, 3)) {
      const evId = createEvidence(f.relativePath, ec.line, ec.line + 2, 'static_ast', 'Empty catch block swallows errors');
      addFinding({
        dedupKey: `empty_catch:${f.relativePath}:${ec.line}`,
        title: `Swallowed exception in empty catch block (${f.relativePath}:${ec.line})`,
        category: 'Reliability & Error Handling',
        severity: 'Medium',
        confidence: 'Suspected',
        detectionMethod: 'Static source pattern',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: ec.line, endLine: ec.line + 1 }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `Empty catch clause at ${f.relativePath}:${ec.line} catches exceptions without logging, recovery, or propagation.`,
        expectedBehavior: 'Errors should be logged with context, translated into user-facing error state, or rethrown.',
        rootCause: 'Catch block left empty during rapid development.',
        technicalImpact: 'Masks failures during debugging and allows corrupted or partial state to continue silently.',
        userImpact: 'Operations may fail silently without clear feedback.',
        dependencies: [],
        recommendedCorrection: `Handle or propagate the caught error at ${f.relativePath}:${ec.line} with structured logging and explicit failure handling.`,
        regressionRisks: 'Ensure expected non-fatal fallback paths still degrade gracefully.',
        acceptanceCriteria: ['No empty catch blocks silently discard exceptions.'],
        verificationInstructions: 'Trigger failure condition in unit test and confirm structured error propagation.',
      });
    }
  }

  // 8. Incomplete functions / stub implementations
  for (const f of meaningful) {
    for (const stub of f.stubFunctions.slice(0, 3)) {
      const evId = createEvidence(f.relativePath, stub.line, stub.line + 2, 'static_ast', `Stub/empty function: ${stub.name}`);
      addFinding({
        dedupKey: `stub:${f.relativePath}:${stub.name}:${stub.line}`,
        title: `Incomplete or empty function "${stub.name}" in ${f.relativePath}`,
        category: 'Incomplete Implementation',
        severity: 'Medium',
        confidence: 'Suspected',
        detectionMethod: 'Static source pattern',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: stub.line, endLine: stub.line + 2 }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `Function "${stub.name}" at line ${stub.line} has an empty body or throws a not-implemented placeholder.`,
        expectedBehavior: 'Production functions must implement their documented contract or be removed if obsolete.',
        rootCause: 'Placeholder stub left unimplemented.',
        technicalImpact: 'Callers invoking this function receive undefined behavior or runtime not-implemented exceptions.',
        userImpact: 'Feature tied to this function does not work.',
        dependencies: [],
        recommendedCorrection: `Inspect callers of "${stub.name}" in ${f.relativePath} and implement the intended behavior or remove unused stub after verifying no runtime references exist.`,
        regressionRisks: 'Check all callers and tests referencing this symbol.',
        acceptanceCriteria: [`"${stub.name}" either implements complete behavior with tests or is cleanly removed.`],
        verificationInstructions: 'Verify via unit tests covering the implemented function.',
      });
    }
  }

  // 9. Oversized modules (> 450 lines)
  for (const f of meaningful) {
    if (f.lineCount > 450 && (f.category === 'Frontend source' || f.category === 'Backend source' || f.category === 'Shared source')) {
      const evId = createEvidence(f.relativePath, 1, 5, 'static_ast', `File has ${f.lineCount} lines`);
      addFinding({
        dedupKey: `oversized:${f.relativePath}`,
        title: `Oversized module (${f.lineCount} lines): ${f.relativePath}`,
        category: 'Maintainability & Modularity',
        severity: 'Low',
        confidence: 'Suspected',
        detectionMethod: 'Static source pattern',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: 1, endLine: Math.min(20, f.lineCount) }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `${f.relativePath} spans ${f.lineCount} lines (${f.functions.length} functions, ${f.components.length} components).`,
        expectedBehavior: 'Source modules should keep cohesive single responsibilities (typically under 300–400 lines) for maintainability.',
        rootCause: 'Multiple UI sections, business rules, or handlers accumulated in a single file.',
        technicalImpact: 'Increases cognitive load, merge conflicts, and test coupling.',
        userImpact: 'Indirect: slower defect fixes and higher regression risk during updates.',
        dependencies: [],
        recommendedCorrection: `Split cohesive sub-responsibilities in ${f.relativePath} into focused modules while keeping public exports intact.`,
        regressionRisks: 'Update relative imports cleanly and verify build.',
        acceptanceCriteria: ['Cohesive sub-responsibilities extracted without breaking existing imports or tests.'],
        verificationInstructions: 'Verify module resolution and existing tests pass after modularization.',
      });
    }
  }

  // 10. Potentially unused source modules (G03: conservative dead-code confidence handling!)
  for (const f of meaningful) {
    if (f.category !== 'Frontend source' && f.category !== 'Backend source' && f.category !== 'Shared source') continue;
    const base = f.relativePath.split('/').pop()?.toLowerCase() || '';
    const isLikelyEntrypoint =
      /^(index|main|app|server|vite\.config|next\.config|layout|page|route)\.[jt]sx?$/.test(base) ||
      f.relativePath.includes('/pages/') ||
      f.relativePath.includes('/app/') ||
      f.relativePath.includes('/routes/') ||
      f.routes.length > 0 ||
      f.dynamicImports.length > 0;

    if (isLikelyEntrypoint || /(^|\/)(pages|app|routes|plugins|commands|extensions|public)\//i.test(f.relativePath) ||
        meaningful.some(m=>m.relativePath.endsWith('package.json') && m.rawRedactedContent?.includes(f.relativePath))) continue;

    const incoming = arch.incomingReferencesByFile.get(f.relativePath) || [];
    const hasIncomingOrDynamic =
      incoming.length > 0 ||
      meaningful.some((other) => other.dynamicImports.some((d) => d.includes(base.replace(/\.[^.]+$/, ''))));

    if (!hasIncomingOrDynamic && f.exports.length > 0) {
      const evId = createEvidence(f.relativePath, 1, Math.min(10, f.lineCount), 'dependency_graph', `0 static incoming imports found; exports: ${f.exports.slice(0, 4).join(', ')}`);
      addFinding({
        dedupKey: `unused_module:${f.relativePath}`,
        title: `Potentially unused source module: ${f.relativePath}`,
        category: 'Code Hygiene & Dead Code',
        severity: 'Informational',
        confidence: 'Suspected',
        detectionMethod: 'Static Incoming Reference Graph (Conservative)',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: 1, endLine: Math.min(10, f.lineCount) }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `${f.relativePath} exports [${f.exports.slice(0, 5).join(', ')}] but has zero static incoming imports in the snapshot graph.`,
        expectedBehavior: 'Source modules should either be actively referenced, registered by framework conventions, or removed if genuinely obsolete.',
        rootCause: 'No static import edge points to this file (may still be loaded via dynamic import, reflection, CLI script, or config).',
        technicalImpact: 'Potentially increases bundle/maintenance surface if orphaned.',
        userImpact: 'None directly unless orphaned code confuses maintainers.',
        dependencies: [],
        recommendedCorrection: `Verify runtime registration, dynamic imports, package scripts, and framework conventions before removing or archiving ${f.relativePath}.`,
        regressionRisks: 'Deleting dynamically loaded modules breaks runtime execution.',
        acceptanceCriteria: ['Runtime usage verified; file is either wired, documented as an entrypoint, or safely removed.'],
        verificationInstructions: 'Search entire repo including configs/scripts for filename references and run full build + test suite.',
      });
    }
  }

  // 11. Unused dependencies in root package.json (conservative)
  if (detection.manifests.length > 0) {
    const rootPkg = detection.manifests[0];
    const allImportedPkgs = new Set<string>();
    const allScriptsText = Object.values(rootPkg.scripts).join(' ');
    for (const f of meaningful) {
      for (const imp of f.imports) {
        if (!imp.startsWith('.') && !imp.startsWith('/') && !imp.startsWith('@/')) {
          const pkgName = imp.startsWith('@')
            ? imp.split('/').slice(0, 2).join('/')
            : imp.split('/')[0];
          allImportedPkgs.add(pkgName);
        }
      }
      if (f.category === 'Configuration' && f.rawRedactedContent) {
        for (const depName of Object.keys(rootPkg.dependencies)) {
          if (f.rawRedactedContent.includes(depName)) {
            allImportedPkgs.add(depName);
          }
        }
      }
    }

    for (const depName of Object.keys(rootPkg.dependencies)) {
      if (
        !allImportedPkgs.has(depName) &&
        !allScriptsText.includes(depName) &&
        !['react-dom', 'dotenv'].includes(depName)
      ) {
        const pkgFile = meaningful.find((m) => m.relativePath === 'package.json');
        if (pkgFile) {
          const ln = findLineContaining(pkgFile.rawRedactedContent, `"${depName}"`) || 1;
          const evId = createEvidence('package.json', ln, ln, 'config_manifest', `Dependency "${depName}" declared in package.json`);
          addFinding({
            dedupKey: `unused_dep:${depName}`,
            title: `Potentially unused runtime dependency: ${depName}`,
            category: 'Dependency Hygiene',
            severity: 'Low',
            confidence: 'Suspected',
            detectionMethod: 'Manifest vs Import Graph Comparison',
            affectedFiles: ['package.json'],
            sourceRanges: [{ filePath: 'package.json', startLine: ln, endLine: ln }],
            evidenceIds: evId ? [evId] : [],
            currentImplementation: `"${depName}" is listed in package.json dependencies, but no direct import or script reference was found in parsed files.`,
            expectedBehavior: 'Runtime dependencies should only include packages actively required by the application.',
            rootCause: 'Dependency may be leftover from earlier prototyping, or loaded implicitly by a peer plugin.',
            technicalImpact: 'Increases install size and security audit surface.',
            userImpact: 'None directly unless bundled unnecessarily.',
            dependencies: [],
            recommendedCorrection: `Confirm whether "${depName}" is required as a peer/plugin dependency (e.g., CSS/CLI plugin) before uninstalling it.`,
            regressionRisks: 'Removing an implicit peer dependency may break build plugins at runtime.',
            acceptanceCriteria: ['Dependency usage confirmed or uninstalled cleanly with passing build/tests.'],
            verificationInstructions: 'Search config files for plugin names and verify npm run build + tests after removal.',
          });
        }
      }
    }
  }

  // 12. Duplicate non-trivial code blocks across meaningful source files (G01)
  const codeFiles = meaningful.filter((f) =>
    ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py'].includes(f.extension) &&
    !/\.d\.ts$/i.test(f.relativePath) &&
    Boolean(f.rawRedactedContent),
  );
  interface WindowLoc {
    filePath: string;
    startLine: number;
    endLine: number;
  }
  const blockHashes = new Map<string, WindowLoc[]>();
  for (const f of codeFiles) {
    const rawLines = (f.rawRedactedContent || '').split(/\r?\n/);
    if (rawLines.length < 8) continue;
    for (let i = 0; i <= rawLines.length - 6; i++) {
      const slice = rawLines.slice(i, i + 6);
      const norm = slice
        .map((ln) => ln.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim())
        .filter((ln) => ln.length > 0 && !ln.startsWith('import ') && !ln.startsWith('*') && ln !== '{' && ln !== '}');
      if (norm.length < 5) continue;
      const joined = norm.join('\n');
      if (joined.length < 160) continue;
      const sig = crypto.createHash('sha1').update(joined).digest('hex');
      const locs = blockHashes.get(sig) || [];
      locs.push({ filePath: f.relativePath, startLine: i + 1, endLine: i + 6 });
      blockHashes.set(sig, locs);
    }
  }

  const reportedDupKeys = new Set<string>();
  let dupFindingsAdded = 0;
  for (const locs of blockHashes.values()) {
    if (dupFindingsAdded >= 5) break;
    // Keep distinct non-overlapping locations
    const distinct: WindowLoc[] = [];
    for (const loc of locs) {
      const overlaps = distinct.some(
        (d) => d.filePath === loc.filePath && Math.abs(d.startLine - loc.startLine) < 8,
      );
      if (!overlaps) distinct.push(loc);
    }
    if (distinct.length < 2) continue;

    const pairKey = distinct
      .slice(0, 2)
      .map((d) => `${d.filePath}:${Math.floor(d.startLine / 10)}`)
      .sort()
      .join('|');
    if (reportedDupKeys.has(pairKey)) continue;
    reportedDupKeys.add(pairKey);

    const a = distinct[0];
    const b = distinct[1];
    const evA = createEvidence(a.filePath, a.startLine, a.endLine, 'static_ast', `Duplicate block start in ${a.filePath}`);
    const evB = createEvidence(b.filePath, b.startLine, b.endLine, 'static_ast', `Matching block in ${b.filePath}`);
    const evIds = [evA, evB].filter((x): x is string => Boolean(x));

    addFinding({
      dedupKey: `dup_code:${pairKey}`,
      title: `Duplicate logic block across ${a.filePath} and ${b.filePath}`,
      category: 'Maintainability & Code Duplication',
      severity: 'Low',
      confidence: 'Confirmed',
      detectionMethod: 'Normalized six-line source comparison',
      affectedFiles: Array.from(new Set([a.filePath, b.filePath])),
      sourceRanges: [a, b],
      evidenceIds: evIds,
      currentImplementation: `Equivalent 6+ line implementation repeated at ${a.filePath}:${a.startLine}-${a.endLine} and ${b.filePath}:${b.startLine}-${b.endLine}.`,
      expectedBehavior: 'Shared logic should be extracted into a single reusable helper or module to prevent drift.',
      rootCause: 'Code block duplicated instead of extracted into a shared utility.',
      technicalImpact: 'Bug fixes or validation updates applied to one copy may be missed in the other copy.',
      userImpact: 'Inconsistent behavior across features if copies diverge.',
      dependencies: [],
      recommendedCorrection: `Extract the shared logic from ${a.filePath}:${a.startLine}-${a.endLine} and ${b.filePath}:${b.startLine}-${b.endLine} into a shared helper with unit tests.`,
      regressionRisks: 'Ensure subtle context differences (error messages, types) are parameterized in the extracted helper.',
      acceptanceCriteria: ['Duplicated logic consolidated into one tested shared function imported by both call sites.'],
      verificationInstructions: 'Verify duplicate block no longer exists and both call sites pass behavior tests.',
    });
    dupFindingsAdded += 1;
  }

  // 13. Security configuration, CORS/JWT fallback & env template mismatches (G01)
  const envExampleFiles = meaningful.filter((f) =>
    /^\.env\.(example|sample|template)$/i.test(f.relativePath.split('/').pop() || ''),
  );
  const declaredTemplateVars = new Set<string>();
  for (const envFile of envExampleFiles) {
    for (const line of (envFile.rawRedactedContent || '').split(/\r?\n/)) {
      const m = /^([A-Z][A-Z0-9_]{1,64})\s*=/.exec(line.trim());
      if (m) declaredTemplateVars.add(m[1]);
    }
  }

  const runtimeBuiltinEnv = new Set([
    'NODE_ENV', 'PORT', 'HOST', 'PWD', 'HOME', 'PATH', 'CI', 'TZ', 'DEBUG',
    'DISABLE_HMR', 'APP_URL', 'NPM_PACKAGE_VERSION', 'TERM',
    // Supplied by the OS or the test runner, not application configuration.
    'LOCALAPPDATA', 'APPDATA', 'USERPROFILE', 'USERNAME', 'TEMP', 'TMP',
    'SystemRoot', 'ProgramFiles', 'VITEST',
  ]);
  const missingEnvReported = new Set<string>();

  for (const f of meaningful) {
    if (!f.rawRedactedContent) continue;
    const text = f.rawRedactedContent;

    // 13a. Permissive wildcard CORS combined with credentials. Test fixtures
    // intentionally contain insecure snippets and are not production config.
    const corsMatch = isTestOrFixturePath(f.relativePath)
      ? null
      : /(?:origin\s*:\s*['"]\*['"][\s\S]{0,120}?credentials\s*:\s*true|credentials\s*:\s*true[\s\S]{0,120}?origin\s*:\s*['"]\*['"])/i.exec(text);
    if (corsMatch) {
      const ln = offsetToLine(text, corsMatch.index);
      const evId = createEvidence(f.relativePath, ln, ln + 2, 'pattern_match', 'Wildcard CORS origin combined with credentials: true');
      addFinding({
        dedupKey: `cors_creds:${f.relativePath}:${ln}`,
        title: `Insecure wildcard CORS with credentials enabled in ${f.relativePath}`,
        category: 'Configuration & Auth Security',
        severity: 'High',
        confidence: 'Confirmed',
        detectionMethod: 'Deterministic Configuration & Header Security Check',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: ln, endLine: ln + 1 }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `CORS configuration at ${f.relativePath}:${ln} specifies wildcard origin '*' alongside credentials: true.`,
        expectedBehavior: 'Credentialed CORS requests must restrict allowed origins to an explicit allowlist.',
        rootCause: 'Overly permissive development CORS settings retained in server configuration.',
        technicalImpact: 'Browsers reject or risk exposing credentialed cross-origin responses depending on header reflection.',
        userImpact: 'Session security weakening or broken authenticated cross-origin API calls.',
        dependencies: [],
        recommendedCorrection: `Replace wildcard origin '*' in ${f.relativePath}:${ln} with an environment-driven explicit origin allowlist.`,
        regressionRisks: 'Verify legitimate frontend origins are included in the allowlist.',
        acceptanceCriteria: ['CORS origin validated against an explicit allowlist when credentials are enabled.'],
        verificationInstructions: 'Send preflight and credentialed requests from allowed and disallowed origins to verify enforcement.',
      });
    }

    // 13b. Enumerate literal secret fallbacks found in the JavaScript syntax tree.
    for (const {name:envName,line:ln,operator} of f.secretFallbacks||[]) {
      const evId = createEvidence(f.relativePath, ln, ln, 'pattern_match', `Hardcoded fallback on ${envName}`);
      addFinding({
        dedupKey: `secret_fallback:${f.relativePath}:${envName}:${ln}`,
        title: `Hardcoded signing secret fallback for ${envName} in ${f.relativePath}`,
        category: 'Configuration & Auth Security',
        severity: 'High',
        confidence: 'Confirmed',
        detectionMethod: 'Deterministic Auth Secret Configuration Check',
        affectedFiles: [f.relativePath],
        sourceRanges: [{ filePath: f.relativePath, startLine: ln, endLine: ln }],
        evidenceIds: evId ? [evId] : [],
        currentImplementation: `${f.relativePath}:${ln} contains a literal fallback (${operator}) for process.env.${envName}.`,
        expectedBehavior: 'Cryptographic signing secrets must fail closed at startup if omitted rather than defaulting to a public literal.',
        rootCause: 'Convenience development fallback left in production auth initialization path.',
        technicalImpact: 'Fallback configuration undermines the integrity of any signing or verification operation that uses it.',
        userImpact: 'Authentication or message integrity may be weakened.',
        dependencies: [],
        recommendedCorrection: `Remove the literal fallback for ${envName} in ${f.relativePath}:${ln} and fail startup cleanly if the environment variable is unset in production.`,
        regressionRisks: 'Local developers must define the secret in their local .env file.',
        acceptanceCriteria: [`Missing ${envName} fails startup explicitly without a hardcoded signing fallback.`],
        verificationInstructions: `Unset ${envName} in a test environment and verify startup throws a configuration error.`,
      });
    }

    // 13c. Undocumented process.env variable when .env.example exists
    if (envExampleFiles.length > 0 && !isTestOrFixturePath(f.relativePath) && ['.ts', '.tsx', '.js', '.jsx', '.mjs'].includes(f.extension)) {
      const envRefRegex = /\bprocess\.env\.([A-Z][A-Z0-9_]{2,64})\b/g;
      let envMatch: RegExpExecArray | null;
      while ((envMatch = envRefRegex.exec(text)) !== null) {
        const varName = envMatch[1];
        if (
          runtimeBuiltinEnv.has(varName) ||
          declaredTemplateVars.has(varName) ||
          missingEnvReported.has(varName)
        ) {
          continue;
        }
        missingEnvReported.add(varName);
        if (missingEnvReported.size > 5) break;
        const ln = offsetToLine(text, envMatch.index);
        const evId = createEvidence(f.relativePath, ln, ln, 'config_manifest', `References process.env.${varName} missing from ${envExampleFiles[0].relativePath}`);
        addFinding({
          dedupKey: `undoc_env:${varName}`,
          title: `Environment variable ${varName} missing from ${envExampleFiles[0].relativePath}`,
          category: 'Configuration Hygiene',
          severity: 'Low',
          confidence: 'Confirmed',
          detectionMethod: 'Source process.env vs .env Template Cross-Check',
          affectedFiles: [f.relativePath, envExampleFiles[0].relativePath],
          sourceRanges: [{ filePath: f.relativePath, startLine: ln, endLine: ln }],
          evidenceIds: evId ? [evId] : [],
          currentImplementation: `${f.relativePath}:${ln} reads process.env.${varName}, which is not listed in ${envExampleFiles[0].relativePath}.`,
          expectedBehavior: 'All required/optional runtime environment variables should be documented in the project .env template (without secret values).',
          rootCause: 'Environment variable added in application code without updating the deployment template.',
          technicalImpact: 'Deployments configured from the template may omit this variable and misbehave at runtime.',
          userImpact: 'Misconfigured runtime features on fresh deployments.',
          dependencies: [],
          recommendedCorrection: `Document ${varName} with a placeholder value in ${envExampleFiles[0].relativePath}.`,
          regressionRisks: 'None when adding documentation-only placeholder entry.',
          acceptanceCriteria: [`${varName} is documented in ${envExampleFiles[0].relativePath}.`],
          verificationInstructions: 'Verify clean deployment checklist matches all process.env references.',
        });
      }
    }
  }

  // 14. Cross-file taint-lite: request input reaching a dangerous sink through
  // one or more imported modules. Name-based, so every result is Suspected.
  for (const chain of analyzeCrossFileTaint(meaningful)) {
    const evidenceIds: string[] = [];
    const sourceRanges: Array<{ filePath: string; startLine: number; endLine: number }> = [];
    for (const step of chain.steps) {
      sourceRanges.push({ filePath: step.filePath, startLine: step.line, endLine: step.line });
      const evId = createEvidence(step.filePath, step.line, step.line, 'dependency_graph', step.detail);
      if (evId) evidenceIds.push(evId);
    }
    addFinding({
      dedupKey: `taint:${chain.sourceFile}:${chain.sourceLine}:${chain.sinkFile}:${chain.sinkLine}:${chain.sinkKind}`,
      title: `Suspected cross-file taint: request input reaches ${chain.sinkKind} in ${chain.sinkFile}`,
      category: 'Security',
      severity: 'High',
      confidence: 'Suspected',
      detectionMethod: 'Deterministic Cross-File Taint-Lite Pass',
      affectedFiles: Array.from(new Set(chain.steps.map((step) => step.filePath))),
      sourceRanges,
      evidenceIds,
      currentImplementation: `Request input at ${chain.sourceFile}:${chain.sourceLine} flows to ${chain.sinkKind} at ${chain.sinkFile}:${chain.sinkLine} across ${chain.hop} module hop(s): ${chain.steps.map((step) => `${step.filePath}:${step.line}`).join(' -> ')}.`,
      expectedBehavior: 'Request input must be validated or bound as a parameter before reaching a dangerous sink.',
      rootCause: 'A request-controlled value crosses module boundaries into a sink without an observed validator.',
      technicalImpact: `Suspected ${chain.sinkKind.toLowerCase()} with attacker-influenced data.`,
      userImpact: 'A confirmed exploit could compromise data integrity or execute unwanted operations.',
      dependencies: [],
      recommendedCorrection: 'Validate the value next to its source (allowlist or typed parse) and use parameterized APIs at the sink.',
      regressionRisks: 'Tightening validation may reject previously accepted inputs; add tests for legitimate values.',
      acceptanceCriteria: [
        'The value is validated or parameterized so the sink no longer receives raw request input.',
        'A regression test covers the rejected malformed input.',
      ],
      verificationInstructions: 'Trace the reported path, send a malicious value through the route, and verify it is rejected or bound.',
      groupKey: taintGroupKey(chain.sinkFile, chain.sinkLine, chain.sinkKind),
    });
  }

  // 15. Project rule pack: declarative regex rules stored per project. Text is
  // data, never executed; every match is attributed to its rule id.
  for (const match of matchRulePack(meaningful, projectRules)) {
    const evId = createEvidence(match.filePath, match.line, match.line, 'pattern_match', match.excerpt);
    addFinding({
      dedupKey: `rulepack:${match.ruleId}:${match.filePath}:${match.line}`,
      title: `[${match.ruleId}] ${match.message} in ${match.filePath}`,
      category: 'Project Rule Pack',
      severity: match.severity,
      confidence: match.precision === 'high' ? 'Probable' : match.precision === 'medium' ? 'Suspected' : 'Inconclusive',
      detectionMethod: `Project rule pack · ${match.ruleId}`,
      affectedFiles: [match.filePath],
      sourceRanges: [{ filePath: match.filePath, startLine: match.line, endLine: match.line }],
      evidenceIds: evId ? [evId] : [],
      currentImplementation: `Line ${match.line} matches the project rule ${match.ruleId}: ${match.excerpt}`,
      expectedBehavior: 'The project rule pack marks this pattern as requiring review.',
      rootCause: `Project-defined rule ${match.ruleId} matched.`,
      technicalImpact: match.message,
      userImpact: 'Project-specific risk defined by the rule pack author.',
      dependencies: [],
      recommendedCorrection: match.remediation,
      regressionRisks: 'Confirm the match is not an intended pattern before changing it.',
      acceptanceCriteria: ['The pattern no longer matches, or the rule pack is updated with a documented reason.'],
      verificationInstructions: `Re-run the analysis and confirm rule ${match.ruleId} no longer reports ${match.filePath}:${match.line}.`,
    });
  }

  return { findings, evidence };
}

function offsetToLine(content: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < content.length; i++) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function findLineContaining(content: string | undefined, needle: string): number | null {
  if (!content || !needle) return null;
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(needle)) return i + 1;
  }
  return null;
}
