import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FolderTree,
  Layers,
  MonitorCheck,
  Rocket,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { ProductAssessment } from '../../../server/analysis/productIntelligence.ts';
import type { EngineeringBoard } from '../../../shared/engineeringBoard.ts';
import {
  AUDIT_DEBUG_STEPS,
  explainTechnology,
  folderGroups,
  SCREEN_TEST_CHECKLIST,
} from '../../../shared/vibeGuide.ts';
import {
  ENGINEERING_CHECKS,
  ENGINEERING_GROUPS,
  buildEngineeringIntegrationPrompt,
  engineeringEvidenceTarget,
  engineeringStatus,
  type EngineeringGroup,
} from '../../../shared/engineeringChecklist.ts';
import {
  buildStandardsIntegrationPrompt,
  evaluateProfessionalStandards,
  standardCounts,
  STANDARD_GROUPS,
  type StandardGroup,
  type StandardStatus,
} from '../../../shared/professionalStandards.ts';
import type { ScreenId, AnalysisRunRecord, EngineeringCapabilityRecord, FindingRecord, ImportedFileRecord, SnapshotRecord, TechDetectionRecord } from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

interface VibeData {
  browser: {
    tested: boolean;
    entry: string | null;
    pages: Array<{ path: string; status: number; title: string; hasContent: boolean }>;
    brokenLinks: string[];
    note: string;
  } | null;
  routeReview: {
    state: string;
    modelDiagnostic: string | null;
    coverage: Record<string, number | string[] | undefined> | null;
    routes: Array<{ label: string; outcome: string; checks: string[] }>;
    ruleCount: number;
  } | null;
  purpose: string | null;
  intendedUsers: string | null;
  coverageNotes: string[];
}

interface Props {
  projectName: string;
  snapshot: (SnapshotRecord & { technologies?: TechDetectionRecord[]; detectedStack?: string[] }) | null;
  run: AnalysisRunRecord | null;
  files: ImportedFileRecord[];
  findings: FindingRecord[];
  capabilities: EngineeringCapabilityRecord[];
  product: ProductAssessment | null;
  onInspectSource: (filePath: string, lineNumber?: number) => void;
  onNavigate: (screen: ScreenId) => void;
}

const GAP_STATUSES = new Set(['MISSING', 'PARTIAL', 'DEFECTIVE', 'UNKNOWN']);

