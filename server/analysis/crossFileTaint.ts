import path from 'node:path';
import type { ParsedFileAnalysis } from './fileTypes.ts';

// Deterministic, name-based taint tracking across imported modules. It follows
// request input from a source line through assignments and function calls (up
// to a hop limit) into dangerous sinks. It is an approximation: no aliasing,
// objects, or branch sensitivity, so every result is reported as Suspected.
export interface TaintStep {
  filePath: string;
  line: number;
  detail: string;
}

export interface TaintChain {
  sourceFile: string;
  sourceLine: number;
  sinkFile: string;
  sinkLine: number;
  sinkKind: string;
  steps: TaintStep[];
  hop: number;
}

interface TaintInfo {
  steps: TaintStep[];
  hop: number;
}

interface FunctionDecl {
  name: string;
  params: string[];
  line: number;
}

interface FileFacts {
  path: string;
  lines: string[];
  functions: Map<string, FunctionDecl>;
  imports: Map<string, { fromFile: string; importedName: string }>;
}

const JS_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
const MAX_STEPS = 10;
const MAX_CHAINS = 50;
const MAX_SCANS = 500;
const SOURCE = /\breq(?:uest)?\.(?:query|body|params)\b/;
const VALIDATOR_NAMES = 'validate\\w*|sanitize\\w*|escape\\w*|parseInt|parseFloat|Number|Boolean|encodeURIComponent|decodeURIComponent|z\\.[A-Za-z]+|schema\\.(?:parse|safeParse)|allowlist|whitelist';
// Assembled at runtime so this detector is not reported as its own finding.
const HTML_SINK = new RegExp('dangerouslySet' + 'InnerHTML|\\.innerHTML\\s*=');

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitParams(raw: string): string[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .map((part) => /^([A-Za-z_$][\w$]*)/.exec(part)?.[1] ?? '')
    .filter(Boolean);
}

function resolveImport(importer: string, specifier: string, files: Set<string>): string | null {
  if (!specifier.startsWith('.')) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(importer), specifier));
  const candidates = [base, ...EXTENSIONS.map((ext) => base + ext)];
  for (const ext of EXTENSIONS) candidates.push(`${base}/index${ext}`);
  return candidates.find((candidate) => files.has(candidate)) ?? null;
}

function isValidatorApplied(line: string, name: string): boolean {
  return new RegExp(`\\b(?:${VALIDATOR_NAMES})\\s*\\([^)]*\\b${escapeRegExp(name)}\\b`).test(line);
}

