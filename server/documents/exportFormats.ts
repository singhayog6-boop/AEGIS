import { AEGIS_VERSION } from '../config.ts';
import type { FindingRecord } from '../../shared/contracts.ts';

// Machine-readable exports built from the same finding rows as the DOCX
// reports: SARIF 2.1.0 for code-scanning UIs, a stable JSON envelope, and CSV
// for spreadsheets. Nothing is enriched beyond the stored record and its
// baseline state.
export interface ExportInput {
  findings: FindingRecord[];
  runId: string;
  projectName: string;
}

interface SarifRule {
  id: string;
  name: string;
  shortDescription: { text: string };
  help: { text: string };
  defaultConfiguration: { level: 'error' | 'warning' | 'note' };
}

const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';

function ruleIdFor(detectionMethod: string): string {
  const slug = detectionMethod.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `aegis/${slug || 'rule'}`;
}

function sarifLevel(severity: FindingRecord['severity']): 'error' | 'warning' | 'note' {
  if (severity === 'Critical' || severity === 'High') return 'error';
  if (severity === 'Medium') return 'warning';
  return 'note';
}

export function buildSarifLog(input: ExportInput): Record<string, unknown> {
  const rules = new Map<string, SarifRule>();
  for (const finding of input.findings) {
    const id = ruleIdFor(finding.detectionMethod);
    const existing = rules.get(id);
    const level = sarifLevel(finding.severity);
    if (!existing) {
      rules.set(id, {
        id,
        name: finding.detectionMethod,
        shortDescription: { text: finding.detectionMethod },
        help: { text: `Findings produced by ${finding.detectionMethod}. Review each result's baseline and confidence properties.` },
        defaultConfiguration: { level },
      });
    } else if (level === 'error' || (level === 'warning' && existing.defaultConfiguration.level === 'note')) {
      existing.defaultConfiguration.level = level;
    }
  }

  const results = input.findings.map((finding) => {
    const locations = (finding.sourceRanges.length > 0
      ? finding.sourceRanges
      : finding.affectedFiles.map((filePath) => ({ filePath, startLine: 1, endLine: 1 }))
    ).map((range) => ({
      physicalLocation: {
        artifactLocation: { uri: range.filePath.replace(/\\/g, '/') },
        region: { startLine: range.startLine, endLine: range.endLine },
      },
    }));
    return {
      ruleId: ruleIdFor(finding.detectionMethod),
      level: sarifLevel(finding.severity),
      message: { text: `${finding.title}. ${finding.technicalImpact}` },
      ...(locations.length ? { locations } : {}),
      fingerprints: { 'aegis/v1': finding.fingerprint },
      properties: {
        aegis: {
          findingId: finding.id,
          confidence: finding.confidence,
          confidenceScore: finding.confidenceScore,
          groupKey: finding.groupKey,
          baselineKind: finding.baseline?.kind ?? null,
        },
      },
      ...(finding.baseline
        ? { suppressions: [{ kind: 'external', justification: finding.baseline.reason, properties: { baselineKind: finding.baseline.kind } }] }
        : {}),
    };
  });

  return {
    $schema: SARIF_SCHEMA,
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'AEGIS',
            version: AEGIS_VERSION,
            rules: [...rules.values()],
          },
        },
        automationDetails: { id: `aegis/${input.runId}` },
        properties: { projectName: input.projectName },
        results,
      },
    ],
  };
}

