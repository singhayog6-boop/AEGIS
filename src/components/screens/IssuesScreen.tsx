import { Fragment, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, ChevronDown, ChevronRight, ExternalLink, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import type { BaselineEntry, BaselineKind, EvidenceRecord, FindingRecord } from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

interface Props {
  projectId: string | null;
  findings: FindingRecord[];
  evidence: EvidenceRecord[];
  onInspectSource: (filePath: string, lineNumber?: number) => void;
}

const BASELINE_LABELS: Record<BaselineKind, string> = {
  accepted_risk: 'Accepted risk',
  false_positive: 'False positive',
  will_fix: 'Will fix',
};

type SortKey = 'id' | 'severity' | 'title' | 'category' | 'confidence' | 'affectedFile' | 'detectionMethod';

const SEVERITY_RANK: Record<string, number> = {
  Critical: 5,
  High: 4,
  Medium: 3,
  Low: 2,
  Informational: 1,
};

const PAGE_SIZE = 15;

export function IssuesScreen({ projectId, findings, evidence, onInspectSource }: Props) {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [confidenceFilter, setConfidenceFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('severity');
  const [sortDesc, setSortDesc] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  // Local dispositions override the loaded values until the next refresh.
  const [baselineOverrides, setBaselineOverrides] = useState<Record<string, BaselineEntry | null>>({});
  const [baselineKind, setBaselineKind] = useState<BaselineKind>('accepted_risk');
  const [baselineReason, setBaselineReason] = useState('');
  const [savingBaseline, setSavingBaseline] = useState(false);

  useEffect(() => {
    setPageIndex(0);
    setSelectedFindingId(null);
    setExpandedGroups(new Set());
    setBaselineOverrides({});
  }, [findings]);

  const baselineOf = (finding: FindingRecord): BaselineEntry | null =>
    Object.prototype.hasOwnProperty.call(baselineOverrides, finding.id)
      ? baselineOverrides[finding.id]
      : finding.baseline ?? null;

  useEffect(() => {
    const selected = findings.find((f) => f.id === selectedFindingId);
    const effective = selected
      ? Object.prototype.hasOwnProperty.call(baselineOverrides, selected.id)
        ? baselineOverrides[selected.id]
        : selected.baseline ?? null
      : null;
    setBaselineKind(effective?.kind ?? 'accepted_risk');
    setBaselineReason('');
  }, [selectedFindingId, baselineOverrides, findings]);

  async function saveBaseline() {
    const selected = findings.find((f) => f.id === selectedFindingId);
    if (!projectId || !selected) return;
    setSavingBaseline(true);
    try {
      const res = await api.saveBaselineEntry(projectId, {
        fingerprint: selected.fingerprint,
        kind: baselineKind,
        reason: baselineReason.trim(),
        author: 'local-operator',
        expiresAt: null,
      });
      const entry = res.entries.find((item) => item.fingerprint === selected.fingerprint) ?? null;
      setBaselineOverrides((prev) => ({ ...prev, [selected.id]: entry }));
      setBaselineReason('');
      toast.success('Baseline disposition saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the baseline disposition.');
    } finally {
      setSavingBaseline(false);
    }
  }

  async function removeBaseline() {
    const selected = findings.find((f) => f.id === selectedFindingId);
    if (!projectId || !selected) return;
    setSavingBaseline(true);
    try {
      await api.deleteBaselineEntry(projectId, selected.fingerprint);
      setBaselineOverrides((prev) => ({ ...prev, [selected.id]: null }));
      toast.success('Baseline disposition removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the baseline disposition.');
    } finally {
      setSavingBaseline(false);
    }
  }

  const groups = useMemo(() => {
    const map = new Map<string, FindingRecord[]>();
    for (const finding of findings) {
      if (!finding.groupKey) continue;
      const list = map.get(finding.groupKey) ?? [];
      list.push(finding);
      map.set(finding.groupKey, list);
    }
    return map;
  }, [findings]);

  function toggleGroup(key: string) {
    setExpandedGroups((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const evidenceMap = useMemo(() => new Map(evidence.map((e) => [e.id, e])), [evidence]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = findings.filter((f) => {
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      if (confidenceFilter !== 'ALL' && f.confidence !== confidenceFilter) return false;
      if (
        q &&
        !f.id.toLowerCase().includes(q) &&
        !f.title.toLowerCase().includes(q) &&
        !f.category.toLowerCase().includes(q) &&
        !f.affectedFiles.some((af) => af.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      let cmp: number;
      if (sortKey === 'severity') {
        cmp = (SEVERITY_RANK[a.severity] || 0) - (SEVERITY_RANK[b.severity] || 0);
      } else if (sortKey === 'affectedFile') {
        cmp = (a.affectedFiles[0] || '').localeCompare(b.affectedFiles[0] || '');
      } else {
        cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      }
      return sortDesc ? -cmp : cmp;
    });
    return sorted;
  }, [findings, search, severityFilter, confidenceFilter, sortKey, sortDesc]);

  const pageCount = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const visibleRows = useMemo(
    () =>
      filteredAndSorted.slice(
        safePageIndex * PAGE_SIZE,
        safePageIndex * PAGE_SIZE + PAGE_SIZE,
      ),
    [filteredAndSorted, safePageIndex],
  );

  const selectedFinding = useMemo(
    () => findings.find((f) => f.id === selectedFindingId) || null,
    [findings, selectedFindingId],
  );

  const selectedGroup = selectedFinding?.groupKey ? groups.get(selectedFinding.groupKey) ?? [] : [];

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(key === 'severity');
    }
    setPageIndex(0);
  }

  return (
    <div className="flex h-full w-full overflow-hidden">
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold text-[var(--aegis-text)]">
              Existing Issues & Defects
            </h1>
            <p className="mt-0.5 text-xs text-[var(--aegis-text-secondary)] tabular-nums">
              Showing {filteredAndSorted.length} of {findings.length} evidenced findings
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aegis-text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPageIndex(0);
                }}
                placeholder="Search findings or file paths..."
                className="h-8 w-56 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] pl-8 pr-3 text-xs text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
              />
            </div>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setPageIndex(0);
              }}
              className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-2.5 text-xs text-[var(--aegis-text)]"
            >
              <option value="ALL">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
              <option value="Informational">Informational</option>
            </select>

            <select
              aria-label="Filter by confidence"
              value={confidenceFilter}
              onChange={(e) => {
                setConfidenceFilter(e.target.value);
                setPageIndex(0);
              }}
              className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-2.5 text-xs text-[var(--aegis-text)]"
            >
              <option value="ALL">All Confidence</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Probable">Probable</option>
              <option value="Suspected">Suspected</option>
              <option value="Inconclusive">Inconclusive</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)]">
          {visibleRows.length === 0 ? (
            <div className="p-10 text-center text-xs text-[var(--aegis-text-secondary)]">
              {findings.length === 0
                ? 'No existing defects were flagged in this analysis run.'
                : 'No findings match the current filter criteria.'}
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[var(--aegis-elevated)] text-[var(--aegis-text-secondary)]">
                <tr className="border-b border-[var(--aegis-border)]">
                  {(
                    [
                      ['id', 'ID'],
                      ['severity', 'Severity'],
                      ['title', 'Title'],
                      ['category', 'Category'],
                      ['confidence', 'Confidence'],
                      ['affectedFile', 'Affected File'],
                      ['detectionMethod', 'Detection Method'],
                    ] as Array<[SortKey, string]>
                  ).map(([key, label]) => (
                    <th
                      key={key}
                      onClick={() => toggleSort(key)}
                      className="cursor-pointer select-none px-3 py-2.5 font-medium whitespace-nowrap hover:text-[var(--aegis-text)]"
                    >
                      <div className="inline-flex items-center gap-1">
                        <span>{label}</span>
                        <ArrowUpDown className="h-3 w-3 opacity-50" />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--aegis-border)]">
                {visibleRows.map((row) => {
                  const group = row.groupKey ? groups.get(row.groupKey) ?? [] : [];
                  const children = group.filter((member) => member.id !== row.id);
                  const expanded = expandedGroups.has(row.groupKey);
                  return (
                    <Fragment key={row.id}>
                      <tr
                        onClick={() => setSelectedFindingId(row.id)}
                        className={`cursor-pointer transition-colors ${
                          selectedFindingId === row.id
                            ? 'bg-[var(--aegis-elevated)]'
                            : 'hover:bg-[var(--aegis-elevated)]/50'
                        }`}
                      >
                        <td className="px-3 py-2.5 align-top font-mono text-[11px]">
                          <div className="flex items-center gap-1">
                            {children.length > 0 ? (
                              <button
                                type="button"
                                aria-label={expanded ? `Collapse group of ${group.length}` : `Expand group of ${group.length}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  toggleGroup(row.groupKey);
                                }}
                                className="rounded p-0.5 hover:bg-[var(--aegis-elevated)]"
                              >
                                {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                              </button>
                            ) : (
                              <span className="w-4" />
                            )}
                            <span>{row.id}</span>
                            {group.length > 1 && (
                              <span className="rounded bg-[var(--aegis-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--aegis-text-secondary)]">
                                {group.length} locations
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <span className={`font-medium ${severityColor(row.severity)}`}>
                            {row.severity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-top font-medium text-[var(--aegis-text)]">
                          {row.title}
                          {baselineOf(row) && (
                            <span className="ml-1.5 rounded bg-[var(--aegis-elevated)] px-1.5 py-0.5 text-[10px] font-normal text-[var(--aegis-warning)]">
                              {BASELINE_LABELS[baselineOf(row)!.kind]}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top text-[var(--aegis-text-secondary)]">
                          {row.category}
                        </td>
                        <td className="px-3 py-2.5 align-top text-[var(--aegis-text-secondary)]">
                          {row.confidence}
                        </td>
                        <td className="px-3 py-2.5 align-top font-mono text-[11px] text-[var(--aegis-text-secondary)]">
                          {row.affectedFiles[0] || ''}
                        </td>
                        <td className="px-3 py-2.5 align-top text-[var(--aegis-text-secondary)]">
                          {row.detectionMethod}
                        </td>
                      </tr>
                      {expanded && children.map((child) => (
                        <tr
                          key={child.id}
                          onClick={() => setSelectedFindingId(child.id)}
                          className="cursor-pointer bg-[var(--aegis-bg)]/40 text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)]/50"
                        >
                          <td className="px-3 py-2 pl-9 align-top font-mono text-[11px]">↳ {child.id}</td>
                          <td className="px-3 py-2 align-top">{child.severity}</td>
                          <td className="px-3 py-2 align-top" colSpan={2}>{child.title}</td>
                          <td className="px-3 py-2 align-top">{child.confidence}</td>
                          <td className="px-3 py-2 align-top font-mono text-[11px]">{child.affectedFiles[0] || ''}</td>
                          <td className="px-3 py-2 align-top">{child.detectionMethod}</td>
                        </tr>
                      ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {pageCount > 1 && (
          <div className="mt-3 flex items-center justify-between text-xs text-[var(--aegis-text-secondary)] tabular-nums">
            <span>
              Page {safePageIndex + 1} of {pageCount}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePageIndex <= 0}
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                className="rounded border border-[var(--aegis-border)] px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePageIndex >= pageCount - 1}
                onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
                className="rounded border border-[var(--aegis-border)] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Contextual Finding Inspector */}
      {selectedFinding && (
        <aside className="w-[380px] shrink-0 overflow-y-auto border-l border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono text-[var(--aegis-text-secondary)]">
                {selectedFinding.id} · {selectedFinding.category}
              </div>
              <h2 className="mt-1 text-sm font-semibold text-[var(--aegis-text)]">
                {selectedFinding.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFindingId(null)}
              aria-label="Close finding inspector"
              className="rounded p-1 text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-[var(--aegis-text-secondary)]">
            <span className={`font-semibold ${severityColor(selectedFinding.severity)}`}>
              {selectedFinding.severity}
            </span>
            <span>·</span>
            <span>{selectedFinding.confidence}</span>
            <span>·</span>
            <span>{selectedFinding.isStaticEvidence ? 'Static Evidence' : 'Runtime'}</span>
          </div>

          <div className="mt-3 rounded border border-[var(--aegis-border)] p-3 text-xs">
            <div className="font-semibold text-[var(--aegis-text)]">Baseline disposition</div>
            <div className="mt-1 text-[var(--aegis-text-secondary)]">
              {baselineOf(selectedFinding)
                ? `${BASELINE_LABELS[baselineOf(selectedFinding)!.kind]} · ${baselineOf(selectedFinding)!.author} · ${baselineOf(selectedFinding)!.reason}`
                : 'No disposition recorded. The finding stays open.'}
            </div>
            {projectId && (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Baseline kind"
                    value={baselineKind}
                    onChange={(event) => setBaselineKind(event.target.value as BaselineKind)}
                    className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-xs text-[var(--aegis-text)]"
                  >
                    <option value="accepted_risk">Accepted risk</option>
                    <option value="false_positive">False positive</option>
                    <option value="will_fix">Will fix</option>
                  </select>
                  <input
                    value={baselineReason}
                    onChange={(event) => setBaselineReason(event.target.value)}
                    placeholder="Reason (required)"
                    aria-label="Baseline reason"
                    className="h-8 min-w-[180px] flex-1 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-xs text-[var(--aegis-text)]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={savingBaseline || baselineReason.trim().length < 3}
                    onClick={() => void saveBaseline()}
                    className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-elevated)] px-3 py-1.5 text-xs text-[var(--aegis-text)] hover:border-[var(--aegis-accent)] disabled:opacity-50"
                  >
                    {savingBaseline ? 'Saving…' : 'Save disposition'}
                  </button>
                  {baselineOf(selectedFinding) && (
                    <button
                      type="button"
                      disabled={savingBaseline}
                      onClick={() => void removeBaseline()}
                      className="rounded-md border border-[var(--aegis-border)] px-3 py-1.5 text-xs text-[var(--aegis-text-secondary)] hover:border-[var(--aegis-critical)] disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {selectedGroup.length > 1 && (
            <div className="mt-3">
              <div className="text-xs font-semibold text-[var(--aegis-text)]">Group · {selectedGroup.length} locations</div>
              <div className="mt-1.5 space-y-1">
                {selectedGroup.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedFindingId(member.id)}
                    className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left font-mono text-[11px] ${
                      member.id === selectedFinding.id
                        ? 'border-[var(--aegis-accent)] text-[var(--aegis-accent)]'
                        : 'border-[var(--aegis-border)] text-[var(--aegis-text-secondary)] hover:border-[var(--aegis-accent)]'
                    }`}
                  >
                    <span className="truncate">{member.id}</span>
                    <span className="ml-2 shrink-0 truncate">{member.affectedFiles[0] || ''}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3 rounded border border-[var(--aegis-border)] p-3 text-xs">
            <div className="font-semibold text-[var(--aegis-text)]">Why this finding</div>
            <div className="mt-1 text-[var(--aegis-text-secondary)]">
              <span className="font-medium text-[var(--aegis-text)]">Rule:</span> {selectedFinding.detectionMethod}
            </div>
            <div className="mt-1 text-[var(--aegis-text-secondary)]">
              <span className="font-medium text-[var(--aegis-text)]">Confidence score:</span> {selectedFinding.confidenceScore.toFixed(2)} / 1
            </div>
            {selectedFinding.confidenceFactors.length > 0 ? (
              <ul className="mt-1 space-y-0.5">
                {selectedFinding.confidenceFactors.map((factor) => (
                  <li key={factor.id} className="text-[var(--aegis-text-secondary)]">
                    <span className="text-[var(--aegis-text)]">{factor.label}</span>{' '}
                    ({factor.weight >= 0 ? '+' : ''}{factor.weight}) · {factor.observed}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-1 text-[var(--aegis-text-secondary)]">No calibration factors were recorded for this run.</div>
            )}
            <div className="mt-1 text-[var(--aegis-text-secondary)]">
              <span className="font-medium text-[var(--aegis-text)]">AI reviewer verdict:</span>{' '}
              Not verified. No AI verdict is stored for this finding; AI review runs on evidence and only the deterministic investigator assigns confidence.
            </div>
            <div className="mt-1 text-[var(--aegis-text-secondary)]">
              <span className="font-medium text-[var(--aegis-text)]">Report references:</span> Document 01 · Section 7 (Issue Inventory), Section 8 (Detailed Descriptions), Section 11 (Recommended Solutions).
            </div>
          </div>

          <div className="mt-4 space-y-4 text-xs">
            <div>
              <div className="font-semibold text-[var(--aegis-text)]">Source Locations</div>
              <div className="mt-1.5 space-y-1">
                {(selectedFinding.sourceRanges.length > 0
                  ? selectedFinding.sourceRanges
                  : selectedFinding.affectedFiles.map((f) => ({
                      filePath: f,
                      startLine: 1,
                      endLine: 1,
                    }))
                ).map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onInspectSource(r.filePath, r.startLine)}
                    className="flex w-full items-center justify-between rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--aegis-accent)] hover:border-[var(--aegis-accent)]"
                  >
                    <span className="truncate">
                      {r.filePath}:{r.startLine}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {selectedFinding.evidenceIds.length > 0 && (
              <div>
                <div className="font-semibold text-[var(--aegis-text)]">Captured Evidence</div>
                <div className="mt-0.5 text-[10px] text-[var(--aegis-text-secondary)]">Excerpts are stored after secret redaction.</div>
                <div className="mt-1.5 space-y-2">
                  {selectedFinding.evidenceIds.map((evId) => {
                    const ev = evidenceMap.get(evId);
                    if (!ev) return null;
                    return (
                      <div
                        key={evId}
                        className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-2.5"
                      >
                        <div className="text-[10px] font-mono text-[var(--aegis-text-secondary)]">
                          {ev.id} · {ev.filePath}:{ev.startLine}-{ev.endLine}
                        </div>
                        <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-[var(--aegis-text)]">
                          {ev.excerpt}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <InspectorSection title="Current Implementation" body={selectedFinding.currentImplementation} />
            <InspectorSection title="Expected Behavior" body={selectedFinding.expectedBehavior} />
            <InspectorSection title="Root Cause" body={selectedFinding.rootCause} />
            <InspectorSection
              title="Technical & User Impact"
              body={`${selectedFinding.technicalImpact} ${selectedFinding.userImpact}`}
            />
            <InspectorSection title="Recommended Correction" body={selectedFinding.recommendedCorrection} />
            <InspectorSection title="Regression Risks" body={selectedFinding.regressionRisks} />
            <InspectorSection
              title="Verification Instructions"
              body={selectedFinding.verificationInstructions}
            />
          </div>
        </aside>
      )}
    </div>
  );
}

function InspectorSection({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <div className="font-semibold text-[var(--aegis-text)]">{title}</div>
      <p className="mt-1 leading-relaxed text-[var(--aegis-text-secondary)]">{body}</p>
    </div>
  );
}

function severityColor(sev: string): string {
  if (sev === 'Critical') return 'text-[var(--aegis-critical)]';
  if (sev === 'High' || sev === 'Medium') return 'text-[var(--aegis-warning)]';
  if (sev === 'Low') return 'text-[var(--aegis-info)]';
  return 'text-[var(--aegis-text-secondary)]';
}
