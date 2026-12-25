import {extractStructure} from './structure.ts';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { FileCategory } from '../../shared/contracts.ts';
import { ARCHIVE_LIMITS } from '../config.ts';
import { redactSecrets } from '../security/secretRedactor.ts';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild') as typeof import('esbuild');

import type { ParsedFileAnalysis } from './fileTypes.ts';
export type { ParsedFileAnalysis } from './fileTypes.ts';

const EXCLUDED_DIRS = [
  'node_modules/',
  '.git/',
  '.next/',
  '.nuxt/',
  '.svelte-kit/',
  'dist/',
  'build/',
  'out/',
  'coverage/',
  '.venv/',
  'venv/',
  '__pycache__/',
  'target/',
  'vendor/',
];

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.wav', '.ogg', '.mp4', '.webm', '.mov',
  '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar', '.exe', '.dll', '.so', '.dylib', '.sqlite', '.db',
]);

export function classifyFile(
  relativePath: string,
  sizeBytes: number,
  maxSingleFileBytes = ARCHIVE_LIMITS.maxSingleFileBytes,
): {
  category: FileCategory;
  confidence: 'High' | 'Medium' | 'Low';
  evidence: string;
  architecturalLayer: string;
  excluded: boolean;
  exclusionReason: string | null;
  language: string;
} {
  const lower = relativePath.toLowerCase();
  const base = path.posix.basename(lower);
  const ext = path.posix.extname(lower);
  const language = detectLanguageFromExtension(ext, base);

  // Dependency / generated directory exclusions
  for (const dir of EXCLUDED_DIRS) {
    if (lower.startsWith(dir) || lower.includes(`/${dir}`)) {
      const isDep = dir === 'node_modules/' || dir === 'vendor/' || dir === '.venv/' || dir === 'venv/';
      return {
        category: isDep ? 'Dependency' : 'Generated',
        confidence: 'High',
        evidence: `Located inside ${dir} directory`,
        architecturalLayer: isDep ? 'Dependencies' : 'Build Output',
        excluded: true,
        exclusionReason: isDep
          ? `Third-party dependency directory (${dir}) excluded from source analysis`
          : `Generated build/cache output (${dir}) excluded from source analysis`,
        language,
      };
    }
  }

  if (base === 'package-lock.json' || base === 'yarn.lock' || base === 'pnpm-lock.yaml' || base === 'bun.lock') {
    return {
      category: 'Dependency',
      confidence: 'High',
      evidence: `Lockfile ${base}`,
      architecturalLayer: 'Dependencies',
      excluded: true,
      exclusionReason: `Package lockfile (${base}) indexed in manifest metadata; excluded from line-by-line AST parsing`,
      language: 'JSON/Lockfile',
    };
  }

  if (BINARY_EXTENSIONS.has(ext)) {
    return {
      category: 'Asset',
      confidence: 'High',
      evidence: `Binary/media extension ${ext}`,
      architecturalLayer: 'Assets',
      excluded: true,
      exclusionReason: `Binary asset (${ext}) cannot be parsed as UTF-8 source`,
      language: 'Binary',
    };
  }

  if (sizeBytes > maxSingleFileBytes) {
    return {
      category: 'Unknown',
      confidence: 'Medium',
      evidence: `File size (${sizeBytes} bytes) exceeds indexing cap (${maxSingleFileBytes} bytes)`,
      architecturalLayer: 'Oversized',
      excluded: true,
      exclusionReason: `File exceeds per-file size quota (${Math.round(maxSingleFileBytes / 1024)} KB)`,
      language,
    };
  }

  // Test files
  if (
    /\.(test|spec)\.[jt]sx?$/i.test(lower) ||
    /_test\.(py|go)$/i.test(lower) ||
    /(^|\/)(tests?|__tests__|e2e|spec)\//i.test(lower)
  ) {
    return {
      category: 'Test',
      confidence: 'High',
      evidence: 'Test filename pattern or test directory',
      architecturalLayer: 'Testing',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Migrations
  if (/(^|\/)migrations?\//i.test(lower) || /^\d{3,}.*\.sql$/i.test(base)) {
    return {
      category: 'Migration',
      confidence: 'High',
      evidence: 'Located in migrations directory or numbered SQL migration',
      architecturalLayer: 'Database',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Database
  if (
    ext === '.sql' ||
    base === 'schema.prisma' ||
    /(^|\/)(db|database|prisma|drizzle|models)\//i.test(lower) ||
    /schema\.(ts|js|py)$/i.test(base)
  ) {
    return {
      category: 'Database',
      confidence: 'High',
      evidence: 'Database schema, query, or ORM directory/extension',
      architecturalLayer: 'Database',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Deployment
  if (
    base === 'dockerfile' ||
    base.startsWith('docker-compose') ||
    lower.startsWith('.github/workflows/') ||
    base === 'vercel.json' ||
    base === 'netlify.toml' ||
    base === 'fly.toml' ||
    base === 'render.yaml' ||
    base === 'procfile'
  ) {
    return {
      category: 'Deployment',
      confidence: 'High',
      evidence: `Deployment/CI manifest (${base})`,
      architecturalLayer: 'Infrastructure',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Build scripts
  if (
    /^(vite|webpack|rollup|esbuild|postcss|tailwind|babel|vitest|jest|playwright)\.config\./i.test(base) ||
    /(^|\/)scripts\//i.test(lower) ||
    base === 'makefile'
  ) {
    return {
      category: 'Build script',
      confidence: 'High',
      evidence: `Build or tooling script (${base})`,
      architecturalLayer: 'Configuration',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Documentation
  if (ext === '.md' || ext === '.mdx' || ext === '.txt' || base.startsWith('license') || /(^|\/)docs?\//i.test(lower)) {
    return {
      category: 'Documentation',
      confidence: 'High',
      evidence: `Documentation file (${ext || base})`,
      architecturalLayer: 'Documentation',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Configuration
  if (
    base === 'package.json' ||
    base.startsWith('tsconfig') ||
    base.startsWith('.env') ||
    base === 'pyproject.toml' ||
    base === 'requirements.txt' ||
    base === 'go.mod' ||
    base === 'cargo.toml' ||
    base === 'composer.json' ||
    ext === '.json' ||
    ext === '.yaml' ||
    ext === '.yml' ||
    ext === '.toml' ||
    /(^|\/)config\//i.test(lower)
  ) {
    return {
      category: 'Configuration',
      confidence: 'High',
      evidence: `Configuration or manifest file (${base})`,
      architecturalLayer: 'Configuration',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Assets (text-based like SVG)
  if (ext === '.svg' || /(^|\/)(assets|public|static|images)\//i.test(lower)) {
    return {
      category: 'Asset',
      confidence: 'Medium',
      evidence: `Asset extension or static assets directory (${relativePath})`,
      architecturalLayer: 'Assets',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Shared source
  if (/(^|\/)(shared|common|contracts|types|utils|lib)\//i.test(lower) && !/(^|\/)(src\/lib|client)\//i.test(lower)) {
    return {
      category: 'Shared source',
      confidence: 'Medium',
      evidence: `Located in shared/contracts module path (${relativePath})`,
      architecturalLayer: 'Shared',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Backend source
  if (
    /(^|\/)(server|backend|api|routes|controllers|services|middleware|jobs|workers)\//i.test(lower) ||
    /^server\.(ts|js|mjs|py)$/i.test(base) ||
    /^app\.py$/i.test(base) ||
    /^main\.(py|go|rs)$/i.test(base) ||
    ext === '.py' ||
    ext === '.go' ||
    ext === '.php' ||
    ext === '.java'
  ) {
    return {
      category: 'Backend source',
      confidence: 'Medium',
      evidence: `Backend directory/entrypoint or server language (${relativePath})`,
      architecturalLayer: inferBackendSubLayer(lower),
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  // Frontend source
  if (
    ext === '.tsx' ||
    ext === '.jsx' ||
    ext === '.vue' ||
    ext === '.svelte' ||
    ext === '.css' ||
    ext === '.scss' ||
    ext === '.html' ||
    /(^|\/)(frontend|web|client|components|pages|views|hooks|layouts|styles)\//i.test(lower)
  ) {
    return {
      category: 'Frontend source',
      confidence: 'High',
      evidence: `Frontend extension or UI source directory (${relativePath})`,
      architecturalLayer: 'Frontend',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  if (['.ts','.mts','.cts'].includes(ext) || ext === '.js' || ext === '.mjs' || ext === '.cjs') {
    return {
      category: 'Shared source',
      confidence: 'Low',
      evidence: `Generic ${ext} source file outside explicit frontend/backend folders`,
      architecturalLayer: 'Core',
      excluded: false,
      exclusionReason: null,
      language,
    };
  }

  return {
    category: 'Unknown',
    confidence: 'Low',
    evidence: `Unrecognized file pattern (${ext || base})`,
    architecturalLayer: 'Unknown',
    excluded: false,
    exclusionReason: null,
    language,
  };
}

function inferBackendSubLayer(lowerPath: string): string {
  if (/route|controller|endpoint/i.test(lowerPath)) return 'Backend Route';
  if (/service|domain|logic/i.test(lowerPath)) return 'Service';
  if (/auth|security|guard/i.test(lowerPath)) return 'Authentication';
  if (/job|queue|worker/i.test(lowerPath)) return 'Background Job';
  return 'Backend';
}

function detectLanguageFromExtension(ext: string, base: string): string {
  const map: Record<string, string> = {
    '.ts': 'TypeScript',
    '.tsx': 'TypeScript (TSX)',
    '.js': 'JavaScript',
    '.jsx': 'JavaScript (JSX)',
    '.mjs': 'JavaScript',
    '.cjs': 'JavaScript',
    '.py': 'Python',
    '.go': 'Go',
    '.rs': 'Rust',
    '.java': 'Java',
    '.php': 'PHP',
    '.cs': 'C#',
    '.html': 'HTML',
    '.css': 'CSS',
    '.scss': 'SCSS',
    '.json': 'JSON',
    '.yaml': 'YAML',
    '.yml': 'YAML',
    '.toml': 'TOML',
    '.sql': 'SQL',
    '.md': 'Markdown',
    '.vue': 'Vue',
    '.svelte': 'Svelte',
    '.svg': 'SVG',
  };
  if (map[ext]) return map[ext];
  if (base === 'dockerfile') return 'Dockerfile';
  if (base.startsWith('.env')) return 'Env';
  return 'Text';
}

export function analyzeSingleFile(
  relativePath: string,
  absolutePath: string,
  sizeBytes: number,
  sha256: string,
  maxSingleFileBytes = ARCHIVE_LIMITS.maxSingleFileBytes,
  verifiedSource?: string,
): ParsedFileAnalysis {
  const classification = classifyFile(relativePath, sizeBytes, maxSingleFileBytes);
  const ext = path.posix.extname(relativePath).toLowerCase();

  if (classification.excluded) {
    return {
      relativePath,
      extension: ext,
      language: classification.language,
      sizeBytes,
      lineCount: 0,
      sha256,
      category: classification.category,
      classificationConfidence: classification.confidence,
      classificationEvidence: classification.evidence,
      architecturalLayer: classification.architecturalLayer,
      excluded: true,
      exclusionReason: classification.exclusionReason,
      hasSecretsRedacted: false,
      secretMatches: [],
      primaryResponsibility: classification.exclusionReason || 'Excluded artifact',
      imports: [],
      exports: [],
      functions: [],
      classes: [],
      components: [],
      routes: [],
      apiCalls: [],
      databaseOps: [],
      syntaxErrors: [],
      todoMarkers: [],
      emptyCatches: [],
      stubFunctions: [],
      unsafePatterns: [],
      dynamicImports: [],
    };
  }

  let rawContent!: string;
  try {
    rawContent = verifiedSource ?? fs.readFileSync(absolutePath, 'utf8');
  } catch {
    return {
      relativePath,
      extension: ext,
      language: classification.language,
      sizeBytes,
      lineCount: 0,
      sha256,
      category: classification.category,
      classificationConfidence: 'Low',
      classificationEvidence: 'Failed to decode UTF-8 file content',
      architecturalLayer: classification.architecturalLayer,
      excluded: true,
      exclusionReason: 'File could not be read as UTF-8 text',
      hasSecretsRedacted: false,
      secretMatches: [],
      primaryResponsibility: 'Unreadable binary or non-UTF8 file',
      imports: [],
      exports: [],
      functions: [],
      classes: [],
      components: [],
      routes: [],
      apiCalls: [],
      databaseOps: [],
      syntaxErrors: [],
      todoMarkers: [],
      emptyCatches: [],
      stubFunctions: [],
      unsafePatterns: [],
      dynamicImports: [],
    };
  }

  const lines = rawContent.split(/\r?\n/);
  const redaction = redactSecrets(rawContent, relativePath);

  const result: ParsedFileAnalysis = {
    relativePath,
    extension: ext,
    language: classification.language,
    sizeBytes,
    lineCount: lines.length,
    sha256,
    category: classification.category,
    classificationConfidence: classification.confidence,
    classificationEvidence: classification.evidence,
    architecturalLayer: classification.architecturalLayer,
    excluded: false,
    exclusionReason: null,
    hasSecretsRedacted: redaction.hasSecrets,
    secretMatches: redaction.matches,
    primaryResponsibility: '',
    imports: [],
    exports: [],
    functions: [],
    classes: [],
    components: [],
    routes: [],
    apiCalls: [],
    databaseOps: [],
    syntaxErrors: [],
    todoMarkers: [],
    emptyCatches: [],
    stubFunctions: [],
    unsafePatterns: [],
    dynamicImports: [],
    rawRedactedContent: redaction.redactedText,
  };

  // Scan common markers (TODO/FIXME, unsafe patterns)
  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const todoMatch = /\b(TODO|FIXME|HACK|XXX)\b[:\s-]*(.*)/i.exec(line);
    if (todoMatch) {
      result.todoMarkers.push({
        marker: todoMatch[1].toUpperCase(),
        text: (todoMatch[2] || '').trim().slice(0, 120),
        line: lineNum,
      });
    }
  });

  if (['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts'].includes(ext)) {
    analyzeTsJsFile(relativePath, rawContent, ext, result);
  } else if (ext === '.json') {
    analyzeJsonFile(rawContent, result);
  } else if (ext === '.html') {
    analyzeHtmlFile(rawContent, result);
  } else if (ext === '.css' || ext === '.scss') {
    analyzeCssFile(rawContent, result);
  } else if (ext === '.py') {
    analyzePythonFile(rawContent, result);
  } else {
    analyzeGenericTextFile(rawContent, result);
  }

  if(/\.(?:[cm]?[jt]s|[jt]sx|py)$/.test(ext)){
    try{extractStructure(result,rawContent)}
    catch { result.parserNote='Structural parse unavailable. Pattern fallback only.' }
  }
  if (/\.(?:[cm]?[jt]s|[jt]sx)$/.test(ext) &&
      (result.category === 'Shared source' || result.category === 'Frontend source')) {
    const baseName = path.posix.basename(relativePath).toLowerCase();
    const hasPackage = (pattern:RegExp) => result.imports.some(name=>pattern.test(name));
    if (hasPackage(/^(?:express|fastify|koa|hono|node:http|node:https)(?:\/|$)/) || /(^|\/)app\/api\/.+\/route\.[jt]sx?$/i.test(relativePath)) {
      Object.assign(result,{category:'Backend source',architecturalLayer: 'Backend',classificationConfidence:'High',
        classificationEvidence:'Server runtime import or framework API handler'});
    } else if (hasPackage(/^(?:node:sqlite|better-sqlite3|sqlite3|pg|mysql2|mongoose|@prisma\/client)(?:\/|$)/) ||
        /^(?:db|database|storage)\.[cm]?[jt]s$/.test(baseName)) {
      Object.assign(result,{category:'Backend source',architecturalLayer:'Database',classificationConfidence:'Medium',
        classificationEvidence:'Database module name or dependency'});
    } else if (/^(?:config|settings|env)\.[cm]?[jt]s$/.test(baseName) && /\bprocess\.env\b/.test(rawContent)) {
      Object.assign(result,{category:'Configuration',architecturalLayer:'Configuration',classificationConfidence:'High',
        classificationEvidence:'Environment-backed configuration module'});
    } else if(result.category==='Shared source' &&
        (hasPackage(/^(?:react-dom|@angular\/platform-browser)(?:\/|$)/) ||
        /\b(?:document\.(?:getElementById|querySelector|createElement)|window\.addEventListener)\s*\(/.test(rawContent))) {
      Object.assign(result,{category:'Frontend source',architecturalLayer:'Frontend',classificationConfidence:'Medium',
        classificationEvidence:'Browser DOM or UI runtime entry point'});
    }
  }
  if(result.secretFallbacks?.length){
    // Apply AST spans from the end so earlier offsets and source lines remain stable.
    let masked=rawContent;
    for(const span of [...result.secretFallbacks].sort((a,b)=>b.from-a.from)){
      const lineBreaks=rawContent.slice(span.from,span.to).match(/\r?\n/g)?.join('')||'';
      masked=masked.slice(0,span.from)+'"[REDACTED_SECRET_FALLBACK]"'+lineBreaks+masked.slice(span.to);
    }
    result.rawRedactedContent=redactSecrets(masked,relativePath).redactedText;
    result.hasSecretsRedacted=true;
  }
  result.primaryResponsibility = buildDeterministicResponsibility(relativePath, result);
  return result;
}

function analyzeTsJsFile(
  relativePath: string,
  content: string,
  ext: string,
  result: ParsedFileAnalysis,
): void {
  const loader: 'ts' | 'tsx' | 'js' | 'jsx' =
    ext === '.tsx'
      ? 'tsx'
      : ext === '.jsx'
        ? 'jsx'
        : ['.ts','.mts','.cts'].includes(ext)
          ? 'ts'
          : 'js';

  // Real syntax validation via esbuild parser
  try {
    esbuild.transformSync(content, { loader, sourcefile: relativePath });
  } catch (err: unknown) {
    const esErr = err as {
      errors?: Array<{ text: string; location?: { line: number; column: number } | null }>;
    };
    if (Array.isArray(esErr.errors)) {
      for (const diag of esErr.errors.slice(0, 10)) {
        result.syntaxErrors.push({
          message: diag.text || 'Syntax error',
          line: diag.location?.line ?? 1,
          column: (diag.location?.column ?? 0) + 1,
        });
      }
    }
  }

  const lines = content.split(/\r?\n/);

  // Strip comments while preserving line count & positions for pattern scanning
  const strippedText = stripCommentsPreservingLines(content);
  const strippedLines = strippedText.split('\n');

  // --- Multi-line pass over full comment-stripped text ---
  // 1) Multi-line & single-line static ESM imports / re-exports:
  //    import ... from 'spec' | import 'spec' | export ... from 'spec'
  const esmFromRegex = /(?:^|\n)[ \t]*(?:import|export)\s+(?:type\s+)?[\s\S]*?\bfrom\s*['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = esmFromRegex.exec(strippedText)) !== null) {
    if (m[1]) result.imports.push(m[1]);
  }
  const sideEffectImportRegex = /(?:^|\n)[ \t]*import\s+['"]([^'"]+)['"]/g;
  while ((m = sideEffectImportRegex.exec(strippedText)) !== null) {
    if (m[1]) result.imports.push(m[1]);
  }

  // 2) CommonJS require('...') & dynamic import(...) (including multi-line arguments)
  const reqRegex = /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = reqRegex.exec(strippedText)) !== null) {
    result.imports.push(m[1]);
  }

  const dynRegex = /\bimport\(\s*(['"][^'"]+['"]|[^)]+)\s*\)/g;
  while ((m = dynRegex.exec(strippedText)) !== null) {
    const arg = m[1].trim();
    if ((arg.startsWith("'") && arg.endsWith("'")) || (arg.startsWith('"') && arg.endsWith('"'))) {
      const spec = arg.slice(1, -1);
      result.dynamicImports.push(spec);
      result.imports.push(spec);
    } else {
      result.dynamicImports.push(arg);
    }
  }

  // 3) Multi-line export { ... } blocks (excluding re-exports handled above, still collects symbol names)
  const exportBracesRegex = /\bexport\s+(?:type\s+)?\{([^}]+)\}/g;
  while ((m = exportBracesRegex.exec(strippedText)) !== null) {
    for (const part of m[1].split(',')) {
      const sym = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]?.trim();
      if (sym) result.exports.push(sym);
    }
  }

  // 4) Express / Fastify route handlers (supports multi-line chaining)
  const routeRegex = /\b(?:app|router|server|fastify|api|expressApp)\s*\.\s*(get|post|put|patch|delete|head|options)\(\s*(['"`])(\/[^'"`]*)\2/gi;
  while ((m = routeRegex.exec(strippedText)) !== null) {
    result.routes.push({
      method: m[1].toUpperCase(),
      path: m[3],
      line: offsetToLineNumber(strippedText, m.index),
    });
  }

  // 5) DB operations & SQL template interpolation (supports multi-line queries)
  const dbRegex = /\.\s*(prepare|exec|query|execute|select|insert|update|delete)\(\s*(['"`])([\s\S]{1,160}?)\2/gi;
  while ((m = dbRegex.exec(strippedText)) !== null) {
    const method = m[1];
    const quote = m[2];
    const body = m[3].replace(/\s+/g, ' ').trim();
    const lineNum = offsetToLineNumber(strippedText, m.index);
    if (quote === '`' && body.includes('${') && /\b(SELECT|INSERT|UPDATE|DELETE)\b/i.test(body)) {
      // Interpolation is safe when it only builds SQL syntax from bound '?'
      // placeholders (for example an IN (...) list built with map/join, or a
      // conditional clause). Flag only fragments that may carry values.
      const expressions = [...body.matchAll(/\$\{([^}]{1,160})\}/g)].map((hit) => hit[1].trim());
      const placeholderOnly = expressions.every((expr) =>
        /placeholder/i.test(expr) ||
        expr.includes('?') ||
        /\.map\(\s*\(\)\s*=>\s*['"]\?['"]\s*\)/.test(expr) ||
        /\.join\(/.test(expr),
      );
      if (placeholderOnly) {
        result.databaseOps.push({ operation: `${method}: ${body.slice(0, 60)}`, line: lineNum });
      } else {
        result.databaseOps.push({ operation: `${method} (interpolated template)`, line: lineNum });
        result.unsafePatterns.push({
          kind: 'Review SQL template interpolation',
          detail: `Template literal interpolation passed to ${method}(); confirm values are bound parameters, not interpolated.`,
          line: lineNum,
        });
      }
    } else {
      result.databaseOps.push({ operation: `${method}: ${body.slice(0, 60)}`, line: lineNum });
    }
  }

  // 6) Frontend fetch / axios API calls (supports multi-line calls)
  const fetchRegex = /\b(?:fetch|axios(?:\.(?:get|post|put|patch|delete))?)\(\s*(['"`])([^'"`]+)\1/gi;
  while ((m = fetchRegex.exec(strippedText)) !== null) {
    const target = m[2].includes('${') ? `${m[2].split('${')[0]}*` : m[2];
    if (target) {
      result.apiCalls.push({
        target,
        line: offsetToLineNumber(strippedText, m.index),
      });
    }
  }

  // Variables assigned from string literals that contain '?' placeholders build
  // SQL syntax only; concatenating them later is not value interpolation.
  const placeholderBuilders = new Set<string>();

  // --- Line-by-line pass for declarations, empty catches, stubs, and unsafe sinks ---
  strippedLines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    const trimmed = lineText.trim();

    // Exports
    if (/\bexport\s+default\b/.test(trimmed)) {
      result.exports.push('default');
    }
    const namedExportFn = /\bexport\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(trimmed);
    if (namedExportFn) result.exports.push(namedExportFn[1]);
    const namedExportVar = /\bexport\s+(?:const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/.exec(trimmed);
    if (namedExportVar) result.exports.push(namedExportVar[1]);

    // Function declarations & arrow component functions
    const fnDecl = /\b(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(trimmed);
    if (fnDecl) {
      const fnName = fnDecl[1];
      result.functions.push(fnName);
      if (/^[A-Z]/.test(fnName) && (ext === '.tsx' || ext === '.jsx')) {
        result.components.push(fnName);
      }
      if (/\{\s*\}\s*$/.test(trimmed) || isImmediateEmptyBlock(strippedLines, idx)) {
        result.stubFunctions.push({ name: fnName, line: lineNum });
      }
    }

    const varFn = /\b(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.exec(trimmed);
    if (varFn) {
      const varName = varFn[1];
      result.functions.push(varName);
      if (/^[A-Z]/.test(varName) && (ext === '.tsx' || ext === '.jsx')) {
        result.components.push(varName);
      }
      if (/=>\s*\{\s*\}\s*;?$/.test(trimmed) || isImmediateEmptyBlock(strippedLines, idx)) {
        result.stubFunctions.push({ name: varName, line: lineNum });
      }
    }

    // Classes
    const clsDecl = /\b(?:export\s+)?(?:default\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(trimmed);
    if (clsDecl) {
      result.classes.push(clsDecl[1]);
    }

    // Empty catch blocks (single-line or multi-line brace inspection)
    const catchMatch = /\bcatch\s*(?:\([^)]*\))?\s*\{/.exec(trimmed);
    if (catchMatch) {
      if (/\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(trimmed)) {
        result.emptyCatches.push({ line: lineNum });
      } else if (isImmediateEmptyBlock(strippedLines, idx)) {
        result.emptyCatches.push({ line: lineNum });
      }
    }

    // Stub Throw('Not implemented')
    if (/\bthrow\s+new\s+Error\(\s*['"`][^'"`]*(?:not implemented|todo|stub)/i.test(trimmed)) {
      const fnName = result.functions[result.functions.length - 1] || 'anonymous';
      result.stubFunctions.push({ name: fnName, line: lineNum });
    }

    // Unsafe patterns. Detector definitions describe patterns in string
    // literals (kind:/detail: fields) — those lines are descriptions, not sinks.
    const isRuleDefinitionLine = (pattern: RegExp): boolean => {
      const at = lineText.search(pattern);
      return at >= 0 && /^\s*(kind|detail|title|message)\s*:|[{,]\s*(kind|detail|title|message)\s*:/.test(lineText.slice(0, at));
    };
    if (/\beval\s*\(/.test(lineText) && !isRuleDefinitionLine(/\beval\s*\(/)) {
      result.unsafePatterns.push({
        kind: 'Dynamic eval() execution',
        detail: 'eval() executes arbitrary strings and introduces code-injection risk.',
        line: lineNum,
      });
    }
    if (/\bnew\s+Function\s*\(/.test(lineText) && !isRuleDefinitionLine(/\bnew\s+Function\s*\(/)) {
      result.unsafePatterns.push({
        kind: 'Dynamic Function() constructor',
        detail: 'new Function() compiles arbitrary strings into executable code.',
        line: lineNum,
      });
    }
    if (/\bdangerouslySetInnerHTML\b/.test(lineText) && !isRuleDefinitionLine(/\bdangerouslySetInnerHTML\b/)) {
      result.unsafePatterns.push({
        kind: 'dangerouslySetInnerHTML usage',
        detail: 'Raw HTML injection surface without verified sanitization.',
        line: lineNum,
      });
    }
    const builder = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]*['"`][^'"`]*\?[^'"`]*['"`]/.exec(lineText);
    if (builder && !/\b(?:req|request)\./.test(lineText)) placeholderBuilders.add(builder[1]);

    // SQL built by concatenating a value into the statement. A concatenated
    // placeholder list (`+ placeholders +`) only builds syntax and is safe.
    if (/\.\s*(?:prepare|exec|query|execute)\s*\(/.test(lineText)) {
      const concat = /['"`]\s*\+\s*([A-Za-z_$][\w$]*)/.exec(lineText);
      const name = concat?.[1] ?? '';
      const placeholderOnly = /placeholder/i.test(name) || /\.join\(/.test(lineText) || placeholderBuilders.has(name);
      if (concat && !placeholderOnly) {
        result.unsafePatterns.push({
          kind: 'SQL string concatenation',
          detail: `SQL is built by concatenating ${name} into the statement; use bound parameters.`,
          line: lineNum,
        });
      }
    }
  });

  // Ensure line count accuracy fallback
  if (result.lineCount === 0) {
    result.lineCount = lines.length;
  }

  result.imports = Array.from(new Set(result.imports));
  result.exports = Array.from(new Set(result.exports));
  result.functions = Array.from(new Set(result.functions));
  result.classes = Array.from(new Set(result.classes));
  result.components = Array.from(new Set(result.components));
}

function offsetToLineNumber(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function isImmediateEmptyBlock(lines: string[], startIdx: number): boolean {
  const current = lines[startIdx].trim();
  if (!current.endsWith('{')) return false;
  for (let look = startIdx + 1; look < Math.min(lines.length, startIdx + 5); look++) {
    const nextTrim = lines[look].trim();
    if (!nextTrim) continue;
    return nextTrim.startsWith('}');
  }
  return false;
}

function stripCommentsPreservingLines(input: string): string {
  // Replace /* ... */ multi-line comments with equivalent newlines so line indices stay exact,
  // and strip // line comments outside simple string literals.
  const withoutBlock = input.replace(/\/\*[\s\S]*?\*\//g, (match) =>
    match.replace(/[^\n]/g, ' '),
  );
  return withoutBlock
    .split(/\r?\n/)
    .map((line) => {
      let inSingle = false;
      let inDouble = false;
      let inTemplate = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const prev = i > 0 ? line[i - 1] : '';
        if (prev === '\\') continue;
        if (ch === "'" && !inDouble && !inTemplate) inSingle = !inSingle;
        else if (ch === '"' && !inSingle && !inTemplate) inDouble = !inDouble;
        else if (ch === '`' && !inSingle && !inDouble) inTemplate = !inTemplate;
        else if (ch === '/' && line[i + 1] === '/' && !inSingle && !inDouble && !inTemplate) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

function analyzeJsonFile(content: string, result: ParsedFileAnalysis): void {
  try {
    JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch (err) {
    result.syntaxErrors.push({
      message:'Invalid JSON syntax',
      line:Number(/line (\d+)/.exec(String(err))?.[1]||1),
      column: 1,
    });
  }
}

function analyzeHtmlFile(content: string, result: ParsedFileAnalysis): void {
  const linkRegex = /<(?:script|link|img)[^>]*(?:src|href)=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(content)) !== null) {
    const target = m[1];
    if (target && !target.startsWith('http://') && !target.startsWith('https://') && !target.startsWith('data:')) {
      result.imports.push(target);
    }
  }
}

function analyzeCssFile(content: string, result: ParsedFileAnalysis): void {
  const importRegex = /@import\s+(?:url\()?["']([^"']+)["']\)?/gi;
  let m: RegExpExecArray | null;
  while ((m = importRegex.exec(content)) !== null) {
    result.imports.push(m[1]);
  }
}

function analyzePythonFile(content: string, result: ParsedFileAnalysis): void {
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const ln = idx + 1;
    const imp = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.,\s]+))/.exec(line);
    if (imp) {
      const mod = (imp[1] || imp[2] || '').split(',')[0].trim();
      if (mod) result.imports.push(mod);
    }
    const fn = /^\s*(?:async\s+)?def\s+([a-zA-Z_]\w*)\s*\(/.exec(line);
    if (fn) result.functions.push(fn[1]);
    const cls = /^\s*class\s+([a-zA-Z_]\w*)/.exec(line);
    if (cls) result.classes.push(cls[1]);
    const route = /@(?:app|router|bp)\.(get|post|put|patch|delete|route)\(\s*['"]([^'"]+)['"]/i.exec(line);
    if (route) {
      result.routes.push({ method: route[1].toUpperCase(), path: route[2], line: ln });
    }
    if (/^\s*except(?:\s+\w+)?\s*:\s*pass\s*$/.test(line)) {
      result.emptyCatches.push({ line: ln });
    }
  });
}

function analyzeGenericTextFile(content: string, result: ParsedFileAnalysis): void {
  const lines = content.split(/\r?\n/);
  lines.forEach((line) => {
    const fnMatch = /(?:func|fn|public|private|protected)\s+([a-zA-Z_]\w*)\s*\(/.exec(line);
    if (fnMatch) result.functions.push(fnMatch[1]);
  });
}

function buildDeterministicResponsibility(relativePath: string, parsed: ParsedFileAnalysis): string {
  const parts: string[] = [];
  if (parsed.components.length > 0) {
    parts.push(`Defines React/UI component(s): ${parsed.components.slice(0, 4).join(', ')}`);
  } else if (parsed.routes.length > 0) {
    parts.push(`Registers ${parsed.routes.length} HTTP route(s) (${parsed.routes.slice(0, 3).map((r) => `${r.method} ${r.path}`).join(', ')})`);
  } else if (parsed.classes.length > 0) {
    parts.push(`Implements class(es): ${parsed.classes.slice(0, 3).join(', ')}`);
  } else if (parsed.functions.length > 0) {
    parts.push(`Exports/implements functions: ${parsed.functions.slice(0, 4).join(', ')}`);
  } else if (parsed.category === 'Configuration') {
    parts.push(`Project configuration or manifest (${path.posix.basename(relativePath)})`);
  } else if (parsed.category === 'Documentation') {
    parts.push('Project documentation or architectural notes');
  } else if (parsed.category === 'Database' || parsed.category === 'Migration') {
    parts.push('Database schema, persistence setup, or migration definitions');
  } else if (parsed.category === 'Test') {
    parts.push('Automated test suite / verification cases');
  } else {
    parts.push(`${parsed.category} module (${parsed.language})`);
  }
  return parts.join('. ');
}
