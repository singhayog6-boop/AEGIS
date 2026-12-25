import type {ProductAssessment} from '../../../server/analysis/productIntelligence.ts';
import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AnalysisRunRecord,
  EngineeringCapabilityRecord,
  FindingRecord,
  ImportedFileRecord,
  ReportRecord,
  ScreenId,
  SnapshotRecord,
  TechDetectionRecord,
} from '../../../shared/contracts.ts';

interface Props {
  projectName: string;
  snapshot: (SnapshotRecord & { technologies?: TechDetectionRecord[] }) | null;
  run: AnalysisRunRecord | null;
  files: ImportedFileRecord[];
  findings: FindingRecord[];
  capabilities: EngineeringCapabilityRecord[];
  reports: ReportRecord[];
  usageHistory: Array<{ responsibility: string; model: string; latencyMs: number; success: boolean }>;
  artifactsLoaded: boolean;
  product:ProductAssessment|null;
  onNavigate: (screen: ScreenId) => void;
}

// Category axes sized from the longest name so nothing wraps or truncates.
function categoryAxisWidth(names: string[]): number {
  const longest = names.reduce((max, n) => Math.max(max, n.length), 0);
  return Math.min(260, Math.max(120, Math.ceil(longest * 5.8) + 16));
}
// Left-aligned category ticks: labels start at the card edge instead of
// floating right-aligned with dead space on their left.
function makeLeftTick(axisWidth: number) {
  return function LeftTick(props: { x?: number | string; y?: number | string; payload?: { value?: string } }) {
    const x = Number(props.x ?? axisWidth) - axisWidth + 2;
    return (
      <text x={x} y={props.y} textAnchor="start" dominantBaseline="middle" fontSize={10} fill="var(--aegis-text-secondary)">
        {props.payload?.value}
      </text>
    );
  };
}
const CHART_COLORS = [
  'var(--aegis-accent)',
  'var(--aegis-info)',
  'var(--aegis-warning)',
  'var(--aegis-critical)',
  'var(--aegis-text-secondary)',
];

