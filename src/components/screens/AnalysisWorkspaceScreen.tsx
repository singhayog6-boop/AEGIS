import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.ts';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { Play, RotateCcw, Square, X } from 'lucide-react';
import type { AnalysisRunRecord, AnalysisStageRecord, StageId } from '../../../shared/contracts.ts';

interface Props {
  projectName: string;
  run: AnalysisRunRecord | null;
  onCancel: (runId: string) => Promise<void>;
  onRetry: (runId: string) => Promise<void>;
  onStartNewRun: () => Promise<void>;
  onCloudMatch: (run: AnalysisRunRecord) => void;
}

const stageCounters: Record<StageId, readonly [string, string]> = {
  validate_archive: ['Archives checked', 'Hashes matched'],
  snapshot_and_index: ['Entries scanned', 'Entries recorded'],
  understand_project: ['Indexed source files', 'Stack detections'],
  map_architecture: ['Links mapped', 'Stored links'],
  investigate_issues: ['Files scanned', 'Evidence records'],
  assess_capabilities: ['Checks assessed', 'Applicable checks'],
  assess_legal: ['Topics screened', 'Topic records'],
  generate_prompts: ['Prompts generated', 'Prompts validated'],
  review_routes: ['Routes traced', 'Model checks validated'],
  generate_documents: ['Reports generated', 'Reports ready'],
  validate_outputs: ['Reports checked', 'Hashes matched'],
};

function stageDisplayStatus(stage: AnalysisStageRecord) {
  if (stage.stageId === 'review_routes') {
    if (stage.status === 'PARTIAL' && stage.limitations.some(note =>
      note === 'Local model review disabled' || note === 'Local model unavailable')) {
      return stage.evidenceCount > 0 ? 'Partial model review' : 'Model skipped';
    }
    if (stage.status === 'PARTIAL' && stage.limitations.some(note => note.startsWith('Cloud rule matching'))) return 'Partial coverage';
    if (stage.status === 'PARTIAL') return 'Partial model review';
    if (stage.status === 'COMPLETED' && stage.limitations.includes('No review candidates')) return 'No candidates';
  }
  return stage.status;
}

function StageNode({ data }: NodeProps) {
  const stage = data.stage as AnalysisStageRecord;
  const [units, evidence] = stageCounters[stage.stageId];
  const detail = typeof data.detail === 'string' ? data.detail : null;
  const selected = Boolean(data.selected);
  const index=Number(data.index);
  const reverse=Math.floor(index/3)%2===1;
  const entry=index%3===0?Position.Top:reverse?Position.Right:Position.Left;
  const exit=index%3===2?Position.Bottom:reverse?Position.Left:Position.Right;
  const pct =
    stage.totalUnits && stage.totalUnits > 0
      ? Math.min(100, Math.round((stage.processedUnits / stage.totalUnits) * 100))
      : null;

  const isActive = ![
    'QUEUED',
    'COMPLETED',
    'PARTIAL',
    'FAILED',
    'CANCELED',
    'INTERRUPTED',
    'BLOCKED',
  ].includes(stage.status);

  return (
    <div
      className={`w-[230px] rounded-lg border bg-[var(--aegis-panel)] p-3 text-left transition-colors ${
        selected
          ? 'border-[var(--aegis-accent)]'
          : 'border-[var(--aegis-border)] hover:border-[var(--aegis-text-secondary)]'
      }`}
    >
      <Handle type="target" position={entry} className="!bg-[var(--aegis-border)]" />
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--aegis-text-secondary)]">
        <span>{stage.stageGroup}{stage.durationMs===null?'':stage.durationMs===0?' · <1 ms':' · '+stage.durationMs+' ms'}</span>
        <span className={`font-medium ${stageStatusColor(stage.status)}`}>{stageDisplayStatus(stage)}</span>
      </div>
      <div className="mt-1 text-xs font-semibold text-[var(--aegis-text)] leading-snug">
        {stage.stageName}
      </div>

      <div className="mt-2.5 space-y-1 text-[11px] text-[var(--aegis-text-secondary)] tabular-nums">
        <div className="flex justify-between">
          <span>{units}</span>
          <span>
            {stage.totalUnits !== null
              ? `${stage.processedUnits}/${stage.totalUnits}${pct !== null ? ` (${pct}%)` : ''}`
              : stage.processedUnits > 0
                ? `${stage.processedUnits} processed`
                : stage.startedAt ? '0' : '—'}
          </span>
        </div>
        <div className="flex justify-between">
          <span>{evidence}</span>
          <span>{stage.startedAt ? stage.evidenceCount : '—'}</span>
        </div>
      </div>

      {detail && <div className="mt-1 text-[11px] text-[var(--aegis-text-secondary)]">{detail}</div>}

      {isActive && pct!==null && (
        <div className="mt-2 h-1 w-full overflow-hidden rounded bg-[var(--aegis-elevated)]">
          <div
            className="h-full bg-[var(--aegis-info)] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {stage.errorMessage && (
        <div className="mt-2 truncate text-[11px] text-[var(--aegis-critical)]">
          {stage.errorMessage}
        </div>
      )}
      <Handle type="source" position={exit} className="!bg-[var(--aegis-border)]" />
    </div>
  );
}

