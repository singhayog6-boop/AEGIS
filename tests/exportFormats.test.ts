import { describe, expect, it } from 'vitest';
import type { BaselineEntry, FindingRecord } from '../shared/contracts.ts';
import { buildFindingsCsv, buildFindingsJson, buildSarifLog, validateSarif } from '../server/documents/exportFormats.ts';

function finding(overrides: Partial<FindingRecord> = {}): FindingRecord {
  return {
    id: 'AEGIS-001-run_1',
    runId: 'run_1',
    snapshotId: 'snp_1',
    title: 'Interpolated SQL',
    category: 'Security',
    severity: 'High',
    confidence: 'Suspected',
    confidenceScore: 0.53,
    confidenceFactors: [],
    groupKey: 'grp_1',
    fingerprint: 'a'.repeat(64),
    detectionMethod: 'Unsafe SQL pattern',
    affectedFiles: ['src/a.ts'],
    sourceRanges: [{ filePath: 'src/a.ts', startLine: 10, endLine: 12 }],
    evidenceIds: ['EV-1'],
    currentImplementation: 'db.prepare(sql + id)',
    expectedBehavior: 'Parameterized query',
    rootCause: 'Concatenation',
    technicalImpact: 'Injection',
    userImpact: 'Data loss',
    dependencies: [],
    recommendedCorrection: 'Bind the value',
    implementationSequence: 1,
    regressionRisks: 'None',
    acceptanceCriteria: ['No interpolation'],
    verificationInstructions: 'Send a quote',
    isStaticEvidence: true,
    ...overrides,
  };
}

type SarifShape = {
  version: string;
  runs: Array<{
    tool: { driver: { rules: Array<{ id: string }> } };
    results: Array<Record<string, unknown>>;
  }>;
};

describe('machine-readable exports', () => {
  it('builds valid SARIF with unique rules and one result per finding', () => {
    const log = buildSarifLog({
      findings: [
        finding(),
        finding({ id: 'AEGIS-002-run_1', severity: 'Low', detectionMethod: 'Regex pattern scan', fingerprint: 'b'.repeat(64) }),
      ],
      runId: 'run_1',
      projectName: 'Demo',
    });
    expect(validateSarif(log)).toEqual([]);
    const sarif = log as unknown as SarifShape;
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].tool.driver.rules).toHaveLength(2);
    expect(new Set(sarif.runs[0].tool.driver.rules.map((rule) => rule.id)).size).toBe(2);
    expect(sarif.runs[0].results).toHaveLength(2);
    const ruleIds = new Set(sarif.runs[0].tool.driver.rules.map((rule) => rule.id));
    for (const result of sarif.runs[0].results) expect(ruleIds.has(String(result.ruleId))).toBe(true);
    const first = sarif.runs[0].results[0] as {
      locations: Array<{ physicalLocation: { region: { startLine: number; endLine: number } } }>;
      fingerprints: Record<string, string>;
      level: string;
    };
    expect(first.locations[0].physicalLocation.region).toEqual({ startLine: 10, endLine: 12 });
    expect(first.fingerprints['aegis/v1']).toBe('a'.repeat(64));
    expect(first.level).toBe('error');
  });

  it('records a baseline as an external suppression', () => {
    const baseline: BaselineEntry = {
      fingerprint: 'a'.repeat(64),
      kind: 'accepted_risk',
      reason: 'Known vendor issue',
      author: 'ops',
      expiresAt: null,
    };
    const sarif = buildSarifLog({ findings: [finding({ baseline })], runId: 'run_1', projectName: 'Demo' }) as unknown as SarifShape;
    const suppressions = sarif.runs[0].results[0].suppressions as Array<{ kind: string; justification: string }>;
    expect(suppressions[0]).toMatchObject({ kind: 'external', justification: 'Known vendor issue' });
  });

  it('detects broken SARIF instead of accepting anything', () => {
    const log = buildSarifLog({ findings: [finding()], runId: 'run_1', projectName: 'Demo' });
    const broken = JSON.parse(JSON.stringify(log)) as SarifShape;
    broken.version = '2.0.0';
    broken.runs[0].results[0].ruleId = 'aegis/unknown';
    const errors = validateSarif(broken);
    expect(errors.length).toBeGreaterThanOrEqual(2);
    expect(errors.join(' ')).toMatch(/version/);
    expect(errors.join(' ')).toMatch(/unknown rule/);
  });

  it('escapes CSV cells and keeps one row per finding', () => {
    const csv = buildFindingsCsv([
      finding({ title: 'Title, with "quotes"' }),
      finding({ id: 'AEGIS-002-run_1', title: 'Plain' }),
    ]);
    const lines = csv.trimEnd().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0].startsWith('id,severity,confidence,confidenceScore')).toBe(true);
    expect(csv).toContain('"Title, with ""quotes"""');
  });

  it('writes a deterministic JSON envelope with a summary', () => {
    const now = new Date('2026-12-19T10:00:00Z');
    const baseline: BaselineEntry = { fingerprint: 'a'.repeat(64), kind: 'will_fix', reason: 'Planned', author: 'ops', expiresAt: null };
    const json = JSON.parse(buildFindingsJson({ findings: [finding({ baseline }), finding({ id: 'x' })], runId: 'run_1', projectName: 'Demo' }, now));
    expect(json).toMatchObject({ format: 'aegis-findings/1', runId: 'run_1', projectName: 'Demo', exportedAt: now.toISOString() });
    expect(json.summary).toMatchObject({ total: 2, baselined: 1 });
    expect(json.findings).toHaveLength(2);
  });
});
