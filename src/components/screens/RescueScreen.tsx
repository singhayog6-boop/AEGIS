import { useEffect, useState } from 'react';
import { ClipboardList, Download, FileText, ListChecks } from 'lucide-react';
import type { RescueReport, RescueTask } from '../../../shared/rescuePlaybook.ts';
import { api } from '../../lib/api.ts';

interface Props {
  runId: string | null;
}

export function RescueScreen({ runId }: Props) {
  const [report, setReport] = useState<RescueReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [openTask, setOpenTask] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    if (!runId) { setReport(null); return; }
    setLoading(true);
    setError(null);
    api.getRescuePlaybook(runId)
      .then((data) => { if (!stale) setReport(data.report); })
      .catch((err) => {
        if (stale) return;
        setReport(null);
        setError(err instanceof Error && err.name === 'AbortError'
          ? 'AI did not respond in time. Connect/check the provider in AI Setup, then retry.'
          : err instanceof Error ? err.message : 'AI is required to build this playbook.');
      })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [runId, attempt]);

  const download = (name: string, content: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!runId) {
    return <div className="flex h-full items-center justify-center p-8 text-xs text-[var(--aegis-text-secondary)]">Open a completed analysis run to view the Rescue Playbook.</div>;
  }

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-[1400px] space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-[22px] font-semibold text-[var(--aegis-text)]">
              <ClipboardList className="h-5 w-5 text-[var(--aegis-accent)]" />
              Rescue Playbook
            </h1>
            <p className="mt-1 text-xs text-[var(--aegis-text-secondary)]">
              Phase 0–13 · ROADMAP · one executable prompt per task — generated from this run's evidence.
            </p>
          </div>
          {report && (
            <div className="flex gap-2">
              <button type="button" onClick={() => download('ROADMAP.md', report.roadmap)} className={buttonClass}>
                <Download className="h-3 w-3" /> ROADMAP.md
              </button>
              <button
                type="button"
                onClick={() => download('TASKS.md', report.tasks.map((t) => `## ${t.id} ${t.title}\n\n${t.prompt}`).join('\n\n---\n\n'))}
                className={buttonClass}
              >
                <Download className="h-3 w-3" /> TASKS.md
              </button>
            </div>
          )}
        </div>

        {loading && !report && <div className="text-xs text-[var(--aegis-text-secondary)]">Building playbook with the connected AI…</div>}
        {!loading && error && (
          <div className="rounded-lg border border-[var(--aegis-warning)]/40 bg-[var(--aegis-warning)]/10 p-4 text-xs text-[var(--aegis-warning)]">
            <div>{error}</div>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className={`${buttonClass} mt-3`}>Retry with AI</button>
          </div>
        )}
        {report && (
          <>
            <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 text-xs text-[var(--aegis-text-secondary)]">
              <div><strong className="text-[var(--aegis-text)]">{report.generatedBy === 'ai' ? `AI-guided by ${report.model}` : 'Deterministic baseline'}</strong> · {report.facts.projectName} · {report.phases.length} phases · {report.tasks.length} tasks</div>
              <div className="mt-1">{report.note}</div>
            </div>

            <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
              <h2 className="text-sm font-semibold text-[var(--aegis-text)]">Agency brains & audit deliverables</h2>
              <div className="mt-2 text-[11px] text-[var(--aegis-text-secondary)]">
                <strong className="text-[var(--aegis-text)]">Active specialists:</strong> {report.domainBrains.join(', ')}
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1 text-[11px] text-[var(--aegis-text-secondary)] md:grid-cols-2 xl:grid-cols-3">
                {report.auditFiles.map((file) => <div key={file} className="font-mono">/audit/{file}</div>)}
              </div>
              <div className="mt-3">
                <div className="text-[11px] font-semibold text-[var(--aegis-text)]">Business questions (batch) with default assumptions</div>
                <div className="mt-1 space-y-1">
                  {report.businessQuestions.map((q) => (
                    <div key={q.question} className="text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
                      • {q.question} <span className="text-[var(--aegis-text)]">→ {q.assumption}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-[var(--aegis-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--aegis-text)]">Seven working categories</h2>
              </div>
              <p className="mt-1 text-[11px] text-[var(--aegis-text-secondary)]">The agency brain explains the engagement in this order: foundation, must-have features, layer improvements, integrations, management panels, verification, and production handover.</p>
              <div className="mt-3 space-y-2">
                {report.categories.map((category) => (
                  <details key={category.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--aegis-text)]">
                      {category.id}. {category.title} <span className="font-normal text-[var(--aegis-text-secondary)]">· {category.status}</span>
                    </summary>
                    <div className="mt-2 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{category.purpose}</div>
                    <ol className="mt-2 space-y-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
                      {category.steps.map((step, i) => <li key={step} className="flex gap-2"><span className="font-mono text-[var(--aegis-text)]">{i + 1}.</span><span>{step}</span></li>)}
                    </ol>
                    <div className="mt-2 font-mono text-[10px] text-[var(--aegis-text-secondary)]">Outputs: {category.deliverables.join(', ')}</div>
                  </details>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--aegis-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--aegis-text)]">Phase reports</h2>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {report.phases.map((phase) => (
                  <div key={phase.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                    <div className="text-xs font-semibold text-[var(--aegis-text)]">{phase.id} · {phase.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--aegis-text-secondary)]">{phase.output}</div>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-[11px] text-[var(--aegis-accent)]">Read report</summary>
                      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap text-[10px] leading-relaxed text-[var(--aegis-text-secondary)]">{phase.content}</pre>
                    </details>
                    <button type="button" onClick={() => navigator.clipboard.writeText(phase.content)} className={`${buttonClass} mt-2`}>Copy report</button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-[var(--aegis-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--aegis-text)]">Executable tasks</h2>
              </div>
              <div className="mt-3 space-y-2">
                {report.tasks.length === 0 ? (
                  <div className="text-xs text-[var(--aegis-text-secondary)]">No confirmed findings or capability gaps were recorded in this run.</div>
                ) : report.tasks.map((task: RescueTask) => (
                  <div key={task.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)]">
                    <button type="button" onClick={() => setOpenTask(openTask === task.id ? null : task.id)} className="flex w-full items-center justify-between gap-2 p-3 text-left">
                      <span className="text-xs font-semibold text-[var(--aegis-text)]">{task.id} · {task.title}</span>
                      <span className="text-[10px] text-[var(--aegis-text-secondary)]">{task.wave} · {task.owner} · {task.effort}</span>
                    </button>
                    {openTask === task.id && (
                      <div className="border-t border-[var(--aegis-border)] p-3">
                        <div className="text-[11px] text-[var(--aegis-text-secondary)]">Goal: {task.goal}</div>
                        <div className="mt-1 text-[11px] text-[var(--aegis-text-secondary)]">Depends on: {task.dependsOn.join(', ') || 'none'} · Linked: {task.linked.join(', ') || '-'}</div>
                        <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded bg-[var(--aegis-panel)] p-3 text-[10px] leading-relaxed text-[var(--aegis-text)]">{task.prompt}</pre>
                        <button type="button" onClick={() => navigator.clipboard.writeText(task.prompt)} className={`${buttonClass} mt-2`}>Copy prompt</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

const buttonClass = 'inline-flex items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)]';
