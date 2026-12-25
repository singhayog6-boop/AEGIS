import type {ProductAssessment} from '../../../server/analysis/productIntelligence.ts';
import {graphlib,layout} from '@dagrejs/dagre';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
  type NodeTypes,
  type ReactFlowInstance,
} from '@xyflow/react';

// Stable identities so ReactFlow does not warn/recreate types on every render.
const ARCH_NODE_TYPES: NodeTypes = {};
const minimapNodeColor = () => 'var(--aegis-accent)';
import { ExternalLink, Search } from 'lucide-react';
import type {
  DependencyEdgeRecord,
  FileIntelligenceRecord,
  FindingRecord,
  ImportedFileRecord,
} from '../../../shared/contracts.ts';

interface Props {
  product?:ProductAssessment|null;
  files: ImportedFileRecord[];
  fileIntel: FileIntelligenceRecord[];
  edges: DependencyEdgeRecord[];
  findings: FindingRecord[];
  onInspectSource: (filePath: string, lineNumber?: number) => void;
}

export function ArchitectureScreen({
  product,
  files,
  fileIntel,
  edges,
  findings,
  onInspectSource,
}: Props) {
  const [visualMode, setVisualMode] = useState<'existing' | 'proposed'>('existing');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [nodeLimit, setNodeLimit] = useState<number>(60);
  const [search, setSearch] = useState('');
  const [edgeFilter, setEdgeFilter] = useState<string>('ALL');
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);

  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const lastFitViewKey = useRef('');

  useEffect(() => {
    setSelectedFilePath(null);
  }, [files]);

  // Refit only when the filter/view changes — never remount the whole canvas.
  const viewKey = `${visualMode}|${edgeFilter}|${nodeLimit}|${search}|${categoryFilter}`;
  useEffect(() => {
    if (rfInstance && lastFitViewKey.current !== viewKey) {
      lastFitViewKey.current = viewKey;
      rfInstance.fitView({ duration: 250, padding: 0.12 });
    }
  }, [rfInstance, viewKey]);

  const meaningfulFiles = useMemo(() => files.filter((f) => !f.excluded), [files]);

  const findingsCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const fn of findings) {
      for (const af of fn.affectedFiles) {
        map.set(af, (map.get(af) || 0) + 1);
      }
    }
    return map;
  }, [findings]);

  const fileCategories = useMemo(
    () => ['ALL', ...Array.from(new Set(meaningfulFiles.map((f) => f.category))).sort()],
    [meaningfulFiles],
  );

  const { nodes, rfEdges } = useMemo(() => {
    const q = search.trim().toLowerCase();
    let candidateFiles = meaningfulFiles;
    if (categoryFilter !== 'ALL') {
      candidateFiles = candidateFiles.filter((f) => f.category === categoryFilter);
    }
    if (q) {
      candidateFiles = candidateFiles.filter(
        (f) =>
          f.relativePath.toLowerCase().includes(q) ||
          f.architecturalLayer.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q),
      );
    }

    const boundedFiles = candidateFiles.slice(0, nodeLimit);
    const includedSet = new Set(boundedFiles.map((f) => f.relativePath));


    const builtNodes: Node[] = boundedFiles.map((f) => {
      const layer = f.architecturalLayer || 'Configuration';
      const issueCount = findingsCountMap.get(f.relativePath) || 0;
      const isSelected = selectedFilePath === f.relativePath;

      return {
        id: f.relativePath,
        position: {x:0,y:0},
        data: {
          label: (
            <div className="text-left">
              <div className="truncate font-mono text-[11px] font-semibold">
                {f.relativePath.split('/').pop()}
              </div>
              <div className="truncate text-[10px] opacity-70" title={`${layer} · ${f.category}`}>{layer} · {f.category}</div>
              {issueCount > 0 && (
                <div className="mt-0.5 text-[10px] font-semibold text-[var(--aegis-critical)]">
                  {issueCount} finding{issueCount > 1 ? 's' : ''}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 210,
          borderRadius: 8,
          padding: '8px 10px',
          background: isSelected ? 'var(--aegis-elevated)' : 'var(--aegis-panel)',
          color: 'var(--aegis-text)',
          border: isSelected
            ? '1.5px solid var(--aegis-accent)'
            : issueCount > 0
              ? '1px solid var(--aegis-warning)'
              : '1px solid var(--aegis-border)',
        },
      };
    });

    const filteredEdges = edges.filter((e) => {
      if (visualMode === 'existing' && e.edgeType === 'proposed_integration') return false;
      if (edgeFilter !== 'ALL' && e.edgeType !== edgeFilter) return false;
      return includedSet.has(e.sourcePath) && includedSet.has(e.targetPath);
    });

    const builtEdges: Edge[] = filteredEdges.slice(0, 180).map((e) => {
      const isHighlight =
        selectedFilePath &&
        (e.sourcePath === selectedFilePath || e.targetPath === selectedFilePath);
      let stroke = 'var(--aegis-text-secondary)';
      if (e.certainty === 'Disconnected') stroke = 'var(--aegis-critical)';
      else if (e.certainty === 'Proposed') stroke = 'var(--aegis-accent)';
      else if (e.edgeType === 'api_call') stroke = 'var(--aegis-warning)';
      else if (isHighlight) stroke = 'var(--aegis-accent)';

      return {
        id: e.id,
        source: e.sourcePath,
        target: e.targetPath,
        label: isHighlight ? e.edgeType : undefined,
        animated:false,
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
        style: {
          stroke,
          opacity:selectedFilePath&&!isHighlight?0.25:1,
          strokeWidth: isHighlight ? 2.5 : 1.25,
          strokeDasharray: e.certainty === 'Proposed' ? '5 4' : undefined,
        },
      };
    });

    const graph=new graphlib.Graph().setGraph({rankdir:'TB',ranksep:76,nodesep:32,ranker:'longest-path'}).setDefaultEdgeLabel(()=>({}));
    const linked=new Set(builtEdges.flatMap(e=>[e.source,e.target]));
    for(const n of builtNodes)if(linked.has(n.id))graph.setNode(n.id,{width:210,height:76});
    for(const e of builtEdges)graph.setEdge(e.source,e.target);
    if(linked.size)layout(graph);
    let detached=0;
    for(const n of builtNodes){
      const p=graph.node(n.id);
      if(p)n.position={x:p.x-105,y:p.y-38};
      else {n.position={x:242*(detached%4),y:(graph.graph().height||0)+48+104*Math.floor(detached/4)};detached++}
    }
    return { nodes: builtNodes, rfEdges: builtEdges };
  }, [meaningfulFiles, edges, findingsCountMap, nodeLimit, search, visualMode, edgeFilter, categoryFilter, selectedFilePath]);

  const selectedFile = useMemo(
    () => meaningfulFiles.find((f) => f.relativePath === selectedFilePath) || null,
    [meaningfulFiles, selectedFilePath],
  );

  const selectedIntel = useMemo(
    () => fileIntel.find((fi) => fi.relativePath === selectedFilePath) || null,
    [fileIntel, selectedFilePath],
  );

  const selectedEdges = useMemo(
    () =>
      edges.filter(
        (e) =>
          e.sourcePath === selectedFilePath || e.targetPath === selectedFilePath,
      ),
    [edges, selectedFilePath],
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-5 py-3">
        <div>
          <h1 className="text-base font-semibold text-[var(--aegis-text)]">
            Architecture
          </h1>
          <p className="text-[11px] text-[var(--aegis-text-secondary)] tabular-nums">
            Showing {nodes.length} of {meaningfulFiles.length} modules ·{' '}
            {rfEdges.length} of {edges.length} edges
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <select
            aria-label="Architecture mode"
            value={visualMode}
            onChange={(e) => setVisualMode(e.target.value as 'existing' | 'proposed')}
            className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 text-xs text-[var(--aegis-text)]"
          >
            <option value="existing">Existing Graph</option>
            <option value="proposed">Existing + Proposed</option>
          </select>

          {(
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aegis-text-secondary)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter nodes..."
                  className="h-8 w-40 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] pl-8 pr-2.5 text-xs text-[var(--aegis-text)]"
                />
              </div>

              <select
                aria-label="Edge type filter"
                value={edgeFilter}
                onChange={(e) => setEdgeFilter(e.target.value)}
                className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-xs text-[var(--aegis-text)]"
              >
                <option value="ALL">All Edges</option>
                <option value="import">Imports</option>
                <option value="api_call">API Calls</option>
                <option value="db_operation">DB Ops</option>
                <option value="proposed_integration">Proposed</option>
              </select>

              <select
                aria-label="File category filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-xs text-[var(--aegis-text)]"
              >
                {fileCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat === 'ALL' ? 'All Categories' : cat}</option>
                ))}
              </select>

              <select
                aria-label="Node budget"
                value={nodeLimit}
                onChange={(e) => setNodeLimit(Number(e.target.value))}
                className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-xs text-[var(--aegis-text)]"
              >
                <option value={40}>Max 40 nodes</option>
                <option value={60}>Max 60 nodes</option>
                <option value={120}>Max 120 nodes</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* Main Spatial / Graph Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 min-w-0 relative">
            <ReactFlow
              onlyRenderVisibleElements
              nodes={nodes}
              edges={rfEdges}
              nodeTypes={ARCH_NODE_TYPES}
              onInit={setRfInstance}
              fitView
              minZoom={0.2}
              maxZoom={1.6}
              onNodeClick={(_ev, node) => setSelectedFilePath(node.id)}
              onPaneClick={() => setSelectedFilePath(null)}
            >
              <Background color="var(--aegis-border)" gap={24} />
              <Controls />
              <MiniMap
                nodeColor={minimapNodeColor}
                maskColor="rgba(128, 138, 152, 0.22)"
                style={{ backgroundColor: 'var(--aegis-panel)' }}
              />
            </ReactFlow>
        </div>

        {/* 2D Graph Selection Side Inspector */}
        {selectedFile && (
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 text-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--aegis-accent)]">
              Module Details
            </div>
            <div className="mt-1 break-all font-mono text-xs font-semibold text-[var(--aegis-text)]">
              {selectedFile.relativePath}
            </div>
            <div className="mt-1 text-[var(--aegis-text-secondary)]">
              {selectedFile.architecturalLayer} · {selectedFile.lineCount} lines
            </div>
            {product?.features.filter(feature=>feature.evidence.some(item=>item.path===selectedFile.relativePath)).map((feature,index)=>
              <p key={index} className="mt-2 text-xs">{feature.name} · {feature.status.replaceAll('_',' ')}</p>
            )}

            {selectedIntel && (
              <p className="mt-3 leading-relaxed text-[var(--aegis-text-secondary)]">
                {selectedIntel.primaryResponsibility}
              </p>
            )}

            <button
              type="button"
              onClick={() => onInspectSource(selectedFile.relativePath, 1)}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--aegis-accent)]/60 px-3 py-1.5 text-xs font-medium text-[var(--aegis-accent)] hover:bg-[var(--aegis-accent)] hover:text-[#101216]"
            >
              <span>Inspect in Explorer</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>

            <div className="mt-4 border-t border-[var(--aegis-border)] pt-3">
              <div className="font-semibold text-[var(--aegis-text)]">
                Connected Edges ({selectedEdges.length})
              </div>
              <div className="mt-2 space-y-1.5">
                {selectedEdges.slice(0, 20).map((e) => (
                  <div
                    key={e.id}
                    className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-2 text-[11px]"
                  >
                    <div className="font-semibold text-[var(--aegis-info)]">
                      {e.edgeType} · {e.certainty}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[var(--aegis-text-secondary)]">
                      {e.sourcePath === selectedFile.relativePath
                        ? `→ ${e.targetPath}`
                        : `← ${e.sourcePath}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