const nodeTypes = { stageNode: StageNode };

export function AnalysisWorkspaceScreen({
  projectName,
  run,
  onCancel,
  onRetry,
  onStartNewRun, onCloudMatch,
}: Props) {
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    if (!run) return { nodes: [], edges: [] };


    const builtNodes: Node[] = run.stages.map((st,index) => {
      const detail = st.stageId === 'review_routes'
        ? st.limitations.find(note => note.startsWith('Cloud rule matching') || note.startsWith('Local model') || note.startsWith('No routes') || note === 'No review candidates')
        : undefined;
      return {
        id: st.stageId,
        type: 'stageNode',
        position: {x:(Math.floor(index/3)%2 ? 2-index%3 : index%3)*286, y:Math.floor(index/3)*205},
        data: {
          index,stage: st,detail,
          selected: selectedStageId === st.stageId,
        },
        draggable: false,
      };
    });

    const builtEdges: Edge[] = [];
    for (let i = 0; i < run.stages.length - 1; i++) {
      const src = run.stages[i];
      const dst = run.stages[i + 1];
      builtEdges.push({
        id: `e-${src.stageId}-${dst.stageId}`,
        source: src.stageId,
        target: dst.stageId,
        animated:false,
        style: { stroke: 'var(--aegis-border)', strokeWidth: 1.5 },
      });
    }

    return { nodes: builtNodes, edges: builtEdges };
  }, [run, selectedStageId]);

  const selectedStage = run?.stages.find((s) => s.stageId === selectedStageId) || null;
  const isRunning = run
    ? [
        'QUEUED',
        'VALIDATING',
        'INDEXING',
        'UNDERSTANDING',
        'MAPPING',
        'INVESTIGATING',
        'ASSESSING',
        'GENERATING_PROMPTS',
        'REVIEWING_ROUTES', 'GENERATING_DOCUMENTS',
        'VALIDATING_OUTPUT',
      ].includes(run.status)
    : false;

  const cloudPasses = run?.modelActivity;
  const cloudSummary = cloudPasses
    ? !cloudPasses.understanding.attempts && !cloudPasses.evidenceReview.attempts
      ? isRunning && run?.cloudAiEnabled
        ? 'No model results recorded yet'
        : 'No cloud model analysis calls recorded'
      : `Cloud model accepted outputs · understanding ${cloudPasses.understanding.accepted}/${cloudPasses.understanding.attempts}, evidence review ${cloudPasses.evidenceReview.accepted}/${cloudPasses.evidenceReview.attempts}`
    : 'Cloud model activity unavailable';
  const [matchError, setMatchError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeAi, setActiveAi] = useState<{ provider: string; model: string | null; stage?: string; live?: boolean; configuredProvider?: string; configuredModel?: string | null } | null>(null);

  // Live indicator of which AI is actually doing the analysis right now.
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      api.getActiveProvider()
        .then((d) => { if (!cancelled) setActiveAi(d); })
        .catch(() => {});
    };
    load();
    if (!isRunning) return () => { cancelled = true; };
    const timer = setInterval(load, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [isRunning]);

  const activeAiBase = activeAi
    ? activeAi.provider === 'openrouter'
      ? `OpenRouter · ${activeAi.model ?? 'model'}`
      : activeAi.provider === 'local'
        ? `Local Ollama · ${activeAi.model ?? 'model'}`
        : activeAi.provider === 'gemini'
          ? `Gemini${activeAi.model ? ` · ${activeAi.model}` : ''}`
          : 'Deterministic only (no model)'
    : null;
  const activeAiNote = activeAi && activeAi.live && activeAi.provider === 'openrouter' && activeAi.stage
    ? ' · using the connected free model'
    : '';
  const activeAiLabel = activeAi && activeAiBase
    ? activeAi.live
      ? `AI now: ${activeAiBase}${activeAi.stage ? ` · ${activeAi.stage.replaceAll('_', ' ')}` : ''}${activeAiNote}`
      : `AI configured: ${activeAiBase}`
    : null;
  const cloudMatch = run?.selectedModel === 'facebook/bart-large-mnli';
  const matchNotes = cloudMatch ? run.stages.find(stage => stage.stageId === 'review_routes')?.limitations : undefined;
  const canRetry = run && !cloudMatch ? ['FAILED', 'INTERRUPTED', 'CANCELED', 'PARTIAL'].includes(run.status) : false;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-5 py-3">
        <div>
          <h1 className="text-[18px] font-semibold text-[var(--aegis-text)]">
            Automatic Analysis Pipeline · {projectName}
          </h1>
          <div className="mt-0.5 text-xs text-[var(--aegis-text-secondary)] tabular-nums">
            {run ? (
              <>
                Run <span className="font-mono">{run.id}</span> · Status:{' '}
                <span className={`font-medium ${stageStatusColor(run.status)}`}>{run.status}</span> ·{' '}
                {cloudMatch ? 'Hugging Face · rule matching' : 'Cloud AI permission: '+(run.cloudAiEnabled ? 'Granted' : 'Off')}
                {run.durationMs !== null && ` · ${run.retryCount ? 'Latest attempt' : 'Duration'}: ${(run.durationMs / 1000).toFixed(2)}s`}
                {` · Retries: ${run.retryCount ?? 0}/${run.maxRetries ?? 3}`}
                {run.startedAt && ` · ${run.retryCount ? 'First started' : 'Started'}: ${new Date(run.startedAt).toLocaleTimeString()}`}
                {run.completedAt && ` · Completed: ${new Date(run.completedAt).toLocaleTimeString()}`}
              </>
            ) : (
              'No analysis run recorded yet.'
            )}
          </div>
          {run && (
            <div className="mt-1 text-xs text-[var(--aegis-text-secondary)]">
              {activeAiLabel && (
                <span className="mr-2 rounded border border-[var(--aegis-accent)]/40 bg-[var(--aegis-accent)]/10 px-1.5 py-0.5 font-medium text-[var(--aegis-accent)]">
                  {activeAiLabel}
                </span>
              )}
              {cloudMatch ? matchNotes?.slice(0, 2).join(' ') : cloudSummary + '.'} Archive, source checks and report generation run locally.
              {run.status === 'PARTIAL' && ' Some checks remain unverified.'}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {run && isRunning && (
            <button
              type="button"
              onClick={() => onCancel(run.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--aegis-critical)]/50 px-3 text-xs font-medium text-[var(--aegis-critical)] hover:bg-[var(--aegis-critical)]/10"
            >
              <Square className="h-3.5 w-3.5" />
              <span>Cancel Run</span>
            </button>
          )}
          {run && canRetry && (
            <button
              type="button"
              disabled={(run.retryCount ?? 0) >= (run.maxRetries ?? 3)}
              onClick={() => onRetry(run.id)}
              title={
                (run.retryCount ?? 0) >= (run.maxRetries ?? 3)
                  ? 'Maximum retry limit reached for this run; start a full re-analysis instead.'
                  : 'Resume from last incomplete stage'
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-3 text-xs font-semibold text-[#101216] hover:opacity-90 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {(run.retryCount ?? 0) >= (run.maxRetries ?? 3)
                  ? `Retry Limit Reached (${run.retryCount}/${run.maxRetries})`
                  : 'Resume / Retry'}
              </span>
            </button>
          )}
          {run && !isRunning && (
            <button
              type="button"
              onClick={onStartNewRun}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-elevated)] px-3 text-xs font-medium text-[var(--aegis-text)] hover:border-[var(--aegis-accent)]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Run Full Re-Analysis</span>
            </button>
          )}
        </div>
      </div>

      {run && !isRunning && (
        <details key={run.id} className="border-b border-[var(--aegis-border)] px-5 py-2 text-xs">
          <summary className="cursor-pointer font-semibold">Cloud rule match · Hugging Face</summary>
          <form className="my-2 space-y-2" onSubmit={async event => {
            event.preventDefault();
            if (submitting) return;
            const form = event.currentTarget;
            const token = String(new FormData(form).get('token')).trim();
            setSubmitting(true);
            setMatchError('');
            try {
              const response = await fetch('/api/projects/'+encodeURIComponent(run.projectId)+'/cloud-rule-match', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({token, consent:true, snapshotId:run.snapshotId}),
              });
              if (response.status === 404) throw Error('This server needs the updated backend.');
              const data = await response.json();
              if (!response.ok) throw Error(data.error || 'Could not start matching.');
              form.reset();
              onCloudMatch(data.run);
            } catch (error) {
              setMatchError(error instanceof Error ? error.message : 'Could not start matching.');
            } finally { setSubmitting(false); }
          }}>
            <p>BART compares README candidates with route names. Code enforcement stays unverified. Up to 24 requests use your Hugging Face inference credits.</p>
            <label className="block"><input type="checkbox" required /> Send redacted README excerpts and route labels for this snapshot to Hugging Face for one run.</label>
            <input name="token" type="password" autoComplete="off" required placeholder="Hugging Face token" aria-label="Hugging Face token" className="rounded border bg-transparent px-2 py-1" />
            <button disabled={submitting} className="ml-2 rounded bg-[var(--aegis-accent)] px-3 py-1 text-black">Start cloud match</button>
            {matchError && <p role="alert">{matchError}</p>}
          </form>
        </details>
      )}
      {/* React Flow + Contextual Stage Inspector */}
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 min-w-0">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            nodesConnectable={false}
            elementsSelectable
            onNodeClick={(_ev, node) => setSelectedStageId(node.id)}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="var(--aegis-border)" gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap
              nodeColor={() => 'var(--aegis-accent)'}
              maskColor="rgba(128, 138, 152, 0.22)"
              style={{ backgroundColor: 'var(--aegis-panel)' }}
            />
          </ReactFlow>
        </div>

        {selectedStage && (
          <aside className="w-[340px] shrink-0 overflow-y-auto border-l border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-[var(--aegis-text-secondary)]">
                  {selectedStage.stageGroup} · Stage {selectedStage.stageId}
                </div>
                <h2 className="mt-0.5 text-sm font-semibold text-[var(--aegis-text)]">
                  {selectedStage.stageName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStageId(null)}
                aria-label="Close stage inspector"
                className="rounded p-1 text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2">
                <dt className="text-[var(--aegis-text-secondary)]">Status</dt>
                <dd className={`font-medium ${stageStatusColor(selectedStage.status)}`}>
                  {stageDisplayStatus(selectedStage)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2 tabular-nums">
                <dt className="text-[var(--aegis-text-secondary)]">{stageCounters[selectedStage.stageId][0]}</dt>
                <dd className="text-[var(--aegis-text)]">
                  {selectedStage.processedUnits}
                  {selectedStage.totalUnits !== null ? ` / ${selectedStage.totalUnits}` : ''}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2 tabular-nums">
                <dt className="text-[var(--aegis-text-secondary)]">{stageCounters[selectedStage.stageId][1]}</dt>
                <dd className="text-[var(--aegis-text)]">{selectedStage.evidenceCount}</dd>
              </div>
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2 tabular-nums">
                <dt className="text-[var(--aegis-text-secondary)]">Duration</dt>
                <dd className="text-[var(--aegis-text)]">
                  {selectedStage.durationMs === null ? 'Pending' : selectedStage.durationMs===0?'<1 ms':`${selectedStage.durationMs} ms`}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2 tabular-nums">
                <dt className="text-[var(--aegis-text-secondary)]">Started At</dt>
                <dd className="text-[var(--aegis-text)]">
                  {selectedStage.startedAt ? new Date(selectedStage.startedAt).toLocaleTimeString() : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2 tabular-nums">
                <dt className="text-[var(--aegis-text-secondary)]">Completed At</dt>
                <dd className="text-[var(--aegis-text)]">
                  {selectedStage.completedAt ? new Date(selectedStage.completedAt).toLocaleTimeString() : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--aegis-border)] pb-2">
                <dt className="text-[var(--aegis-text-secondary)]">Retry Eligible</dt>
                <dd className="text-[var(--aegis-text)]">
                  {selectedStage.retryEligible ? 'Yes' : 'No'}
                </dd>
              </div>
            </dl>

            {selectedStage.errorMessage && (
              <div className="mt-4 rounded-md border border-[var(--aegis-critical)]/40 bg-[var(--aegis-critical)]/10 p-3 text-xs text-[var(--aegis-critical)]">
                <div className="font-semibold">Stage Error</div>
                <div className="mt-1">{selectedStage.errorMessage}</div>
              </div>
            )}

            {selectedStage.limitations.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold text-[var(--aegis-text)]">Recorded Limitations</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[var(--aegis-text-secondary)]">
                  {selectedStage.limitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-4 text-[11px] text-[var(--aegis-text-secondary)]">
              Stages execute automatically as a durable pipeline. Individual stages cannot be manually triggered out of sequence.
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}

function stageStatusColor(status: string): string {
  if (status === 'COMPLETED') return 'text-[var(--aegis-accent)]';
  if (status === 'PARTIAL' || status === 'INTERRUPTED') return 'text-[var(--aegis-warning)]';
  if (status === 'FAILED' || status === 'CANCELED' || status === 'BLOCKED')
    return 'text-[var(--aegis-critical)]';
  if (status === 'QUEUED') return 'text-[var(--aegis-text-secondary)]';
  return 'text-[var(--aegis-info)]';
}