export function VibeProScreen({
  projectName,
  snapshot,
  run,
  files,
  findings,
  capabilities,
  product,
  onInspectSource,
  onNavigate,
}: Props) {
  const [guide, setGuide] = useState<VibeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState(false);
  const [engGroup, setEngGroup] = useState<'ALL' | EngineeringGroup>('ALL');
  const [expandedCheck, setExpandedCheck] = useState<string | null>(null);
  const [standardFilter, setStandardFilter] = useState<'ALL' | 'GAPS' | StandardGroup>('ALL');
  const [expandedStandard, setExpandedStandard] = useState<string | null>(null);
  const [promptKind, setPromptKind] = useState<'standards' | 'engineering' | 'board' | null>(null);
  const [board, setBoard] = useState<EngineeringBoard | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [boardAttempt, setBoardAttempt] = useState(0);
  const [promptCopied, setPromptCopied] = useState(false);

  useEffect(() => {
    let stale = false;
    if (!run) {
      setGuide(null);
      return;
    }
    setLoading(true);
    api.getVibeGuide(run.id)
      .then((data) => { if (!stale) setGuide(data as VibeData); })
      .catch(() => { if (!stale) setGuide(null); })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [run?.id]);

  // The engineering board is generated automatically after upload — no extra
  // button is needed to get the specialist plan.
  useEffect(() => {
    let stale = false;
    if (!run) { setBoard(null); return; }
    setBoardLoading(true);
    setBoardError(null);
    api.getEngineeringBoard(run.id)
      .then((data) => { if (!stale) setBoard(data.board); })
      .catch((err) => {
        if (stale) return;
        setBoard(null);
        setBoardError(err instanceof Error && err.name === 'AbortError'
          ? 'AI did not respond in time. Check AI Setup, then retry.'
          : err instanceof Error ? err.message : 'AI is required for this plan.');
      })
      .finally(() => { if (!stale) setBoardLoading(false); });
    return () => { stale = true; };
  }, [run?.id, boardAttempt]);

  const meaningful = useMemo(() => files.filter((f) => !f.excluded), [files]);
  const groups = useMemo(() => folderGroups(meaningful.map((f) => f.relativePath)), [meaningful]);
  const tech = useMemo(() => {
    const names = snapshot?.technologies?.map((t) => t.name) || snapshot?.detectedStack || [];
    return [...new Set(names.filter(Boolean))];
  }, [snapshot]);
  const gaps = useMemo(
    () => capabilities.filter((c) => c.applicable && GAP_STATUSES.has(c.status))
      .sort((a, b) => ({ P0: 0, P1: 1, P2: 2, P3: 3, 'N/A': 4 }[a.priority] ?? 5) - ({ P0: 0, P1: 1, P2: 2, P3: 3, 'N/A': 4 }[b.priority] ?? 5)),
    [capabilities],
  );
  const broken = useMemo(
    () => findings.filter((f) => f.confidence === 'Confirmed').slice(0, 12),
    [findings],
  );
  const frontends = useMemo(
    () => meaningful.filter((f) => f.category === 'Frontend source').slice(0, 40),
    [meaningful],
  );
  const departments = product?.departments ?? [];
  // Section 3 is the applicable-engineering checklist only. Capabilities
  // marked NOT_APPLICABLE are excluded so they do not look like missing work.
  const engineeringRows = useMemo(() => capabilities.filter((c) => c.status !== 'NOT_APPLICABLE').map((c) => {
    const def = ENGINEERING_CHECKS[c.capabilityId];
    const evidence = (c.supportingEvidence ?? []).slice(0, 3);
    const target = evidence.map(engineeringEvidenceTarget).find(Boolean) ?? null;
    return {
      id: c.id || c.capabilityId,
      capabilityId: c.capabilityId,
      group: def?.group ?? 'Testing & quality',
      check: def?.check ?? c.name,
      why: def?.why ?? c.technicalImportance,
      status: engineeringStatus(c.status),
      applicable: c.applicable,
      evidence,
      target,
      verify: c.testStrategy ?? '',
      acceptance: c.acceptanceCriteria?.[0] ?? '',
    };
  }).sort((a, b) => {
    const ga = ENGINEERING_GROUPS.indexOf(a.group);
    const gb = ENGINEERING_GROUPS.indexOf(b.group);
    return (ga < 0 ? 99 : ga) - (gb < 0 ? 99 : gb) || a.check.localeCompare(b.check);
  }), [capabilities]);
  const engineeringVisible = useMemo(
    () => engGroup === 'ALL' ? engineeringRows : engineeringRows.filter((r) => r.group === engGroup),
    [engineeringRows, engGroup],
  );
  const engineeringCounts = useMemo(() => ({
    evidenced: engineeringRows.filter((r) => r.status.tone === 'ok').length,
    verify: engineeringRows.filter((r) => r.status.tone === 'warn').length,
    gap: engineeringRows.filter((r) => r.status.tone === 'critical').length,
    notVerified: engineeringRows.filter((r) => r.status.tone === 'muted').length,
  }), [engineeringRows]);
  const standards = useMemo(
    () => evaluateProfessionalStandards({ capabilities, findings, files }),
    [capabilities, findings, files],
  );
  const standardTotals = useMemo(() => standardCounts(standards), [standards]);
  const visibleStandards = useMemo(() => standards.filter((s) => {
    if (standardFilter === 'ALL') return true;
    if (standardFilter === 'GAPS') return s.status === 'gap' || s.status === 'partial' || s.status === 'unverified' || s.status === 'signal';
    return s.group === standardFilter;
  }), [standards, standardFilter]);
  const requiredCount = useMemo(() => standards.filter((s) => s.required && s.status !== 'evidenced').length, [standards]);
  const integrationPrompt = useMemo(
    () => buildStandardsIntegrationPrompt(projectName, standards, {
      purpose: guide?.purpose || snapshot?.projectPurpose || undefined,
      technologies: tech,
      folderMap: groups,
      meaningfulFiles: meaningful.length,
    }),
    [projectName, standards, guide?.purpose, snapshot?.projectPurpose, tech, groups, meaningful.length],
  );
  const engineeringPrompt = useMemo(
    () => buildEngineeringIntegrationPrompt(projectName, engineeringRows.map((r) => ({
      check: r.check,
      group: r.group,
      statusLabel: r.status.label,
      why: r.why,
      verify: r.verify,
      acceptance: r.acceptance,
      evidence: r.evidence,
      target: r.target,
    })), {
      purpose: guide?.purpose || snapshot?.projectPurpose || undefined,
      technologies: tech,
      folderMap: groups,
      meaningfulFiles: meaningful.length,
    }),
    [projectName, engineeringRows, guide?.purpose, snapshot?.projectPurpose, tech, groups, meaningful.length],
  );
  const activePrompt = promptKind === 'engineering'
    ? engineeringPrompt
    : promptKind === 'board'
      ? (board?.applyPrompt || '')
      : integrationPrompt;
  const auditText = useMemo(
    () => AUDIT_DEBUG_STEPS.map((s) => `${s.title}: ${s.body}`).join('\n'),
    [],
  );

  const steps: Array<{ title: string; body: string; screen?: ScreenId }> = [
    { title: '1. Understand the structure', body: 'Which file lives in which folder, and what each part is responsible for. Do not edit code before you understand the structure.', screen: 'explorer' },
    { title: '2. Understand the technology', body: 'Which tools and frameworks this project uses, and what each one does.', screen: 'architecture' },
    { title: '3. Test every screen', body: 'AEGIS opened the site in a browser. Now you test every screen, button and form yourself.', screen: 'overview' },
    { title: '4. Fix confirmed defects', body: 'Confirmed issues with file and line numbers. Fix one item at a time.', screen: 'issues' },
    { title: '5. Build what is missing', body: 'Missing and partial capabilities — this is your professional-readiness roadmap.', screen: 'gaps' },
    { title: '6. Report in the correct format', body: 'Record each fix using the audit/debug format on this screen — write "Not verified" for anything untested.' },
  ];

  const copyAudit = async () => {
    try {
      await navigator.clipboard.writeText(auditText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(activePrompt);
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 1800);
    } catch {
      setPromptCopied(false);
    }
  };

  const downloadPrompt = () => {
    const blob = new Blob([activePrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${projectName.replace(/[^a-z0-9_-]+/gi, '_')}_gap_closure_prompt.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!run) {
    return (
      <div className="flex h-full w-full items-center justify-center p-8 text-xs text-[var(--aegis-text-secondary)]">
        Open an analysis run first to view the Vibe → Pro guide.
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-[1500px] space-y-5 p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-[22px] font-semibold text-[var(--aegis-text)]">
              <Rocket className="h-5 w-5 text-[var(--aegis-accent)]" />
              Vibe → Pro
            </h1>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
              A practical roadmap for turning {projectName} into a professional codebase — in plain language, backed by evidence.
              Anything that was not tested is explicitly marked <strong>Not verified</strong>.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-3 py-2 text-[11px] text-[var(--aegis-text-secondary)]">
            <div>Run <span className="font-mono text-[var(--aegis-text)]">{run.id}</span></div>
            <div>Status <span className="font-semibold text-[var(--aegis-text)]">{run.status}</span></div>
            <div>{meaningful.length} meaningful files · {findings.length} findings</div>
          </div>
        </div>

        {loading && (
          <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 text-xs text-[var(--aegis-text-secondary)]">
            Live browser verification loading…
          </div>
        )}

        {/* AI Engineering Board */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionTitle
              icon={Boxes}
              title="AI Engineering Board"
              subtitle="Eleven specialist brains turn this analysis into one professional plan. Generated automatically after upload."
            />
            <button
              type="button"
              disabled={!board?.applyPrompt}
              onClick={() => setPromptKind('board')}
              className={navButton}
            >
              Apply this plan <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {boardLoading && !board && (
            <div className="mt-3 text-xs text-[var(--aegis-text-secondary)]">
              Planning with the connected AI… This needs a connected model and can take up to about 95 seconds.
              If the free pool is rate limited you will get an explicit error with a Retry button, never a
              deterministic plan presented as AI output.
            </div>
          )}
          {!boardLoading && boardError && (
            <div className="mt-3 rounded-md border border-[var(--aegis-warning)]/40 bg-[var(--aegis-warning)]/10 p-3 text-xs text-[var(--aegis-warning)]">
              <div>{boardError}</div>
              <button type="button" onClick={() => setBoardAttempt((n) => n + 1)} className={`${navButton} mt-2`}>Retry with AI</button>
            </div>
          )}
          {board && (
            <>
              <div className="mt-3 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                <div className="text-[11px] font-semibold text-[var(--aegis-text)]">Reference model: {board.comparison.reference}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{board.integratedSummary}</div>
                <div className="mt-1 text-[10px] text-[var(--aegis-text-secondary)]">
                  {board.generatedBy === 'ai' ? `AI-guided by ${board.model}` : 'Deterministic baseline'} · {board.note}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {board.brains.map((brain) => (
                  <div key={brain.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--aegis-text)]">{brain.name}</span>
                      <span className={stdBadge(brain.status === 'evidenced' ? 'evidenced' : brain.status === 'signal' ? 'signal' : 'unverified')}>
                        {brain.status === 'evidenced' ? 'Evidenced' : brain.status === 'signal' ? 'Signal' : 'Not verified'}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-[var(--aegis-text-secondary)]">{brain.role}</div>
                    <div className="mt-1.5 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
                      <span className="font-semibold text-[var(--aegis-text)]">Current: </span>{brain.current}
                    </div>
                    <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
                      <span className="font-semibold text-[var(--aegis-text)]">Next: </span>{brain.recommendations.slice(0, 2).join(' | ')}
                    </div>
                    {brain.files.length > 0 && (
                      <div className="mt-1 font-mono text-[10px] text-[var(--aegis-text-secondary)]">{brain.files.slice(0, 2).join(', ')}</div>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold text-[var(--aegis-text)]">Connected roadmap</div>
                  <div className="mt-1.5 space-y-1.5">
                    {board.roadmap.map((phase) => (
                      <div key={phase.phase} className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-2 text-[11px]">
                        <div className="font-semibold text-[var(--aegis-text)]">Phase {phase.phase} · {phase.title}</div>
                        <div className="mt-0.5 text-[var(--aegis-text-secondary)]">{phase.items.slice(0, 3).join('; ') || phase.goal}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--aegis-text)]">Admin console plan</div>
                  <div className="mt-1.5 space-y-1.5">
                    {board.adminPanels.map((panel) => (
                      <div key={panel.name} className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-2 text-[11px]">
                        <div className="font-semibold text-[var(--aegis-text)]">{panel.name}</div>
                        <div className="text-[var(--aegis-text-secondary)]">{panel.users} · {panel.actions.join(', ')}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
                {board.comparison.caveat}
              </p>
            </>
          )}
        </section>

        {/* Order */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={Rocket} title="Recommended working order" subtitle="Understand first, then change, then test — never the reverse." />
          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {steps.map((step) => (
              <div key={step.title} className="flex items-start gap-3 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--aegis-text)]">{step.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{step.body}</div>
                  {step.screen && (
                    <button
                      type="button"
                      onClick={() => onNavigate(step.screen as ScreenId)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--aegis-accent)] hover:underline"
                    >
                      Open this section <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Purpose */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={Rocket} title="What this project is" subtitle="Read these two fields before touching the code." />
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Purpose" value={guide?.purpose || snapshot?.projectPurpose || 'Not verified — read the README and entry files yourself.'} />
            <Field label="Intended users" value={guide?.intendedUsers || snapshot?.intendedUsers || 'Not verified — confirm from the screens and routes.'} />
          </div>
        </section>

        {/* Structure */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={FolderTree} title="1 · Project structure" subtitle="What each folder is responsible for. Read this map before opening files." />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-[var(--aegis-text-secondary)]">
                <tr className="border-b border-[var(--aegis-border)]">
                  <th className="py-2 pr-4 font-medium">Folder</th>
                  <th className="py-2 pr-4 font-medium">Files</th>
                  <th className="py-2 font-medium">Responsibility (plain language)</th>
                </tr>
              </thead>
              <tbody>
                {groups.length === 0 ? (
                  <tr><td colSpan={3} className="py-3 text-[var(--aegis-text-secondary)]">Not verified — no meaningful files were found.</td></tr>
                ) : groups.map((g) => (
                  <tr key={g.top} className="border-b border-[var(--aegis-border)]/60 last:border-0">
                    <td className="py-2 pr-4 font-mono font-semibold text-[var(--aegis-text)]">{g.top}/</td>
                    <td className="py-2 pr-4 tabular-nums text-[var(--aegis-text-secondary)]">{g.count}</td>
                    <td className="py-2 text-[var(--aegis-text-secondary)]">{g.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('explorer')} className={navButton}>Open full file list in Explorer <ArrowRight className="h-3 w-3" /></button>
            <button type="button" onClick={() => onNavigate('architecture')} className={navButton}>View architecture <ArrowRight className="h-3 w-3" /></button>
          </div>
        </section>

        {/* Technology */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={Layers} title="2 · Technology stack" subtitle="Not just names — understand what each technology does in this project." />
          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {tech.length === 0 ? (
              <div className="text-xs text-[var(--aegis-text-secondary)]">Not verified — no manifest was found. Check package.json or requirements.txt yourself.</div>
            ) : tech.map((name) => (
              <div key={name} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                <div className="font-mono text-xs font-semibold text-[var(--aegis-text)]">{name}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{explainTechnology(name)}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Engineering checklist */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionTitle
              icon={ShieldCheck}
              title="3 · Professional engineering checklist"
              subtitle="Only checks that apply to this project. Each shows its state and how a professional engineer verifies it."
            />
            <button type="button" onClick={() => setPromptKind('engineering')} className={navButton}>
              Generate engineering prompt <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            <span className={engBadge('ok')}>{engineeringCounts.evidenced} evidenced</span>
            <span className={engBadge('warn')}>{engineeringCounts.verify} need verification</span>
            <span className={engBadge('critical')}>{engineeringCounts.gap} gaps</span>
            <span className={engBadge('muted')}>{engineeringCounts.notVerified} not verified</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(['ALL', ...ENGINEERING_GROUPS] as Array<'ALL' | EngineeringGroup>).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setEngGroup(g)}
                className={`rounded-md border px-2 py-1 text-[10px] font-medium transition-colors ${
                  engGroup === g
                    ? 'border-[var(--aegis-accent)] bg-[var(--aegis-accent)]/10 text-[var(--aegis-accent)]'
                    : 'border-[var(--aegis-border)] bg-[var(--aegis-bg)] text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]'
                }`}
              >
                {g === 'ALL' ? `All (${engineeringRows.length})` : g}
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-1.5">
            {engineeringVisible.length === 0 ? (
              <div className="text-xs text-[var(--aegis-text-secondary)]">Not verified — this run contains no engineering check records.</div>
            ) : engineeringVisible.map((row) => {
              const open = expandedCheck === row.id;
              return (
                <div key={row.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)]">
                  <button
                    type="button"
                    onClick={() => setExpandedCheck(open ? null : row.id)}
                    className="flex w-full items-center gap-3 p-3 text-left hover:bg-[var(--aegis-elevated)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--aegis-text)]">{row.check}</span>
                        <span className={engBadge(row.status.tone)}>{row.status.label}</span>
                      </div>
                      <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{row.why}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--aegis-text-secondary)]">{row.group}</span>
                    <span className="shrink-0 text-[var(--aegis-accent)]">{open ? '−' : '+'}</span>
                  </button>
                  {open && (
                    <div className="border-t border-[var(--aegis-border)] px-3 py-2.5 text-[11px] leading-relaxed">
                      <div className="text-[var(--aegis-text-secondary)]">
                        <span className="font-semibold text-[var(--aegis-text)]">Evidence: </span>
                        {row.evidence.length > 0 ? row.evidence.join(' | ') : 'Not verified — no supporting evidence recorded.'}
                      </div>
                      {row.verify && (
                        <div className="mt-1.5 text-[var(--aegis-text-secondary)]">
                          <span className="font-semibold text-[var(--aegis-text)]">Professional verification: </span>{row.verify}
                        </div>
                      )}
                      {row.acceptance && (
                        <div className="mt-1.5 text-[var(--aegis-text-secondary)]">
                          <span className="font-semibold text-[var(--aegis-text)]">Acceptance: </span>{row.acceptance}
                        </div>
                      )}
                      {row.target && (
                        <button
                          type="button"
                          onClick={() => onInspectSource(row.target!.path, row.target!.line)}
                          className={`${navButton} mt-2`}
                        >
                          Inspect {row.target.path}{row.target.line ? `:${row.target.line}` : ''} <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <button type="button" onClick={() => onNavigate('gaps')} className={`${navButton} mt-3`}>
            Poori engineering capability matrix <ArrowRight className="h-3 w-3" />
          </button>
        </section>

        {/* Professional standards audit */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionTitle
              icon={ShieldCheck}
              title="4 · Professional standards audit"
              subtitle="What a production website should have. Everything below is either evidenced, a signal to verify, or not evidenced — nothing is guessed."
            />
            <button type="button" onClick={() => setPromptKind('standards')} className={navButton}>
              Generate gap-closure prompt <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            <span className={stdBadge('evidenced')}>{standardTotals.evidenced} evidenced</span>
            <span className={stdBadge('partial')}>{standardTotals.partial} partial</span>
            <span className={stdBadge('gap')}>{standardTotals.gap} confirmed gaps</span>
            <span className={stdBadge('signal')}>{standardTotals.signal} signals to verify</span>
            <span className={stdBadge('unverified')}>{standardTotals.unverified} not evidenced</span>
            <span className={stdBadge('not_applicable')}>{standardTotals.notApplicable} N/A</span>
            <span className={stdBadge('gap')}>{requiredCount} required for this project</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setStandardFilter('ALL')} className={filterChip(standardFilter === 'ALL')}>All ({standards.length})</button>
            <button type="button" onClick={() => setStandardFilter('GAPS')} className={filterChip(standardFilter === 'GAPS')}>Not confirmed present ({standardTotals.gap + standardTotals.partial + standardTotals.signal + standardTotals.unverified})</button>
            {STANDARD_GROUPS.map((g) => (
              <button key={g} type="button" onClick={() => setStandardFilter(g)} className={filterChip(standardFilter === g)}>{g}</button>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
            "Not applicable" means no action is needed for this project type — it is not a defect and is never placed in the prompt. "Not evidenced" and path-only hints are also excluded — they mean no proof was recorded, not that a feature is absent.
          </p>
          <div className="mt-3 space-y-1.5">
            {visibleStandards.length === 0 ? (
              <div className="text-xs text-[var(--aegis-text-secondary)]">No standards match this filter.</div>
            ) : visibleStandards.map((s) => {
              const open = expandedStandard === s.id;
              return (
                <div key={s.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)]">
                  <button
                    type="button"
                    onClick={() => setExpandedStandard(open ? null : s.id)}
                    className="flex w-full items-center gap-3 p-3 text-left hover:bg-[var(--aegis-elevated)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--aegis-text)]">{s.name}</span>
                        <span className={stdBadge(s.status)}>{stdLabel(s.status)}</span>
                      </div>
                      <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{s.why}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--aegis-text-secondary)]">{s.group}</span>
                    <span className="shrink-0 text-[var(--aegis-accent)]">{open ? '−' : '+'}</span>
                  </button>
                  {open && (
                    <div className="border-t border-[var(--aegis-border)] px-3 py-2.5 text-[11px] leading-relaxed">
                      <div className="text-[var(--aegis-text-secondary)]">
                        <span className="font-semibold text-[var(--aegis-text)]">Evidence: </span>{s.evidence.join(' | ')}
                      </div>
                      <div className="mt-1.5 text-[var(--aegis-text-secondary)]">
                        <span className="font-semibold text-[var(--aegis-text)]">How to verify: </span>{s.verify}
                      </div>
                      {s.target && (
                        <button type="button" onClick={() => onInspectSource(s.target!.path, s.target!.line)} className={`${navButton} mt-2`}>
                          Inspect {s.target.path}{s.target.line ? `:${s.target.line}` : ''} <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Frontend screens + live browser test */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={MonitorCheck} title="5 · Frontend screens" subtitle="AEGIS opened the site in a local Chrome browser. Verify each screen yourself as well." />
          <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="text-[var(--aegis-text-secondary)]">
                  <tr className="border-b border-[var(--aegis-border)]">
                    <th className="py-2 pr-3 font-medium">Page</th>
                    <th className="py-2 pr-3 font-medium">HTTP</th>
                    <th className="py-2 pr-3 font-medium">Title</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {!guide?.browser?.tested ? (
                    <tr><td colSpan={4} className="py-3 text-[var(--aegis-text-secondary)]">
                      Not verified — browser testing did not complete{guide?.browser?.note ? `: ${guide.browser.note}` : '.'}
                    </td></tr>
                  ) : guide.browser.pages.map((p) => (
                    <tr key={p.path} className="border-b border-[var(--aegis-border)]/60 last:border-0">
                      <td className="py-2 pr-3 font-mono text-[var(--aegis-text)]">{p.path}</td>
                      <td className="py-2 pr-3 tabular-nums text-[var(--aegis-text-secondary)]">{p.status}</td>
                      <td className="py-2 pr-3 text-[var(--aegis-text-secondary)]">{p.title || 'Not verified'}</td>
                      <td className="py-2">
                        <span className={p.hasContent ? badgeOk : badgeWarn}>
                          {p.hasContent ? 'Content rendered' : 'Empty page — risk'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {guide?.browser?.tested && (
                <p className="mt-2 text-[11px] text-[var(--aegis-text-secondary)]">
                  {guide.browser.note}
                  {guide.browser.brokenLinks.length > 0 ? ` Broken: ${guide.browser.brokenLinks.join(', ')}.` : ''}
                </p>
              )}
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--aegis-warning)]">
                Note: a successful page load proves only the entry point. It does not prove that buttons, forms, login or search work.
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-semibold text-[var(--aegis-text)]">Manual test checklist</div>
                <div className="text-[11px] text-[var(--aegis-text-secondary)]">{checked.size}/{SCREEN_TEST_CHECKLIST.length} completed</div>
              </div>
              <div className="space-y-1.5">
                {SCREEN_TEST_CHECKLIST.map((item, idx) => {
                  const done = checked.has(idx);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setChecked((prev) => {
                        const next = new Set(prev);
                        if (next.has(idx)) next.delete(idx); else next.add(idx);
                        return next;
                      })}
                      className="flex w-full items-start gap-2 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-2 text-left text-[11px] leading-relaxed hover:bg-[var(--aegis-elevated)]"
                    >
                      <span className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${done ? 'border-[var(--aegis-accent)] bg-[var(--aegis-accent)] text-[#101216]' : 'border-[var(--aegis-border)]'}`}>
                        {done && <Check className="h-3 w-3" />}
                      </span>
                      <span className={done ? 'text-[var(--aegis-text-secondary)] line-through' : 'text-[var(--aegis-text)]'}>{item}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3">
                <div className="mb-1 text-xs font-semibold text-[var(--aegis-text)]">Frontend files ({frontends.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {frontends.length === 0 ? (
                    <span className="text-[11px] text-[var(--aegis-text-secondary)]">Not verified — no dedicated frontend files were found.</span>
                  ) : frontends.map((f) => (
                    <button key={f.id} type="button" onClick={() => onInspectSource(f.relativePath)} className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-1 font-mono text-[10px] text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]">
                      {f.relativePath}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Broken */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={Wrench} title="6 · Confirmed defects" subtitle="Fix these first. Each item includes evidence and source locations. Apply one fix at a time." />
          <div className="mt-3 space-y-2">
            {broken.length === 0 ? (
              <div className="text-xs text-[var(--aegis-text-secondary)]">The static scan found no confirmed defects. That does not mean the app is flawless — complete the manual screen tests above.</div>
            ) : broken.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  const first = f.sourceRanges?.[0];
                  if (first) onInspectSource(first.filePath, first.startLine);
                  else if (f.affectedFiles?.[0]) onInspectSource(f.affectedFiles[0]);
                }}
                className="flex w-full items-start gap-3 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3 text-left hover:bg-[var(--aegis-elevated)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aegis-critical)]" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[var(--aegis-text)]">{f.title}</div>
                  <div className="mt-1 text-[11px] text-[var(--aegis-text-secondary)]">
                    {f.severity} · {f.confidence} · {f.category}
                    {f.sourceRanges?.[0] ? ` · ${f.sourceRanges[0].filePath}:${f.sourceRanges[0].startLine}-${f.sourceRanges[0].endLine}` : ''}
                  </div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{f.expectedBehavior || f.recommendedCorrection}</div>
                </div>
                <span className="shrink-0 text-[10px] font-medium text-[var(--aegis-accent)]">Inspect →</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => onNavigate('issues')} className={`${navButton} mt-3`}>View all issues <ArrowRight className="h-3 w-3" /></button>
        </section>

        {/* Missing */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={Layers} title="7 · Missing capabilities" subtitle="Applicable capabilities that are missing, partial or unverified — your implementation roadmap." />
          <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
            <div className="space-y-2">
              {gaps.length === 0 ? (
                <div className="text-xs text-[var(--aegis-text-secondary)]">This scan found no applicable gaps. Test the screens manually nonetheless.</div>
              ) : gaps.map((c) => (
                <div key={c.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-[var(--aegis-text)]">{c.name}</div>
                    <span className={badgeWarn}>{c.status} · {c.priority}</span>
                  </div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{c.recommendedImplementation || c.applicabilityExplanation}</div>
                  {c.supportingEvidence?.length > 0 && (
                    <div className="mt-1 text-[10px] text-[var(--aegis-text-secondary)]">Evidence: {c.supportingEvidence.slice(0, 3).join('; ')}</div>
                  )}
                </div>
              ))}
              <button type="button" onClick={() => onNavigate('gaps')} className={navButton}>View full capability matrix <ArrowRight className="h-3 w-3" /></button>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold text-[var(--aegis-text)]">Department verification status</div>
              <div className="space-y-1.5">
                {departments.length === 0 ? (
                  <div className="text-[11px] text-[var(--aegis-text-secondary)]">Not verified — no department data was recorded for this run.</div>
                ) : departments.map((d) => (
                  <div key={d.department} className="flex items-center justify-between gap-2 rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-1.5 text-[11px]">
                    <span className="text-[var(--aegis-text)]">{d.department}</span>
                    <span className={d.verificationStatus === 'VERIFIED' || d.verificationStatus === 'MODEL_REVIEWED' ? badgeOk : badgeWarn}>{d.verificationStatus}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Audit format */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionTitle icon={ClipboardCheck} title="8 · Audit / Debug format" subtitle="Use this structure after every fix. Mark anything untested as Not verified." />
            <button type="button" onClick={copyAudit} className={navButton}>
              {copied ? <CheckCircle2 className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy format'}
            </button>
          </div>
          <ol className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
            {AUDIT_DEBUG_STEPS.map((s) => (
              <li key={s.title} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
                <div className="text-xs font-semibold text-[var(--aegis-text)]">{s.title}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">{s.body}</div>
              </li>
            ))}
          </ol>
        </section>

        {/* Not verified notes */}
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <SectionTitle icon={AlertTriangle} title="What was not verified in this run" subtitle="AEGIS records its own limitations explicitly instead of guessing." />
          <ul className="mt-3 space-y-1.5">
            {(guide?.coverageNotes ?? run.coverageNotes ?? []).length === 0 ? (
              <li className="text-xs text-[var(--aegis-text-secondary)]">No coverage notes — all verification gates passed.</li>
            ) : (guide?.coverageNotes ?? run.coverageNotes ?? []).map((note, idx) => (
              <li key={`${idx}-${note.slice(0, 20)}`} className="flex items-start gap-2 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--aegis-warning)]" />
                {note}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {promptKind !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Gap closure prompt">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--aegis-border)] px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-[var(--aegis-text)]">
                  {promptKind === 'engineering'
                    ? 'Applied engineering prompt'
                    : promptKind === 'board'
                      ? 'Engineering Board implementation prompt'
                      : 'Professional gap-closure prompt'}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--aegis-text-secondary)]">
                  Project-specific implementation prompt containing only required gaps. Paste it into your coding agent.
                </div>
              </div>
              <button type="button" onClick={() => setPromptKind(null)} className="rounded p-1 text-lg leading-none text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]" aria-label="Close">×</button>
            </div>
            <textarea
              readOnly
              value={activePrompt}
              className="min-h-[320px] flex-1 resize-none bg-[var(--aegis-bg)] p-4 font-mono text-[11px] leading-relaxed text-[var(--aegis-text)] focus-visible:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--aegis-border)] px-4 py-3">
              <span className="text-[11px] text-[var(--aegis-text-secondary)]">{activePrompt.length.toLocaleString()} characters</span>
              <div className="flex gap-2">
                <button type="button" onClick={downloadPrompt} className={navButton}>Download .txt</button>
                <button type="button" onClick={copyPrompt} className="inline-flex items-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-3 py-1.5 text-[11px] font-semibold text-[#101216]">
                  {promptCopied ? <CheckCircle2 className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {promptCopied ? 'Copied' : 'Copy prompt'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const navButton = 'inline-flex items-center gap-1.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]';
const badgeOk = 'rounded border border-[var(--aegis-accent)]/40 bg-[var(--aegis-accent)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-accent)]';
const badgeWarn = 'rounded border border-[var(--aegis-warning)]/40 bg-[var(--aegis-warning)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-warning)]';

const filterChip = (active: boolean) => `rounded-md border px-2 py-1 text-[10px] font-medium ${
  active
    ? 'border-[var(--aegis-accent)] bg-[var(--aegis-accent)]/10 text-[var(--aegis-accent)]'
    : 'border-[var(--aegis-border)] bg-[var(--aegis-bg)] text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]'
}`;

function stdLabel(status: StandardStatus): string {
  switch (status) {
    case 'evidenced': return 'Evidenced';
    case 'partial': return 'Partial';
    case 'gap': return 'Confirmed gap';
    case 'signal': return 'Signal — verify';
    case 'unverified': return 'Not evidenced';
    case 'not_applicable': return 'Not applicable';
  }
}

function stdBadge(status: StandardStatus): string {
  switch (status) {
    case 'evidenced': return badgeOk;
    case 'gap': return 'rounded border border-[var(--aegis-critical)]/40 bg-[var(--aegis-critical)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-critical)]';
    case 'partial':
    case 'signal': return badgeWarn;
    case 'unverified': return 'rounded border border-[var(--aegis-info)]/40 bg-[var(--aegis-info)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-info)]';
    case 'not_applicable': return 'rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-text-secondary)]';
  }
}

function engBadge(tone: 'ok' | 'warn' | 'critical' | 'muted'): string {
  if (tone === 'ok') return badgeOk;
  if (tone === 'critical') return 'rounded border border-[var(--aegis-critical)]/40 bg-[var(--aegis-critical)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-critical)]';
  if (tone === 'warn') return badgeWarn;
  return 'rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--aegis-text-secondary)]';
}

function SectionTitle({ icon: Icon, title, subtitle }: { icon: React.ComponentType<{ className?: string }>; title: string; subtitle: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aegis-accent)]" />
      <div>
        <div className="text-sm font-semibold text-[var(--aegis-text)]">{title}</div>
        <div className="mt-0.5 text-[11px] text-[var(--aegis-text-secondary)]">{subtitle}</div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
      <div className="text-[10px] uppercase tracking-wide text-[var(--aegis-text-secondary)]">{label}</div>
      <div className="mt-1 text-xs leading-relaxed text-[var(--aegis-text)]">{value}</div>
    </div>
  );
}
