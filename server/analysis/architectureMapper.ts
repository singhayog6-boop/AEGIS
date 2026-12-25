import crypto from 'node:crypto';
import path from 'node:path';
import type { DependencyEdgeRecord } from '../../shared/contracts.ts';
import type { ParsedFileAnalysis } from './fileIntelligence.ts';
import { isTestOrFixturePath } from './fileTypes.ts';

export interface ArchitectureBuildResult {
  edges: DependencyEdgeRecord[];
  incomingReferencesByFile: Map<string, string[]>;
  dependenciesByFile: Map<string, string[]>;
  brokenImports: Array<{ sourcePath: string; specifier: string; reason: string }>;
  disconnectedApiCalls: Array<{ sourcePath: string; target: string; line: number }>;
  circularDependencies: string[][];
}

const RESOLVE_EXTENSIONS = ['.mts', '.cts', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '.scss'];

export function buildArchitectureGraph(
  snapshotId: string,
  files: ParsedFileAnalysis[],
  fileIdByPath: Map<string, string>,
): ArchitectureBuildResult {
  const meaningful = files.filter((f) => !f.excluded);
  const pathSet = new Set(files.map((f) => f.relativePath));

  const packageEntries = new Map<string, string | null>();
  for (const file of meaningful) {
    if (path.posix.basename(file.relativePath) !== 'package.json') continue;
    const dir = path.posix.dirname(file.relativePath);
    try {
      const manifest = JSON.parse(file.rawRedactedContent || '{}');
      if (dir === '.' || typeof manifest.name !== 'string') continue;
      const entry = typeof manifest.exports === 'string' ? manifest.exports :
        manifest.exports?.['.']?.import ?? manifest.exports?.['.']?.default ?? manifest.exports?.['.'] ??
        (manifest.exports === undefined ? manifest.main ?? 'index' : null);
      if (typeof entry !== 'string') continue;
      const candidate = path.posix.join(dir, entry);
      const target = candidate.startsWith(dir + '/') ? resolveExactOrWithExt(candidate, pathSet) : null;
      packageEntries.set(manifest.name, packageEntries.has(manifest.name) ? null : target);
    } catch { /* Manifest parser reports invalid JSON independently. */ }
  }

  const edges: DependencyEdgeRecord[] = [];
  const edgeKeys = new Set<string>();
  const incomingReferencesByFile = new Map<string, string[]>();
  const dependenciesByFile = new Map<string, string[]>();
  const brokenImports: ArchitectureBuildResult['brokenImports'] = [];
  const disconnectedApiCalls: ArchitectureBuildResult['disconnectedApiCalls'] = [];

  const addEdge = (edge: Omit<DependencyEdgeRecord, 'id'>) => {
    const key = `${edge.sourcePath}->${edge.targetPath}:${edge.edgeType}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({
      id: `edge_${crypto.createHash('sha1').update(`${edge.snapshotId}:${key}`).digest('hex').slice(0, 12)}`,
      ...edge,
    });
  };

  // Index backend routes by normalized path (production files only —
  // routes declared inside tests/fixtures are not product endpoints)
  const routeIndex = new Map<string, Array<{file:ParsedFileAnalysis;method:string}>>();
  for (const f of meaningful) {
    if (isTestOrFixturePath(f.relativePath)) continue;
    for (const r of f.routes) {
      const norm = normalizeRoutePath(r.path);
      const list = routeIndex.get(norm) || [];
      list.push({file:f,method:r.method});
      routeIndex.set(norm, list);
    }
  }

  // Resolve file-to-file imports
  for (const f of meaningful) {
    const deps: string[] = [];
    for (const spec of new Set([...f.imports,...f.dynamicImports])) {
      if (f.relativePath.endsWith('.py')) {
        const prefix=spec.match(/^\.+/)?.[0].length||0;
        const mod=spec.slice(prefix).replaceAll('.','/');
        const at=prefix?path.posix.join(path.posix.dirname(f.relativePath),'../'.repeat(prefix-1),mod):mod;
        // Absolute imports may be local to a nested service or src-layout package.
        const roots = [at];
        if (!prefix) {
          let dir = path.posix.dirname(f.relativePath);
          while (dir !== '.') {
            roots.push(path.posix.join(dir, mod));
            dir = path.posix.dirname(dir);
          }
        }
        const candidates = new Set(roots.flatMap(root => [root+'.py',path.posix.join(root,'__init__.py')]).filter(p=>pathSet.has(p)));
        const target=candidates.size===1?[...candidates][0]:undefined;
        if(target){
          deps.push(target);
          incomingReferencesByFile.set(target,[...new Set([...(incomingReferencesByFile.get(target)||[]),f.relativePath])]);
          addEdge({snapshotId,sourceFileId:fileIdByPath.get(f.relativePath)||null,sourcePath:f.relativePath,
            targetPath:target,targetFileId:fileIdByPath.get(target)||null,edgeType:'import',certainty:'Inferred',
            evidenceRef:f.relativePath+' imports '+spec,label:'Python import'});
        }
        continue;
      }
      if (isRelativeOrRootAsset(spec, f.language)) {
        const resolved = resolveRelativeImport(f.relativePath, spec, pathSet);
        if (resolved) {
          deps.push(resolved);
          const inc = incomingReferencesByFile.get(resolved) || [];
          if (!inc.includes(f.relativePath)) inc.push(f.relativePath);
          incomingReferencesByFile.set(resolved, inc);

          let edgeType: DependencyEdgeRecord['edgeType'] = 'import';
          if (f.category === 'Test') edgeType = 'test_target';
          else if (f.architecturalLayer === 'Backend Route' && resolved.toLowerCase().includes('service')) edgeType = 'service_call';
          else if (resolved.toLowerCase().includes('auth')) edgeType = 'auth_guard';
          else if (resolved.toLowerCase().includes('config')) edgeType = 'config_init';
          else if (resolved.toLowerCase().includes('db') || resolved.toLowerCase().includes('database')) edgeType = 'db_operation';

          addEdge({
            snapshotId,
            sourceFileId: fileIdByPath.get(f.relativePath) || null,
            sourcePath: f.relativePath,
            targetFileId: fileIdByPath.get(resolved) || null,
            targetPath: resolved,
            edgeType,
            certainty: 'Confirmed',
            evidenceRef: `${f.relativePath} imports "${spec}"`,
            label: edgeType === 'test_target' ? 'tests' : 'imports',
          });
        } else {
          // Only flag as broken if it's an explicit relative path (./ or ../) or local HTML asset
          if (spec.startsWith('./') || spec.startsWith('../') || f.language === 'HTML') {
            brokenImports.push({
              sourcePath: f.relativePath,
              specifier: spec,
              reason: `Target module or asset "${spec}" could not be resolved from ${f.relativePath}`,
            });
          }
        }
      } else if (spec.startsWith('@/')) {
        // Common Vite/TS alias @/ -> src/ or root
        const stripped = spec.slice(2);
        const resolved =
          resolveExactOrWithExt(stripped, pathSet) ||
          resolveExactOrWithExt(`src/${stripped}`, pathSet);
        if (resolved) {
          deps.push(resolved);
          const inc = incomingReferencesByFile.get(resolved) || [];
          if (!inc.includes(f.relativePath)) inc.push(f.relativePath);
          incomingReferencesByFile.set(resolved, inc);
          addEdge({
            snapshotId,
            sourceFileId: fileIdByPath.get(f.relativePath) || null,
            sourcePath: f.relativePath,
            targetFileId: fileIdByPath.get(resolved) || null,
            targetPath: resolved,
            edgeType: f.category === 'Test' ? 'test_target' : 'import',
            certainty: 'Inferred',
            evidenceRef: `${f.relativePath} imports alias "${spec}"`,
            label: 'imports',
          });
        } else {
          brokenImports.push({
            sourcePath: f.relativePath,
            specifier: spec,
            reason: `Aliased module "${spec}" could not be resolved in project snapshot`,
          });
        }
      } else if (packageEntries.get(spec)) {
        const target = packageEntries.get(spec)!;
        deps.push(target);
        const incoming = incomingReferencesByFile.get(target) || [];
        if (!incoming.includes(f.relativePath)) incoming.push(f.relativePath);
        incomingReferencesByFile.set(target, incoming);
        addEdge({snapshotId,sourceFileId:fileIdByPath.get(f.relativePath)||null,sourcePath:f.relativePath,
          targetPath:target,targetFileId:fileIdByPath.get(target)||null,edgeType:'import',certainty:'Inferred',
          evidenceRef:'Local package manifest declares the entry for '+spec,label:'Workspace package'});
      } else {
        // External package dependency
        deps.push(spec);
      }
    }

    // Match frontend API calls to backend routes (production callers only —
    // test/fixture calls are scaffolding, not disconnected product calls)
    for (const call of f.apiCalls) {
      if (isTestOrFixturePath(f.relativePath)) continue;
      const normCall = normalizeRoutePath(call.target.replace(/\*$/, ''));
      const matchesMethod=(routes: NonNullable<ReturnType<typeof routeIndex.get>>)=>
        routes.filter(r=>!call.method||r.method===call.method||r.method==='ANY'||r.method==='ROUTE');
      let matchedFiles = matchesMethod(routeIndex.get(normCall)||[]);

      let inferred=false;
      if(!matchedFiles.length && !call.target.endsWith('*')){
        const parts=normCall.split('/');
        for(const [template,targets] of routeIndex){
          const segments=template.split('/');
          if(segments.length===parts.length && segments.every((v,i)=>v===parts[i] || (v===':param' && !!parts[i]))){
            const matches=matchesMethod(targets);
            if(matches.length){matchedFiles=matches;inferred=true;break;}
          }
        }
      }
      if (!matchedFiles.length && call.target.endsWith('*')) {
        // Prefix match for parameterized template URLs like `/api/projects/${id}`
        for (const [routeKey, filesForRoute] of routeIndex.entries()) {
          if (routeKey.startsWith(normCall) || normCall.startsWith(routeKey)) {
            matchedFiles = matchesMethod(filesForRoute);
            if(matchedFiles.length)break;
          }
        }
      }

      if (matchedFiles && matchedFiles.length > 0) {
        for (const {file:targetFile,method} of matchedFiles) {
          addEdge({
            snapshotId,
            sourceFileId: fileIdByPath.get(f.relativePath) || null,
            sourcePath: f.relativePath,
            targetFileId: fileIdByPath.get(targetFile.relativePath) || null,
            targetPath: targetFile.relativePath,
            edgeType: 'api_call',
            certainty: !call.method||method==='ANY'||method==='ROUTE'||inferred||call.target.endsWith('*') ? 'Inferred' : 'Confirmed',
            evidenceRef: `${f.relativePath}:${call.line} calls ${call.target}`,
            label: [call.method,call.target].filter(Boolean).join(' '),
          });
        }
      } else if (call.target==='/api'||call.target.startsWith('/api/')) {
        disconnectedApiCalls.push({
          sourcePath: f.relativePath,
          target: call.target,
          line: call.line,
        });
        addEdge({
          snapshotId,
          sourceFileId: fileIdByPath.get(f.relativePath) || null,
          sourcePath: f.relativePath,
          targetFileId: null,
          targetPath: `UNRESOLVED_ROUTE:${call.target}`,
          edgeType: 'api_call',
          certainty: 'Disconnected',
          evidenceRef: `${f.relativePath}:${call.line} calls ${call.target} with no matching backend route found`,
          label: `Disconnected ${call.target}`,
        });
      }
    }

    dependenciesByFile.set(f.relativePath, Array.from(new Set(deps)));
  }

  // Detect circular import dependencies among internal confirmed import edges
  const circularDependencies = detectCycles(edges);

  return {
    edges,
    incomingReferencesByFile,
    dependenciesByFile,
    brokenImports,
    disconnectedApiCalls,
    circularDependencies,
  };
}

function isRelativeOrRootAsset(specifier: string, language: string): boolean {
  if (/^(?:[a-z]+:|\/\/|#)/i.test(specifier)) return false;
  if (specifier.startsWith('./') || specifier.startsWith('../')) return true;
  if (language === 'HTML' && specifier.startsWith('/')) return true;
  if (language === 'HTML' && !specifier.includes('://') && !specifier.startsWith('#')) return true;
  return false;
}

function resolveRelativeImport(
  sourcePath: string,
  specifier: string,
  pathSet: Set<string>,
): string | null {
  const cleanSpec = specifier.split('?')[0].split('#')[0];
  if (cleanSpec.startsWith('/')) {
    const trimmed = cleanSpec.slice(1);
    return (
      resolveExactOrWithExt(trimmed, pathSet) ||
      resolveExactOrWithExt(`public/${trimmed}`, pathSet)
    );
  }
  const sourceDir = path.posix.dirname(sourcePath);
  const candidate = path.posix.normalize(path.posix.join(sourceDir, cleanSpec));
  return resolveExactOrWithExt(candidate, pathSet);
}

function resolveExactOrWithExt(candidate: string, pathSet: Set<string>): string | null {
  if (pathSet.has(candidate)) return candidate;
  for (const ext of RESOLVE_EXTENSIONS) {
    if (pathSet.has(candidate + ext)) return candidate + ext;
  }
  for (const ext of RESOLVE_EXTENSIONS) {
    if (pathSet.has(`${candidate}/index${ext}`)) return `${candidate}/index${ext}`;
  }
  // TS ESM imports often write './foo.js' when actual file is './foo.ts'
  if (/\.[mc]js$/.test(candidate)) {
    const typed=candidate.replace(/js$/,'ts');
    if(pathSet.has(typed)) return typed;
  }
  if (candidate.endsWith('.js')) {
    const tsCand = candidate.slice(0, -3) + '.ts';
    if (pathSet.has(tsCand)) return tsCand;
    const tsxCand = candidate.slice(0, -3) + '.tsx';
    if (pathSet.has(tsxCand)) return tsxCand;
  }
  return null;
}

function normalizeRoutePath(routePath: string): string {
  const cleaned = routePath.split('?')[0].replace(/\/+$/, '') || '/';
  return cleaned.replace(/(^|\/)(?::[^/]+|\{[^/]+\}|<[^/]+>)(?=\/|$)/g,'$1:param');
}

function detectCycles(edges: DependencyEdgeRecord[]): string[][] {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (e.edgeType !== 'import' || e.certainty !== 'Confirmed') continue;
    const list = adj.get(e.sourcePath) || [];
    list.push(e.targetPath);
    adj.set(e.sourcePath, list);
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const cycleKeys = new Set<string>();

  const dfs = (node: string) => {
    visited.add(node);
    inStack.add(node);
    stack.push(node);

    for (const neighbor of adj.get(node) || []) {
      if (!visited.has(neighbor)) {
        dfs(neighbor);
      } else if (inStack.has(neighbor)) {
        const idx = stack.indexOf(neighbor);
        if (idx !== -1) {
          const cycle = stack.slice(idx).concat(neighbor);
          const canonical = [...cycle.slice(0, -1)].sort().join('|');
          if (!cycleKeys.has(canonical)) {
            cycleKeys.add(canonical);
            cycles.push(cycle);
          }
        }
      }
    }

    stack.pop();
    inStack.delete(node);
  };

  for (const node of adj.keys()) {
    if (!visited.has(node)) dfs(node);
  }

  return cycles.slice(0, 15);
}
