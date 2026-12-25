import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  RefreshCw,
  Upload,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BaselineEntry, GeneratedPromptRecord, ReportRecord } from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

interface Props {
  runId: string;
  projectId: string | null;
  reports: ReportRecord[];
  prompts: GeneratedPromptRecord[];
  onReportsUpdated: (reports: ReportRecord[]) => void;
}

export function ReportsScreen({
  runId,
  projectId,
  reports,
  prompts,
  onReportsUpdated,
}: Props) {
  const baselineFileRef = useRef<HTMLInputElement>(null);

  async function handleBaselineImport(file: File) {
    if (!projectId) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const entries = Array.isArray(parsed)
        ? parsed
        : (parsed as { entries?: unknown })?.entries ?? [];
      const result = await api.putBaseline(projectId, entries as BaselineEntry[]);
      toast.success(`Baseline imported: ${result.entries.length} entries.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Baseline import failed.');
    }
  }
  const [expanded,setExpanded]=useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [activePromptTab, setActivePromptTab] = useState<
    'REMEDIATION_DYNAMIC' | 'UPGRADE_DYNAMIC'
  >('REMEDIATION_DYNAMIC');

  const readyReports = useMemo(
    () => reports.filter((r) => r.status === 'READY'),
    [reports],
  );

  const selectedPrompt = useMemo(
    () => prompts.find((p) => p.promptType === activePromptTab) || prompts.find(p=>p.promptType!=='UNIVERSAL_RESTRUCTURING') || null,
    [prompts, activePromptTab],
  );

  async function handleRegenerate() {
    setRegenerating(true);
    try {
      const res = await api.regenerateReports(runId);
      onReportsUpdated(res.reports);
      if(res.reports.length!==3 || res.reports.some(r=>r.status!=='READY'))throw Error('Report validation failed. Check artifact details.');
      toast.success('All 3 DOCX reports regenerated and validated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Regeneration failed');
    } finally {
      setRegenerating(false);
    }
  }

  async function handleCopyPrompt(content: string, label: string) {
    try {
      await navigator.clipboard.writeText(content);
      toast.success(`Copied complete ${label} to clipboard.`);
    } catch {
      toast.error('Clipboard copy unavailable.');
    }
  }

  return (
    <div className="h-full w-full overflow-y-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-[var(--aegis-text)]">
            Engineering Reports & Prompts
          </h1>
          <p className="mt-0.5 text-xs text-[var(--aegis-text-secondary)]">
            {readyReports.length} of 3 downloads available. {reports.some(r=>r.summary.startsWith('Partial coverage'))?'Partial analysis. See the coverage notes on each cover.':'See each report for scope and limitations.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={regenerating}
            onClick={() => void handleRegenerate()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-3 text-xs font-medium text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
            <span>{regenerating ? 'Regenerating...' : 'Regenerate DOCX'}</span>
          </button>

          {projectId && (
            <>
              <a
                href={`/api/projects/${encodeURIComponent(projectId)}/baseline`}
                download={`AEGIS_Baseline_${projectId}.json`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-3 text-xs font-medium text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export baseline</span>
              </a>
              <button
                type="button"
                onClick={() => baselineFileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-3 text-xs font-medium text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import baseline</span>
              </button>
              <input
                ref={baselineFileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleBaselineImport(file);
                  event.target.value = '';
                }}
              />
            </>
          )}

          {readyReports.length === 3 && (
            <a
              href={`/api/analyses/${encodeURIComponent(runId)}/reports/archive`}
              download={`AEGIS_Reports_${runId}.zip`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-3.5 text-xs font-semibold text-[#101216] hover:opacity-90"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Download All (.zip)</span>
            </a>
          )}

          <div className="flex items-center gap-1.5">
            {(['sarif', 'json', 'csv'] as const).map((format) => (
              <a
                key={format}
                href={`/api/analyses/${encodeURIComponent(runId)}/export/${format}`}
                download={`AEGIS_${runId}.${format}`}
                className="inline-flex h-8 items-center rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-2.5 text-[11px] font-medium uppercase text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-text)]"
              >
                {format}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Primary DOCX Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {reports.length === 0 ? (
          <div className="col-span-3 rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-8 text-center text-xs text-[var(--aegis-text-secondary)]">
            Reports have not finished generating for this analysis run.
          </div>
        ) : (
          reports.map((report) => (
            <div
              key={report.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--aegis-info)]">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span>DOC 0{report.reportNumber}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      report.status === 'READY'
                        ? 'text-[var(--aegis-accent)]'
                        : 'text-[var(--aegis-critical)]'
                    }`}
                  >
                    {report.status==='READY' && report.summary.startsWith('Partial coverage')?'PARTIAL':report.status}
                  </span>
                </div>

                <h2 className="mt-2 text-sm font-semibold text-[var(--aegis-text)]">
                  {report.title}
                </h2>
                <div className="mt-1 break-all font-mono text-[11px] text-[var(--aegis-text-secondary)]">
                  {report.filename}
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
                  {report.summary}
                </p>

                <div className="mt-3 space-y-1 text-[11px] text-[var(--aegis-text-secondary)] tabular-nums">
                  <div>
                    Size: {(report.fileSizeBytes / 1024).toFixed(1)} KB · Sections:{' '}
                    {report.sectionCount}
                  </div>
                  <div className="truncate font-mono text-[10px]">
                    SHA-256: {report.sha256 ? `${report.sha256.slice(0, 20)}...` : 'N/A'}
                  </div>
                </div>

                {report.validationChecks.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-[var(--aegis-border)] pt-3">
                    <div className="text-[11px] font-semibold text-[var(--aegis-text)]">
                      OOXML Structural Validation
                    </div>
                    {report.validationChecks.map((chk, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                        {chk.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--aegis-accent)]" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--aegis-critical)]" />
                        )}
                        <span className="text-[var(--aegis-text-secondary)] truncate">
                          {chk.check}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {report.visualVerificationNote && (
                  <p className="mt-2 text-[10px] leading-relaxed text-[var(--aegis-text-secondary)]/80">
                    {report.visualVerificationNote}
                  </p>
                )}

                {report.errorMessage && (
                  <p className="mt-2 text-xs text-[var(--aegis-critical)]">
                    {report.errorMessage}
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--aegis-border)]">
                {report.status === 'READY' ? (
                  <a
                    href={`/api/reports/${encodeURIComponent(report.id)}/download`}
                    download={report.filename}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--aegis-accent)]/50 bg-[var(--aegis-bg)] px-3 py-2 text-xs font-medium text-[var(--aegis-accent)] hover:bg-[var(--aegis-accent)] hover:text-[#101216] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .docx</span>
                  </a>
                ) : (
                  <div className="text-center text-xs text-[var(--aegis-text-secondary)]">
                    Unavailable for download
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Complete Untruncated Prompt Viewers */}
      <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--aegis-border)] px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'REMEDIATION_DYNAMIC', label: 'Doc 01 · Dynamic Remediation Prompt' },
                { id: 'UPGRADE_DYNAMIC', label: 'Doc 02 · Dynamic Upgrade Prompt' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActivePromptTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activePromptTab === tab.id
                    ? 'bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
                    : 'text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {selectedPrompt && (
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-[var(--aegis-text-secondary)] tabular-nums">
                {selectedPrompt.charCount.toLocaleString()} chars · {selectedPrompt.templateVersion} ·{' '}
                <span
                  className={
                    selectedPrompt.validationPassed
                      ? 'text-[var(--aegis-accent)]'
                      : 'text-[var(--aegis-critical)]'
                  }
                >
                  {selectedPrompt.validationPassed ? 'Complete' : 'Validation warning'}
                </span>
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleCopyPrompt(selectedPrompt.content, selectedPrompt.title)
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 text-xs font-medium text-[var(--aegis-text)] hover:border-[var(--aegis-accent)]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Full Prompt</span>
              </button>
            </div>
          )}
        </div>

        <div className="p-5">
          {!selectedPrompt ? (
            <div className="text-xs text-[var(--aegis-text-secondary)]">
              No prompt generated for this tab yet.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedPrompt.validationNotes.length > 0 && (
                <div className="text-[11px] text-[var(--aegis-warning)]">
                  {selectedPrompt.validationNotes.join(' · ')}
                </div>
              )}
              <button className="text-xs underline" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Collapse prompt':'Expand full prompt'}</button>
              <pre aria-label="Full prompt" tabIndex={0} style={{maxHeight:expanded?'none':460}} className="break-words overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-4 font-mono text-[12px] leading-relaxed text-[var(--aegis-text)]">
                {selectedPrompt.content}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
