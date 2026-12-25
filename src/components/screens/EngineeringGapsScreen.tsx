import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  ExternalLink,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type {
  CapabilityStatus,
  EngineeringCapabilityRecord,
  LegalAssessmentRecord,
} from '../../../shared/contracts.ts';

interface Props {
  capabilities: EngineeringCapabilityRecord[];
  legalAssessments: LegalAssessmentRecord[];
  onInspectSource: (filePath: string, lineNumber?: number) => void;
}

export function EngineeringGapsScreen({
  capabilities,
  legalAssessments,
  onInspectSource,
}: Props) {
  const [activeTab, setActiveTab] = useState<'capabilities' | 'legal'>('capabilities');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CapabilityStatus>('ALL');
  const [showNotApplicable, setShowNotApplicable] = useState(false);
  const [selectedCapId, setSelectedCapId] = useState<string | null>(
    capabilities[0]?.id || null,
  );
  const [selectedLegalId, setSelectedLegalId] = useState<string | null>(
    legalAssessments[0]?.id || null,
  );

  useEffect(() => {
    setSelectedCapId(capabilities[0]?.id || null);
  }, [capabilities]);

  useEffect(() => {
    setSelectedLegalId(legalAssessments[0]?.id || null);
  }, [legalAssessments]);

  const summary = useMemo(() => {
    const applicable = capabilities.filter((c) => c.applicable);
    const notApplicable = capabilities.filter((c) => !c.applicable);
    const missingOrDefective = applicable.filter(
      (c) => c.status === 'MISSING' || c.status === 'DEFECTIVE',
    );
    const partial = applicable.filter((c) => c.status === 'PARTIAL');
    const present = applicable.filter(
      (c) => c.status === 'PRESENT_EVIDENCED' || c.status === 'PRESENT_UNVERIFIED',
    );
    const applicableLegal = legalAssessments.filter(
      (l) => l.applicabilityStatus !== 'Not Applicable',
    );
    return {
      total: capabilities.length,
      applicable: applicable.length,
      notApplicable: notApplicable.length,
      missingOrDefective: missingOrDefective.length,
      partial: partial.length,
      present: present.length,
      applicableLegal: applicableLegal.length,
    };
  }, [capabilities, legalAssessments]);

  const filteredCaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return capabilities.filter((c) => {
      if (!showNotApplicable && !c.applicable) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.category.toLowerCase().includes(q) &&
        !c.capabilityId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [capabilities, search, statusFilter, showNotApplicable]);

  const selectedCap = useMemo(
    () =>
      filteredCaps.find((c) => c.id === selectedCapId) ||
      filteredCaps[0] ||
      null,
    [filteredCaps, selectedCapId],
  );

  const selectedLegal = useMemo(
    () =>
      legalAssessments.find((l) => l.id === selectedLegalId) ||
      legalAssessments[0] ||
      null,
    [legalAssessments, selectedLegalId],
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-[var(--aegis-text)]">
            Engineering Gaps & Legal Readiness
          </h1>
          <p className="mt-0.5 text-xs text-[var(--aegis-text-secondary)] tabular-nums">
            {summary.applicable} applicable domains · {summary.missingOrDefective} missing/defective ·{' '}
            {summary.partial} partial · {summary.notApplicable} excluded as N/A ·{' '}
            {summary.applicableLegal} applicable regulatory checks
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('capabilities')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'capabilities'
                ? 'bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
                : 'text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Capabilities ({capabilities.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('legal')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'legal'
                ? 'bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
                : 'text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            <span>Legal & Privacy ({legalAssessments.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'capabilities' ? (
        <div className="flex flex-1 min-h-0 gap-4 overflow-hidden">
          {/* Left Matrix List */}
          <div className="flex w-[44%] min-w-[300px] flex-col overflow-hidden rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)]">
            <div className="space-y-2 border-b border-[var(--aegis-border)] p-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aegis-text-secondary)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter capabilities or domains..."
                    className="h-8 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] pl-8 pr-3 text-xs text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
                  />
                </div>
                <select
                  aria-label="Filter capability status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CapabilityStatus)}
                  className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-xs text-[var(--aegis-text)]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="MISSING">MISSING</option>
                  <option value="DEFECTIVE">DEFECTIVE</option>
                  <option value="PARTIAL">PARTIAL</option>
                  <option value="PRESENT_EVIDENCED">PRESENT_EVIDENCED</option>
                  <option value="PRESENT_UNVERIFIED">PRESENT_UNVERIFIED</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                  <option value="NOT_APPLICABLE">NOT_APPLICABLE</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--aegis-text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showNotApplicable}
                  onChange={(e) => setShowNotApplicable(e.target.checked)}
                  className="accent-[var(--aegis-accent)]"
                />
                <span>Include Not Applicable domains ({summary.notApplicable})</span>
              </label>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--aegis-border)]">
              {filteredCaps.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--aegis-text-secondary)]">
                  No engineering capabilities match the active filters.
                </div>
              ) : (
                filteredCaps.map((cap) => {
                  const isSelected = selectedCap?.id === cap.id;
                  return (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => setSelectedCapId(cap.id)}
                      className={`flex w-full items-start justify-between gap-3 p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--aegis-elevated)]'
                          : 'hover:bg-[var(--aegis-elevated)]/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-[var(--aegis-text-secondary)]">
                          <span className="font-mono">{cap.capabilityId}</span> · {cap.category} ·{' '}
                          <span>{cap.priority}</span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-[var(--aegis-text)]">
                          {cap.name}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px]">
                          <span className={`font-medium ${capStatusColor(cap.status)}`}>
                            {cap.status}
                          </span>
                          <span className="text-[var(--aegis-text-secondary)]">·</span>
                          <span className="text-[var(--aegis-text-secondary)]">
                            {cap.complexity} effort
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--aegis-text-secondary)]" />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Capability Detail Spec */}
          <div className="flex-1 overflow-y-auto rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5">
            {!selectedCap ? (
              <div className="p-8 text-center text-xs text-[var(--aegis-text-secondary)]">
                Select a capability from the matrix to inspect applicability rationale and upgrade blueprint.
              </div>
            ) : (
              <div className="space-y-5 text-xs">
                <div className="border-b border-[var(--aegis-border)] pb-4">
                  <div className="text-[11px] font-mono text-[var(--aegis-text-secondary)]">
                    {selectedCap.capabilityId} · {selectedCap.category} · Priority {selectedCap.priority} ·{' '}
                    Complexity {selectedCap.complexity}
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-[var(--aegis-text)]">
                    {selectedCap.name}
                  </h2>
                  <div className="mt-1.5 flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${capStatusColor(selectedCap.status)}`}>
                      {selectedCap.status}
                    </span>
                    <span className="text-[var(--aegis-text-secondary)]">·</span>
                    <span className="text-[var(--aegis-text-secondary)]">
                      {selectedCap.applicable ? 'Applicable to detected stack' : 'Excluded (Not Applicable)'}
                    </span>
                  </div>
                </div>

                <SectionBlock title="Applicability Rationale" body={selectedCap.applicabilityExplanation} />

                {selectedCap.supportingEvidence.length > 0 && (
                  <div>
                    <div className="font-semibold text-[var(--aegis-text)]">Supporting Evidence</div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--aegis-text-secondary)]">
                      {selectedCap.supportingEvidence.map((ev, idx) => (
                        <li key={idx} className="font-mono text-[11px]">
                          {ev}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <SectionBlock title="Technical Importance" body={selectedCap.technicalImportance} />
                  <SectionBlock title="Business Impact" body={selectedCap.businessImpact} />
                </div>

                <SectionBlock
                  title="Recommended Implementation"
                  body={selectedCap.recommendedImplementation}
                />

                {selectedCap.existingFilesToExtend.length > 0 && (
                  <div>
                    <div className="font-semibold text-[var(--aegis-text)]">
                      Existing Files to Extend
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {selectedCap.existingFilesToExtend.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => onInspectSource(f, 1)}
                          className="inline-flex items-center gap-1 rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--aegis-accent)] hover:border-[var(--aegis-accent)]"
                        >
                          <span>{f}</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedCap.necessaryNewFiles.length > 0 && (
                  <div>
                    <div className="font-semibold text-[var(--aegis-text)]">
                      Proposed New Modules & Responsibilities
                    </div>
                    <div className="mt-1.5 space-y-2">
                      {selectedCap.necessaryNewFiles.map((pathItem) => (
                        <div
                          key={pathItem}
                          className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-2.5"
                        >
                          <div className="font-mono text-[11px] text-[var(--aegis-info)]">
                            {pathItem}
                          </div>
                          {selectedCap.fileResponsibilities[pathItem] && (
                            <div className="mt-1 text-[var(--aegis-text-secondary)]">
                              {selectedCap.fileResponsibilities[pathItem]}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <SectionBlock title="Integration Flow" body={selectedCap.integrationFlow} />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <SectionBlock
                    title="Configuration & Environment"
                    body={selectedCap.configurationRequirements}
                  />
                  <SectionBlock title="Data Model Changes" body={selectedCap.dataModelChanges} />
                  <SectionBlock
                    title="Security Considerations"
                    body={selectedCap.securityConsiderations}
                  />
                  <SectionBlock title="Test Strategy" body={selectedCap.testStrategy} />
                </div>

                {selectedCap.acceptanceCriteria.length > 0 && (
                  <div>
                    <div className="font-semibold text-[var(--aegis-text)]">Acceptance Criteria</div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--aegis-text-secondary)]">
                      {selectedCap.acceptanceCriteria.map((ac, idx) => (
                        <li key={idx}>{ac}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <SectionBlock title="Regression & Migration Risks" body={selectedCap.risks} />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col gap-4 overflow-hidden">
          <div className="flex items-start gap-2.5 rounded-lg border border-[var(--aegis-warning)]/40 bg-[var(--aegis-panel)] px-4 py-3 text-xs text-[var(--aegis-text-secondary)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aegis-warning)]" />
            <div>
              <strong className="text-[var(--aegis-text)]">Verification Notice:</strong> Automated static analysis identifies technical data flows and policy documentation signals. Items marked <code className="font-mono text-[var(--aegis-warning)]">Requires Legal Verification</code> or <code className="font-mono text-[var(--aegis-warning)]">[REQUIRED_INPUT]</code> require qualified legal counsel before production deployment.
            </div>
          </div>

          <div className="flex flex-1 min-h-0 gap-4 overflow-hidden">
            {/* Legal List */}
            <div className="w-[38%] min-w-[260px] overflow-y-auto rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] divide-y divide-[var(--aegis-border)]">
              {legalAssessments.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--aegis-text-secondary)]">
                  No legal assessments generated for this run.
                </div>
              ) : (
                legalAssessments.map((item) => {
                  const isSelected = selectedLegal?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedLegalId(item.id)}
                      className={`flex w-full items-start justify-between gap-3 p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--aegis-elevated)]'
                          : 'hover:bg-[var(--aegis-elevated)]/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-[var(--aegis-text-secondary)]">
                          {item.jurisdiction} · {item.verificationStatus}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-[var(--aegis-text)]">
                          {item.title}
                        </div>
                        <div className={`mt-1 text-[11px] font-medium ${legalColor(item.applicabilityStatus)}`}>
                          {item.applicabilityStatus}
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--aegis-text-secondary)]" />
                    </button>
                  );
                })
              )}
            </div>

            {/* Legal Detail */}
            <div className="flex-1 overflow-y-auto rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5">
              {!selectedLegal ? (
                <div className="p-8 text-center text-xs text-[var(--aegis-text-secondary)]">
                  Select a legal or compliance check to inspect provisions and required inputs.
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="border-b border-[var(--aegis-border)] pb-4">
                    <div className="text-[11px] font-mono text-[var(--aegis-text-secondary)]">
                      {selectedLegal.requirementKey} · {selectedLegal.jurisdiction} · Verified {selectedLegal.verificationDate}
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-[var(--aegis-text)]">
                      {selectedLegal.title}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className={`font-semibold ${legalColor(selectedLegal.applicabilityStatus)}`}>
                        {selectedLegal.applicabilityStatus}
                      </span>
                      <span className="text-[var(--aegis-text-secondary)]">·</span>
                      <span className="text-[var(--aegis-text-secondary)]">
                        {selectedLegal.verificationStatus}
                      </span>
                    </div>
                  </div>

                  <SectionBlock title="Applicability Rationale" body={selectedLegal.applicabilityRationale} />
                  <SectionBlock title="Uncertainty & Scope Notes" body={selectedLegal.uncertainty} />
                  <SectionBlock title="Applicable Provision" body={selectedLegal.applicableProvision} />

                  <div>
                    <div className="font-semibold text-[var(--aegis-text)]">Authoritative Source</div>
                    <div className="mt-1 text-[var(--aegis-text-secondary)]">
                      {selectedLegal.sourceTitle}
                    </div>
                    <a
                      href={selectedLegal.officialSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-[var(--aegis-accent)] hover:underline"
                    >
                      <span>{selectedLegal.officialSourceUrl}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <SectionBlock
                      title="Required Policies / Documentation"
                      body={selectedLegal.requiredPolicyOrDocs}
                    />
                    <SectionBlock
                      title="Required Application Behavior"
                      body={selectedLegal.requiredAppBehavior}
                    />
                    <SectionBlock
                      title="Data Storage & Retention"
                      body={selectedLegal.dataStorageRequirements}
                    />
                    <SectionBlock
                      title="Consent Records Required"
                      body={selectedLegal.consentRecordsRequired}
                    />
                  </div>

                  <SectionBlock title="Data Handling Flow" body={selectedLegal.dataHandlingFlow} />

                  {selectedLegal.informationRequirements.length > 0 && (
                    <div className="rounded-lg border border-[var(--aegis-warning)]/40 bg-[var(--aegis-bg)] p-3.5">
                      <div className="font-semibold text-[var(--aegis-warning)]">
                        Required Business / Counsel Inputs ([REQUIRED_INPUT])
                      </div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--aegis-text-secondary)]">
                        {selectedLegal.informationRequirements.map((req, idx) => (
                          <li key={idx} className="font-mono text-[11px]">
                            {req}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedLegal.verificationChecklist.length > 0 && (
                    <div>
                      <div className="font-semibold text-[var(--aegis-text)]">
                        Engineering & Legal Verification Checklist
                      </div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--aegis-text-secondary)]">
                        {selectedLegal.verificationChecklist.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionBlock({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <div className="font-semibold text-[var(--aegis-text)]">{title}</div>
      <p className="mt-1 leading-relaxed text-[var(--aegis-text-secondary)]">{body}</p>
    </div>
  );
}

function capStatusColor(status: CapabilityStatus): string {
  if (status === 'PRESENT_EVIDENCED') return 'text-[var(--aegis-accent)]';
  if (status === 'PRESENT_UNVERIFIED' || status === 'PARTIAL') return 'text-[var(--aegis-warning)]';
  if (status === 'MISSING' || status === 'DEFECTIVE') return 'text-[var(--aegis-critical)]';
  return 'text-[var(--aegis-text-secondary)]';
}

function legalColor(status: LegalAssessmentRecord['applicabilityStatus']): string {
  if (status === 'Applicable') return 'text-[var(--aegis-warning)]';
  if (status === 'Potentially Applicable' || status === 'Uncertain') return 'text-[var(--aegis-info)]';
  return 'text-[var(--aegis-text-secondary)]';
}
