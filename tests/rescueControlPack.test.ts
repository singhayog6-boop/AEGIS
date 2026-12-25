import { describe, expect, it } from 'vitest';
import { buildControlPack, buildRescueReport, type RescueFacts } from '../shared/rescuePlaybook.ts';

const facts: RescueFacts = {
  projectName: 'DemoApp',
  category: 'Full-Stack Web Application',
  purpose: 'Demo purpose',
  stack: ['Node.js', 'TypeScript'],
  files: ['server.ts'],
  capabilities: [],
  findings: [],
  legal: [],
  browserNote: null,
  coverageNotes: [],
};

describe('AI build control pack', () => {
  it('is vendor-neutral and includes every control file', () => {
    const pack = buildControlPack(facts);
    for (const name of ['AGENTS.md', 'STATE.md', 'DONE.md', 'WORKFLOW.md', 'ARCHITECTURE.md', 'gate.sh']) {
      expect(pack).toContain(name);
    }
    expect(pack).not.toContain('Claude');
    expect(pack).toContain('Pick the coding agent');
    expect(pack).toContain('npm test --if-present');
    expect(pack).toContain('npm run lint --if-present');
    expect(pack).toContain('npm audit --audit-level=high');
    expect(pack).toContain('Read AGENTS.md first.');
    expect(pack).toContain('no backend route');
    expect(pack).toContain('Mutation:');
    expect(pack).toContain('E2E flow template');
    expect(pack).toContain('Feature tiers');
    expect(pack).toContain('Session start');
    expect(pack).toContain('4. Frontier');
    expect(pack).toContain('Assert the visible result');
    expect(pack).toContain('stored data, not only the screen');
    expect(pack).toContain('Honest limits');
    expect(pack).toContain('C1-C5');
    expect(pack).toContain('X1-X17');
    expect(pack).toContain('human review before merge');
    expect(pack).toContain('DemoApp');
  });

  it('is part of the rescue report with its own audit file', () => {
    const report = buildRescueReport(facts);
    const phase = report.phases.find((item) => item.id === 'p14');
    expect(phase?.output).toBe('14_ai_build_control.md');
    expect(phase?.content).toContain('AGENTS.md');
    expect(report.auditFiles).toContain('14_ai_build_control.md');
  });
});