// Structural validation of the SARIF we emit (the fields a consumer relies
// on). This is not a full JSON-Schema validation, which needs the schema file.
export function validateSarif(log: unknown): string[] {
  const errors: string[] = [];
  const record = log as { version?: unknown; $schema?: unknown; runs?: unknown } | null;
  if (!record || typeof record !== 'object') return ['log must be an object'];
  if (record.version !== '2.1.0') errors.push('version must be 2.1.0');
  if (typeof record.$schema !== 'string' || !record.$schema) errors.push('$schema is missing');
  if (!Array.isArray(record.runs) || record.runs.length === 0) {
    errors.push('runs must be a non-empty array');
    return errors;
  }
  (record.runs as unknown[]).forEach((rawRun, runIndex) => {
    const run = rawRun as { tool?: { driver?: { name?: unknown; rules?: unknown } }; results?: unknown };
    const driver = run?.tool?.driver;
    if (driver?.name !== 'AEGIS') errors.push(`runs[${runIndex}].tool.driver.name must be AEGIS`);
    const ruleIds = new Set<string>();
    if (!Array.isArray(driver?.rules)) {
      errors.push(`runs[${runIndex}].tool.driver.rules must be an array`);
    } else {
      (driver.rules as Array<{ id?: unknown }>).forEach((rule, ruleIndex) => {
        if (typeof rule?.id !== 'string' || !rule.id) errors.push(`rule ${ruleIndex} is missing an id`);
        else if (ruleIds.has(rule.id)) errors.push(`duplicate rule id ${rule.id}`);
        else ruleIds.add(rule.id);
      });
    }
    if (!Array.isArray(run?.results)) {
      errors.push(`runs[${runIndex}].results must be an array`);
      return;
    }
    (run.results as Array<Record<string, unknown>>).forEach((result, resultIndex) => {
      const message = result?.message as { text?: unknown } | undefined;
      if (typeof result?.ruleId !== 'string' || !ruleIds.has(result.ruleId)) errors.push(`results[${resultIndex}] references an unknown rule`);
      if (typeof message?.text !== 'string' || !message.text) errors.push(`results[${resultIndex}] is missing message.text`);
      if (!['error', 'warning', 'note', 'none'].includes(String(result?.level))) errors.push(`results[${resultIndex}] has an invalid level`);
      const locations = result?.locations as Array<{ physicalLocation?: { artifactLocation?: { uri?: unknown }; region?: { startLine?: unknown; endLine?: unknown } } }> | undefined;
      (locations ?? []).forEach((location, locationIndex) => {
        const region = location?.physicalLocation?.region;
        if (typeof location?.physicalLocation?.artifactLocation?.uri !== 'string') errors.push(`results[${resultIndex}].locations[${locationIndex}] is missing a uri`);
        if (!Number.isInteger(region?.startLine) || Number(region?.startLine) < 1) errors.push(`results[${resultIndex}].locations[${locationIndex}] has an invalid startLine`);
        if (region?.endLine !== undefined && Number(region.endLine) < Number(region.startLine)) errors.push(`results[${resultIndex}].locations[${locationIndex}] ends before it starts`);
      });
    });
  });
  return errors;
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function buildFindingsCsv(findings: FindingRecord[]): string {
  const header = [
    'id', 'severity', 'confidence', 'confidenceScore', 'category', 'title', 'detectionMethod',
    'affectedFiles', 'sourceRanges', 'evidenceIds', 'fingerprint', 'groupKey',
    'baselineKind', 'baselineReason', 'recommendedCorrection', 'verificationInstructions',
  ];
  const rows = findings.map((finding) => [
    finding.id,
    finding.severity,
    finding.confidence,
    String(finding.confidenceScore),
    finding.category,
    finding.title,
    finding.detectionMethod,
    finding.affectedFiles.join('; '),
    finding.sourceRanges.map((range) => `${range.filePath}:${range.startLine}-${range.endLine}`).join('; '),
    finding.evidenceIds.join('; '),
    finding.fingerprint,
    finding.groupKey,
    finding.baseline?.kind ?? '',
    finding.baseline?.reason ?? '',
    finding.recommendedCorrection,
    finding.verificationInstructions,
  ].map(csvCell).join(','));
  return [header.join(','), ...rows].join('\r\n') + '\r\n';
}

export function buildFindingsJson(input: ExportInput, now = new Date()): string {
  const bySeverity: Record<string, number> = {};
  for (const finding of input.findings) bySeverity[finding.severity] = (bySeverity[finding.severity] ?? 0) + 1;
  return JSON.stringify({
    tool: { name: 'AEGIS', version: AEGIS_VERSION },
    format: 'aegis-findings/1',
    runId: input.runId,
    projectName: input.projectName,
    exportedAt: now.toISOString(),
    summary: {
      total: input.findings.length,
      baselined: input.findings.filter((finding) => finding.baseline).length,
      bySeverity,
    },
    findings: input.findings,
  }, null, 2);
}