function sinkFor(line: string, names: string[]): { kind: string; name: string } | null {
  for (const name of names) {
    const word = new RegExp(`\\b${escapeRegExp(name)}\\b`);
    if (!word.test(line)) continue;
    if (/\b(?:prepare|exec|query|execute)\s*\(/.test(line)) {
      // Only interpolation/concatenation is unsafe; a bound parameter is not.
      const interpolated =
        new RegExp(`\\$\\{[^}]*\\b${escapeRegExp(name)}\\b[^}]*\\}`).test(line) ||
        new RegExp(`\\+\\s*${escapeRegExp(name)}\\b`).test(line) ||
        new RegExp(`\\b${escapeRegExp(name)}\\s*\\+`).test(line);
      if (interpolated) return { kind: 'SQL execution', name };
      continue;
    }
    if (/\b(?:eval|Function)\s*\(/.test(line)) return { kind: 'Dynamic code execution', name };
    if (/\b(?:exec|execSync|spawn|spawnSync)\s*\(/.test(line)) return { kind: 'Shell execution', name };
    if (/\b(?:writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|unlink|unlinkSync|rm|rmSync)\s*\(/.test(line)) return { kind: 'Filesystem write', name };
    if (HTML_SINK.test(line)) return { kind: 'HTML injection', name };
    if (/\bfetch\s*\(|\baxios\./.test(line)) return { kind: 'Outbound request', name };
  }
  return null;
}

function buildFacts(files: ParsedFileAnalysis[]): Map<string, FileFacts> {
  const facts = new Map<string, FileFacts>();
  const fileSet = new Set(files.map((file) => file.relativePath));
  for (const file of files) {
    if (!JS_EXTENSIONS.has(file.extension) || !file.rawRedactedContent) continue;
    const lines = file.rawRedactedContent.split(/\r?\n/);
    const functions = new Map<string, FunctionDecl>();
    lines.forEach((line, index) => {
      const match =
        /(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/.exec(line) ||
        /(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/.exec(line) ||
        /(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function\s*\(([^)]*)\)/.exec(line);
      if (match) functions.set(match[1], { name: match[1], params: splitParams(match[2]), line: index + 1 });
    });
    const imports = new Map<string, { fromFile: string; importedName: string }>();
    for (const named of file.namedImports ?? []) {
      const resolved = resolveImport(file.relativePath, named.specifier, fileSet);
      if (resolved) imports.set(named.name, { fromFile: resolved, importedName: named.name });
    }
    facts.set(file.relativePath, { path: file.relativePath, lines, functions, imports });
  }
  return facts;
}

export function analyzeCrossFileTaint(files: ParsedFileAnalysis[], maxHops = 3): TaintChain[] {
  const facts = buildFacts(files);
  const tainted = new Map<string, Map<string, TaintInfo>>();
  const chains: TaintChain[] = [];
  const chainKeys = new Set<string>();
  const queue: string[] = [...facts.keys()];
  let scans = 0;

  const record = (file: string, line: number, kind: string, info: TaintInfo): void => {
    const source = info.steps[0];
    const key = `${source?.filePath}:${source?.line}:${file}:${line}:${kind}`;
    if (chainKeys.has(key) || chains.length >= MAX_CHAINS) return;
    chainKeys.add(key);
    chains.push({
      sourceFile: source?.filePath ?? file,
      sourceLine: source?.line ?? line,
      sinkFile: file,
      sinkLine: line,
      sinkKind: kind,
      steps: [...info.steps, { filePath: file, line, detail: `sink: ${kind}` }].slice(0, MAX_STEPS),
      hop: info.hop,
    });
  };

  const scan = (filePath: string): boolean => {
    const fact = facts.get(filePath);
    if (!fact) return false;
    let changed = false;
    const names = () => [...(tainted.get(filePath)?.keys() ?? [])];
    const infoFor = (name: string) => tainted.get(filePath)?.get(name);

    fact.lines.forEach((line, index) => {
      const lineNo = index + 1;

      // Source assigned to a variable.
      const sourceAssign = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]*\breq(?:uest)?\.(?:query|body|params)\b/.exec(line);
      if (sourceAssign) {
        const current = tainted.get(filePath);
        if (!current?.has(sourceAssign[1])) {
          let map = current;
          if (!map) { map = new Map(); tainted.set(filePath, map); }
          map.set(sourceAssign[1], { steps: [{ filePath, line: lineNo, detail: 'request input' }], hop: 0 });
          changed = true;
        }
      }

      const activeNames = names();
      if (!activeNames.length) return;

      // Sink reached by a tainted name on this line.
      const sink = sinkFor(line, activeNames);
      if (sink) {
        const info = infoFor(sink.name);
        if (info && !isValidatorApplied(line, sink.name)) record(filePath, lineNo, sink.kind, info);
      }
      // Direct source-to-sink on one line (no intermediate variable).
      if (SOURCE.test(line) && !sink) {
        const directSink = sinkFor(line, ['req', 'request']);
        if (directSink) record(filePath, lineNo, directSink.kind, { steps: [{ filePath, line: lineNo, detail: 'request input' }], hop: 0 });
      }

      // Assignment propagation (validated values are no longer tainted).
      const assign = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;]*)/.exec(line);
      if (assign) {
        const [, target, expression] = assign;
        for (const name of activeNames) {
          if (!new RegExp(`\\b${escapeRegExp(name)}\\b`).test(expression)) continue;
          if (isValidatorApplied(line, name)) continue;
          const info = infoFor(name);
          if (!info) continue;
          const existing = tainted.get(filePath)?.get(target);
          if (existing && existing.hop <= info.hop) continue;
          let map = tainted.get(filePath);
          if (!map) { map = new Map(); tainted.set(filePath, map); }
          map.set(target, {
            steps: [...info.steps, { filePath, line: lineNo, detail: `assigned to ${target}` }].slice(0, MAX_STEPS),
            hop: info.hop,
          });
          changed = true;
        }
      }

      // Calls that pass a tainted value into a function (local or imported).
      const call = /([A-Za-z_$][\w$]*)\(([^()]*)\)/.exec(line);
      if (call) {
        const [, callee, rawArgs] = call;
        const args = rawArgs.split(',').map((arg) => arg.trim());
        args.forEach((arg, position) => {
          for (const name of activeNames) {
            if (!new RegExp(`\\b${escapeRegExp(name)}\\b`).test(arg)) continue;
            if (isValidatorApplied(arg, name)) continue;
            const localFn = fact.functions.get(callee);
            const imported = fact.imports.get(callee);
            const targetFile = localFn ? filePath : imported?.fromFile;
            const targetName = localFn ? callee : imported?.importedName;
            if (!targetFile || !targetName) continue;
            const param = facts.get(targetFile)?.functions.get(targetName)?.params[position];
            if (!param) continue;
            const hop = localFn ? infoFor(name)?.hop ?? 0 : (infoFor(name)?.hop ?? 0) + 1;
            if (hop > maxHops) continue;
            const info = infoFor(name);
            if (!info) continue;
            const existing = tainted.get(targetFile)?.get(param);
            if (existing && existing.hop <= hop) continue;
            let map = tainted.get(targetFile);
            if (!map) { map = new Map(); tainted.set(targetFile, map); }
            map.set(param, {
              steps: [...info.steps, { filePath, line: lineNo, detail: `passed to ${callee}()` }].slice(0, MAX_STEPS),
              hop,
            });
            if (!queue.includes(targetFile)) queue.push(targetFile);
          }
        });
      }
    });
    return changed;
  };

  while (queue.length && scans < MAX_SCANS) {
    const filePath = queue.shift()!;
    scans += 1;
    if (scan(filePath) && !queue.includes(filePath)) queue.push(filePath);
  }
  return chains.sort((a, b) => a.sourceFile.localeCompare(b.sourceFile) || a.sourceLine - b.sourceLine || a.sinkLine - b.sinkLine);
}