export function OverviewScreen({
  projectName,
  snapshot,
  run,
  files,
  findings,
  capabilities,
  reports,
  usageHistory,
  artifactsLoaded,
  product,
  onNavigate,
}: Props) {
  const meaningfulFiles = useMemo(() => files.filter((f) => !f.excluded), [files]);
  const excludedFiles = useMemo(() => files.filter((f) => f.excluded), [files]);
  const confirmedFindings = useMemo(() => findings.filter((f) => f.confidence === 'Confirmed'), [findings]);
  const suspectedFindings = useMemo(() => findings.filter((f) => f.confidence !== 'Confirmed'), [findings]);
  const applicableCaps = useMemo(() => capabilities.filter((c) => c.applicable), [capabilities]);
  const missingCaps = useMemo(
    () => applicableCaps.filter((c) => c.status === 'MISSING' || c.status === 'DEFECTIVE'),
    [applicableCaps],
  );
  const readyReports = useMemo(() => reports.filter((r) => r.status === 'READY').length, [reports]);

  // Count the excluded records in the denominator.
  const coveragePct =
    files.length > 0 ? Math.round((meaningfulFiles.length / files.length) * 100) : 0;

  // CH01 — Issue Severity Distribution
  const ch01Severity = useMemo(() => {
    const order = ['Critical', 'High', 'Medium', 'Low', 'Informational'];
    return order.map((sev) => ({
      name: sev,
      count: findings.filter((f) => f.severity === sev).length,
    }));
  }, [findings]);

  // CH02 — Findings by Engineering Category
  const ch02Category = useMemo(() => groupCount(findings, (f) => f.category), [findings]);

  // CH03 — Finding Confidence Distribution
  const ch03Confidence = useMemo(
    () =>
      ['Confirmed', 'Probable', 'Suspected', 'Inconclusive'].map((c) => ({
        name: c,
        value: findings.filter((f) => f.confidence === c).length,
      })).filter((d) => d.value > 0),
    [findings],
  );

  // CH04 — File Composition
  const ch04Files = useMemo(() => groupCount(meaningfulFiles, (f) => f.category), [meaningfulFiles]);

  // CH05 — Technology Distribution (by family)
  const ch05Tech = useMemo(
    () => groupCount(snapshot?.technologies || [], (t) => t.family),
    [snapshot],
  );

  // CH06 — Engineering Capability Coverage
  const ch06CapStatus = useMemo(
    () =>
      ['PRESENT_EVIDENCED','PRESENT_UNVERIFIED','DEFECTIVE', 'PARTIAL', 'MISSING', 'UNKNOWN', 'NOT_APPLICABLE'].map((st) => ({
        name: st.replace(/_/g, ' '),
        count: capabilities.filter((c) => c.status === st).length,
      })),
    [capabilities],
  );

  // CH07 — Missing Capability Priorities
  const ch07Priorities = useMemo(
    () =>
      ['P0', 'P1', 'P2', 'P3'].map((p) => ({
        name: p,
        count: applicableCaps.filter(
          (c) => (c.status === 'MISSING' || c.status === 'PARTIAL' || c.status === 'DEFECTIVE') && c.priority === p,
        ).length,
      })),
    [applicableCaps],
  );

  // CH08 — File indexing coverage
  const ch08Coverage = useMemo(
    () => [
      { name: 'Meaningful Indexed', count: meaningfulFiles.length },
      { name: 'Excluded (Deps/Build/Binary)', count: excludedFiles.length },
    ],
    [meaningfulFiles.length, excludedFiles.length],
  );

  // CH09 — Subsystem Findings Distribution (by architectural layer)
  const ch09Subsystem = useMemo(() => {
    const fileLayer = new Map(meaningfulFiles.map((f) => [f.relativePath, f.architecturalLayer]));
    return groupCount(findings, (f) => fileLayer.get(f.affectedFiles[0] || '') || 'Cross-Cutting');
  }, [findings, meaningfulFiles]);

  // CH10 — AI Generation Latency
  const ch10Latency = useMemo(
    () =>
      usageHistory.slice(0, 10).map((u, idx) => ({
        name: `${u.responsibility} #${idx + 1} (${u.success?'success':'failed'})`,
        latencyMs: u.latencyMs,
      })),
    [usageHistory],
  );

  // CH11 — Report Generation Status
  const ch11Reports = useMemo(
    () => [
      { name: 'Ready', count: reports.filter((r) => r.status === 'READY').length },
      { name: 'Failed', count: reports.filter((r) => r.status === 'FAILED').length },
      { name: 'Unavailable', count: reports.filter((r) => r.status !== 'READY' && r.status !== 'FAILED').length + Math.max(0,3-reports.length) },
    ],
    [reports],
  );

  if(!run || !['PARTIAL','COMPLETED'].includes(run.status)) return <p className="p-6">Results are unavailable until analysis finishes.</p>;
  if(!artifactsLoaded)return <p className="p-6" role="status">Loading records for this analysis run…</p>;

  // Plain-language completeness breakdown: WHY the run is PARTIAL, gate by gate.
  const completedStageCount = run.stages.filter((s) => s.status === 'COMPLETED').length;
  const partialStageList = run.stages.filter((s) => s.status === 'PARTIAL').map((s) => s.stageId);
  const unparsedCount = ((run.metrics as { coverage?: Array<{ syntax?: string }> }).coverage || []).filter((c) => c.syntax === 'not parsed').length;
  const unknownCapCount = capabilities.filter((c) => c.applicable && c.status === 'UNKNOWN').length;
  const deptCounts = product?.departments
    ? {
        verified: product.departments.filter((d) => d.verificationStatus === 'VERIFIED').length,
        reviewed: product.departments.filter((d) => d.verificationStatus === 'MODEL_REVIEWED').length,
        partial: product.departments.filter((d) => d.verificationStatus === 'PARTIAL').length,
        unknown: product.departments.filter((d) => d.verificationStatus === 'UNKNOWN').length,
        notApplicable: product.departments.filter((d) => d.applicability === 'NOT_APPLICABLE').length,
      }
    : null;
  const completenessRows = [
    {
      label: 'Pipeline stages',
      value: `${completedStageCount}/${run.stages.length} stages completed`,
      done: partialStageList.length === 0,
      note: partialStageList.length ? `Partial stage: ${partialStageList.join(', ')}` : 'Indexing, architecture, issues, capabilities, legal, prompts and documents all finished.',
    },
    {
      label: 'AI project understanding',
      value: `${run.modelActivity?.understanding.accepted ?? 0}/${run.modelActivity?.understanding.attempts ?? 0} accepted`,
      done: (run.modelActivity?.understanding.accepted ?? 0) > 0,
      note: (run.modelActivity?.understanding.accepted ?? 0) > 0 ? 'Model-written purpose/architecture accepted with evidence checks.' : 'No accepted model pass — deterministic understanding used instead.',
    },
    {
      label: 'AI evidence review',
      value: `${run.modelActivity?.evidenceReview.accepted ?? 0}/${run.modelActivity?.evidenceReview.attempts ?? 0} accepted`,
      done: (run.modelActivity?.evidenceReview.accepted ?? 0) > 0,
      note: (run.modelActivity?.evidenceReview.accepted ?? 0) > 0 ? 'Independent model review of findings completed.' : 'Skipped because no accepted understanding pass preceded it.',
    },
    {
      label: 'Cross-verification (AI vs backend)',
      value: `${run.modelActivity?.crossVerification?.accepted ?? 0}/${run.modelActivity?.crossVerification?.attempts ?? 0} accepted`,
      done: (run.modelActivity?.crossVerification?.accepted ?? 0) > 0,
      note: (run.modelActivity?.crossVerification?.accepted ?? 0) > 0 ? 'AI-checked corrections integrated into prompts and reports.' : 'Runs after evidence review when a model is available; corrections then flow into prompts/reports.',
    },
    {
      label: 'Route model review',
      value: run.metrics.routeReview ? `${run.metrics.routeReview.reviewed}/${run.metrics.routeReview.discovered} routes fully reviewed` : 'Unavailable',
      done: !!run.metrics.routeReview && run.metrics.routeReview.reviewed >= run.metrics.routeReview.discovered && run.metrics.routeReview.discovered > 0,
      note: 'Retry resumes saved batches and finishes remaining routes.',
    },
    ...(deptCounts ? [{
      label: 'Department evidence gate',
      value: `${deptCounts.verified + deptCounts.reviewed} verified/model-reviewed · ${deptCounts.partial} partial · ${deptCounts.unknown} unknown · ${deptCounts.notApplicable} not applicable`,
      done: deptCounts.unknown === 0,
      note: 'Static evidence alone counts as PARTIAL; VERIFIED needs accepted model citations.',
    }] : []),
    {
      label: 'Unknown capabilities',
      value: `${unknownCapCount} applicable UNKNOWN`,
      done: unknownCapCount === 0,
      note: unknownCapCount ? 'These controls could not be established from source patterns alone.' : 'Every applicable capability has an evidenced status.',
    },
    {
      label: 'Parser coverage',
      value: `${unparsedCount} file(s) without grammar parsing`,
      done: unparsedCount === 0,
      note: unparsedCount ? 'Such files were scanned with structural patterns instead of a grammar parser.' : 'Every indexed file parsed with a grammar.',
    },
  ];
  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="w-full space-y-6">
        {/* Title & Scope Metadata */}
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--aegis-text)]">
              Overview · {projectName}
            </h1>
            <div className="mt-1 text-xs text-[var(--aegis-text-secondary)]">
              {snapshot ? (
                <>
                  <span>{snapshot.applicationType}</span>
                  <span className="mx-1.5">·</span>
                  <span>Primary: {snapshot.primaryLanguage}</span>
                  <span className="mx-1.5">·</span>
                  <span className="font-mono">{snapshot.id}</span>
                  {run && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{run.id}</span>
                    </>
                  )}
                </>
              ) : (
                'Snapshot metadata loading...'
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('architecture')}
            className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-3 py-1.5 text-xs font-medium text-[var(--aegis-text)] hover:border-[var(--aegis-accent)]"
          >
            Open Architecture Graph
          </button>
        </div>

        {/* Summary Cards (No arbitrary health score!) */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-7">
          <SummaryCard
            label="Meaningful Files"
            value={meaningfulFiles.length}
            sub={`${excludedFiles.length} excluded`}
            onClick={() => onNavigate('explorer')}
          />
          <SummaryCard
            label="Technologies"
            value={snapshot?.technologies?.length || 0}
            sub={snapshot?.primaryLanguage || 'Undetermined'}
          />
          <SummaryCard
            label="Confirmed Findings"
            value={confirmedFindings.length}
            tone={confirmedFindings.length > 0 ? 'warning' : 'accent'}
            sub="Verified static evidence"
            onClick={() => onNavigate('issues')}
          />
          <SummaryCard
            label="Static suspected findings"
            value={suspectedFindings.length}
            sub={run.metrics.routeReview
              ? `${run.metrics.routeReview.reviewed}/${run.metrics.routeReview.discovered} routes reviewed by model. ${run.metrics.routeReview.suspected} checks need verification.`
              : 'Route review coverage is unavailable for this run.'}
            onClick={() => onNavigate('issues')}
          />
          <SummaryCard
            label="Missing or defective"
            value={missingCaps.length}
            sub={`of ${applicableCaps.length} applicable`}
            onClick={() => onNavigate('gaps')}
          />
          <SummaryCard
            label="Meaningful file share"
            value={`${coveragePct}%`}
            sub={`${meaningfulFiles.length}/${files.length} entries`}
            onClick={() => onNavigate('analysis')}
          />
          <SummaryCard
            label="Reports Ready"
            value={`${readyReports}/3`}
            tone={readyReports === 3 ? 'accent' : 'default'}
            sub="DOCX deliverables"
            onClick={() => onNavigate('reports')}
          />
        </div>

        {/* Run completeness: exactly why this run is PARTIAL (or COMPLETED) */}
        <section aria-label="Run completeness" className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <h2 className="text-sm font-semibold text-[var(--aegis-text)]">
            {run.status === 'PARTIAL' ? 'Why is this run PARTIAL?' : 'Run completeness — all gates passed'}
          </h2>
          <p className="mt-1 text-xs text-[var(--aegis-text-secondary)]">
            PARTIAL means the static analysis and reports are complete, but model/runtime verification is still pending in some areas. A run is COMPLETED only when every check below passes.
          </p>
          <div className="mt-3 divide-y divide-[var(--aegis-border)]">
            {completenessRows.map((row) => (
              <div key={row.label} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${row.done ? 'bg-[var(--aegis-accent)]/15 text-[var(--aegis-accent)]' : 'bg-[var(--aegis-warning)]/15 text-[var(--aegis-warning)]'}`}>
                  {row.done ? 'COMPLETE' : 'PENDING'}
                </span>
                <span className="text-xs font-medium text-[var(--aegis-text)]">{row.label}</span>
                <span className="text-xs text-[var(--aegis-text)] tabular-nums">{row.value}</span>
                <span className="w-full text-[11px] text-[var(--aegis-text-secondary)] sm:pl-[104px]">{row.note}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Project Purpose Narrative */}
        {snapshot?.projectPurpose && (
          <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
            <div className="text-xs font-semibold text-[var(--aegis-text)]">
              Identified Project Purpose
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
              {snapshot.projectPurpose}
            </p>
          </div>
        )}

        {product && <section aria-label="Product workflow evidence" className="rounded-lg border border-[var(--aegis-border)] p-4">
          <h2 className="text-sm font-semibold">Product workflow evidence</h2>
          <p className="mt-1 text-xs">{product.category} · {product.purpose}</p>
          {product.roles.length>0&&<p className="mt-2 text-xs">Role evidence · {product.roles.map(role=>role.name).join(', ')}</p>}
          {product.audience?.map((item,index)=><p key={index} className="mt-2 text-xs">{item.reason} ({item.path}:{item.line})</p>)}
          {product.departments&&<details className="mt-2 text-xs">
            <summary>Department coverage · {product.departments.length} areas</summary>
            {product.departments.map(row=><details key={row.department} className="mt-2">
              <summary>{row.department} · {row.applicability} · {row.verificationStatus}</summary>
              <p>{row.analysisPerformed.join(' ')||'Insufficient evidence for analysis'}</p>
              <p>{row.limitations.join(' ')}</p>
              <p>Evidence · {row.evidence.length} · Existing defects · {row.existingDefects.length} · Gaps · {row.missingCapabilities.length+row.incompleteCapabilities.length}</p>
              <ul>{row.existingDefects.map(f=><li key={f.id}>{f.id} · {f.title} · {f.confidence}</li>)}</ul>
            </details>)}
          </details>}
          {(product.expectations||[]).length>0&&<details className="mt-2 text-xs">
            <summary>Project-specific expectations</summary>
            <ul>{product.expectations?.map((item,index)=><li key={index} className="mt-2">
              <strong>{item.workflow} · {item.applicability}</strong>
              <p>{item.guidance}</p><p>{item.acceptance}</p>
              <p>{item.evidence.map(e=>e.path+':'+e.line).join(', ')}</p>
            </li>)}</ul>
          </details>}
          {product.features.map((feature,index)=><details key={index} className="mt-2 text-xs">
            <summary>{feature.name} · {feature.status.replaceAll('_',' ')}</summary>
            <p>{feature.note}</p>
            <ul>{feature.evidence.map((e,i)=><li key={i}>{e.path}:{e.line} · {e.reason}</li>)}</ul>
          </details>)}
        </section>}
        {/* Analytics Grid: CH01–CH11 */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <ChartCard
            title="CH01 · Issue Severity Distribution"
            values={ch01Severity}
            meta={`Source: findings (${findings.length} total)`}
          >
            {findings.length === 0 ? (
              <EmptyChart message="Static checks recorded zero findings. Check the audit for route review coverage." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch01Severity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH02 · Findings by Engineering Category"
            values={ch02Category}
            meta={`Source: findings (${findings.length} total)`}
          >
            {ch02Category.length === 0 ? (
              <EmptyChart message="No categorized findings in this run." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch02Category} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" interval={0} width={categoryAxisWidth(ch02Category.map((d) => d.name))} tick={makeLeftTick(categoryAxisWidth(ch02Category.map((d) => d.name)))} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-info)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH03 · Finding Confidence Distribution"
            values={ch03Confidence}
            meta={`Denominator: ${findings.length} findings`}
          >
            {ch03Confidence.length === 0 ? (
              <EmptyChart message="No findings to classify by confidence." />
            ) : (
              <ResponsiveContainer width="100%" height={246}>
                <PieChart>
                  <Pie data={ch03Confidence} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2} cy={88}>
                    {ch03Confidence.map((_e, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11, color: 'var(--aegis-text-secondary)' }} iconSize={9} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH04 · Meaningful File Composition"
            values={ch04Files}
            meta={`Denominator: ${meaningfulFiles.length} meaningful files`}
          >
            {ch04Files.length === 0 ? (
              <EmptyChart message="No meaningful files indexed." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch04Files} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" interval={0} width={categoryAxisWidth(ch04Files.map((d) => d.name))} tick={makeLeftTick(categoryAxisWidth(ch04Files.map((d) => d.name)))} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-accent)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH05 · Technology Distribution"
            values={ch05Tech}
            meta={`Source: evidenced technologies (${snapshot?.technologies?.length || 0})`}
          >
            {ch05Tech.length === 0 ? (
              <EmptyChart message="No technologies detected." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch05Tech}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-warning)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH06 · Engineering Capability Coverage"
            values={ch06CapStatus}
            meta={`Denominator: ${capabilities.length} evaluated domains`}
          >
            {capabilities.length === 0 ? (
              <EmptyChart message="Capabilities assessment pending." />
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(200, ch06CapStatus.length * 28 + 20)}>
                <BarChart data={ch06CapStatus} layout="vertical" margin={{ left: 2, right: 12, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    interval={0}
                    width={categoryAxisWidth(ch06CapStatus.map((d) => d.name))}
                    tick={makeLeftTick(categoryAxisWidth(ch06CapStatus.map((d) => d.name)))}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-info)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH07 · Missing & Partial Capability Priorities"
            values={ch07Priorities}
            meta={`Scope: ${applicableCaps.length} applicable domains`}
          >
            {applicableCaps.length === 0 ? (
              <EmptyChart message="No applicable capability domains assessed yet." />
            ) : ch07Priorities.every((d) => d.count === 0) ? (
              <EmptyChart message="No missing, partial or defective capabilities in this run — every priority (P0–P3) count is zero." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch07Priorities}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} domain={[0, 'dataMax']} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-critical)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH08 · Archive Entry Breakdown"
            values={ch08Coverage}
            meta={`Denominator: ${files.length} total archive entries`}
          >
            {files.length === 0 ? (
              <EmptyChart message="No archive entries indexed yet." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch08Coverage}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH09 · Subsystem Findings Distribution"
            values={ch09Subsystem}
            meta="Grouped by architectural layer of primary affected file"
          >
            {ch09Subsystem.length === 0 ? (
              <EmptyChart message="No subsystem findings recorded." />
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(200, ch09Subsystem.length * 28 + 20)}>
                <BarChart data={ch09Subsystem} layout="vertical" margin={{ left: 2, right: 12, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    interval={0}
                    width={categoryAxisWidth(ch09Subsystem.map((d) => d.name))}
                    tick={makeLeftTick(categoryAxisWidth(ch09Subsystem.map((d) => d.name)))}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-warning)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH10 · Recorded Provider Durations (ms)"
            values={ch10Latency}
            meta="Latest 10 recorded calls for this run. Local review is timed separately."
          >
            {ch10Latency.length === 0 ? (
              <EmptyChart message="No provider call durations were logged for this run." />
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(200, ch10Latency.length * 28 + 20)}>
                <BarChart data={ch10Latency} layout="vertical" margin={{ left: 2, right: 12, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    interval={0}
                    width={categoryAxisWidth(ch10Latency.map((d) => d.name))}
                    tick={makeLeftTick(categoryAxisWidth(ch10Latency.map((d) => d.name)))}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="latencyMs" fill="var(--aegis-info)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard
            title="CH11 · Report Generation Status"
            values={ch11Reports}
            meta="Denominator: 3 primary DOCX deliverables"
          >
            {reports.length === 0 ? (
              <EmptyChart message="DOCX reports have not been generated yet." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ch11Reports}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--aegis-border)" />
                  <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--aegis-text-secondary)', fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="var(--aegis-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  tone = 'default',
  onClick,
}: {
  label: string;
  value: string | number;
  sub: string;
  tone?: 'default' | 'accent' | 'warning';
  onClick?: () => void;
}) {
  const valueColor =
    tone === 'accent'
      ? 'text-[var(--aegis-accent)]'
      : tone === 'warning'
        ? 'text-[var(--aegis-warning)]'
        : 'text-[var(--aegis-text)]';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-3.5 text-left transition-colors ${
        onClick ? 'hover:border-[var(--aegis-accent)] cursor-pointer' : 'cursor-default'
      }`}
    >
      <div className="text-[11px] text-[var(--aegis-text-secondary)] truncate">{label}</div>
      <div className={`mt-1 text-xl font-semibold tabular-nums ${valueColor}`}>{value}</div>
      <div className="mt-1 text-[11px] text-[var(--aegis-text-secondary)] truncate">{sub}</div>
    </button>
  );
}

function ChartCard({
  title,
  meta,
  values,
  children,
  className = '',
}: {
  title: string;
  meta: string;
  values: Array<{name:string; count?:number; value?:number; latencyMs?:number}>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 ${className}`}>
      <div className="mb-3">
        <h2 className="text-xs font-semibold text-[var(--aegis-text)]">{title}</h2>
        <div className="text-[11px] text-[var(--aegis-text-secondary)]">{meta}</div>
      </div>
      {children}
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-[var(--aegis-text-secondary)]">Show values</summary>
        <dl className="mt-2 space-y-1">
          {values.map(row=>(
            <div key={row.name} className="flex justify-between gap-3">
              <dt>{row.name}</dt><dd className="tabular-nums">{row.count??row.value??row.latencyMs}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[200px] items-center justify-center text-xs text-[var(--aegis-text-secondary)]">
      {message}
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: 'var(--aegis-elevated)',
  border: '1px solid var(--aegis-border)',
  borderRadius: '6px',
  fontSize: '11px',
  color: 'var(--aegis-text)',
};

function groupCount<T>(items: T[], keyFn: (item: T) => string): Array<{ name: string; count: number }> {
  const map = new Map<string, number>();
  for (const it of items) {
    const k = keyFn(it);
    map.set(k, (map.get(k) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
