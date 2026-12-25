// Professional engineering checks mapped to the capability IDs detected by
// AEGIS. Descriptions state what a competent engineer expects to see, and are
// used verbatim from the run's own evidence/status — never invented.

export type EngineeringGroup =
  | 'Security & abuse'
  | 'Reliability & operations'
  | 'Backend engineering'
  | 'Frontend engineering'
  | 'Data & storage'
  | 'Testing & quality'
  | 'AI engineering'
  | 'Governance & privacy';

export const ENGINEERING_GROUPS: EngineeringGroup[] = [
  'Security & abuse',
  'Reliability & operations',
  'Backend engineering',
  'Frontend engineering',
  'Data & storage',
  'Testing & quality',
  'AI engineering',
  'Governance & privacy',
];

export interface EngineeringCheckDef {
  group: EngineeringGroup;
  check: string;
  why: string;
}

export const ENGINEERING_CHECKS: Record<string, EngineeringCheckDef> = {
  'CAP-SEC-RATE-LIMIT': {
    group: 'Security & abuse',
    check: 'Rate limiting, request size limits & secure headers',
    why: 'A public API must reject abusive bursts (429), oversized bodies (413) and send security headers such as CSP / X-Frame-Options.',
  },
  'CAP-AUTH-ACCESS': {
    group: 'Security & abuse',
    check: 'Session lifecycle & resource access control',
    why: 'Sessions must expire and logout must invalidate them; every protected resource must check ownership and role, not only authentication.',
  },
  'CAP-SESSION': {
    group: 'Security & abuse',
    check: 'Session invalidation',
    why: 'After logout, password change or privilege change, old tokens and cookies must stop working immediately.',
  },
  'CAP-ABUSE': {
    group: 'Security & abuse',
    check: 'Request size bounds',
    why: 'Upload and JSON body sizes must be bounded so a single request cannot exhaust memory or disk.',
  },
  'CAP-REL-HEALTH': {
    group: 'Reliability & operations',
    check: 'Health checks, timeouts & graceful shutdown',
    why: 'A deployable service needs readiness/liveness checks, bounded outbound timeouts and SIGTERM handling that drains in-flight requests.',
  },
  'CAP-OPS-ENV': {
    group: 'Reliability & operations',
    check: 'Environment configuration & structured logging',
    why: 'Configuration must come from environment templates (no committed secrets) and logs must be structured enough for incident triage.',
  },
  'CAP-RECOVERY': {
    group: 'Reliability & operations',
    check: 'Bounded job recovery',
    why: 'Long jobs need time budgets, checkpointing and a safe retry path after interruption or restart.',
  },
  'CAP-DEPLOYMENT': {
    group: 'Reliability & operations',
    check: 'Deployment readiness',
    why: 'Build, runtime and rollback steps must be documented and reproducible before shipping to production.',
  },
  'CAP-OBSERVABILITY': {
    group: 'Reliability & operations',
    check: 'Request correlation',
    why: 'Each request should carry a correlation ID across logs so one user action can be traced end to end.',
  },
  'CAP-BE-VALIDATION': {
    group: 'Backend engineering',
    check: 'Request & response schema validation',
    why: 'Handlers must validate field types, required fields and bounds before using input, and return consistent error shapes.',
  },
  'CAP-BE-ERROR-HANDLER': {
    group: 'Backend engineering',
    check: 'Centralized error handling & structured errors',
    why: 'Errors should be handled in one place with consistent status codes and without leaking stack traces or secrets.',
  },
  'CAP-IDEMPOTENCY': {
    group: 'Backend engineering',
    check: 'Replay-safe requests',
    why: 'Retried requests must not create duplicate charges, rows or side effects; sensitive operations need idempotency keys.',
  },
  'CAP-PERFORMANCE': {
    group: 'Backend engineering',
    check: 'Bounded collection reads',
    why: 'List endpoints must paginate or cap results so response time and memory stay predictable as data grows.',
  },
  'CAP-FE-RESILIENCE': {
    group: 'Frontend engineering',
    check: 'Error boundaries, loading & empty states',
    why: 'Every screen should handle loading, empty and failure states instead of going blank or showing a raw error.',
  },
  'CAP-ACCESSIBILITY': {
    group: 'Frontend engineering',
    check: 'Keyboard operation & accessible names',
    why: 'Controls must be reachable by keyboard, have visible focus and expose accessible labels for screen readers.',
  },
  'CAP-DB-MIGRATIONS': {
    group: 'Data & storage',
    check: 'Schema migrations, transactions & indexes',
    why: 'Schema changes must be versioned migrations; multi-step writes must be atomic and hot queries indexed.',
  },
  'CAP-TRANSACTION': {
    group: 'Data & storage',
    check: 'Atomic writes',
    why: 'A failure halfway through a multi-step operation must roll back all related writes and side effects.',
  },
  'CAP-CONCURRENCY': {
    group: 'Data & storage',
    check: 'Concurrent update control',
    why: 'Parallel requests must not corrupt counters, balances or state; use locks, optimistic versioning or transactions.',
  },
  'CAP-CACHING': {
    group: 'Data & storage',
    check: 'Cache isolation & invalidation',
    why: 'Cached values must be scoped per user/tenant and invalidated when the underlying data changes.',
  },
  'CAP-TEST-SUITE': {
    group: 'Testing & quality',
    check: 'Automated unit & integration tests',
    why: 'Critical logic and routes need automated tests that run in CI, not only manual checks before release.',
  },
  'CAP-DOCUMENTATION': {
    group: 'Testing & quality',
    check: 'Setup documentation',
    why: 'A new engineer must be able to install, configure and run the project from documented steps alone.',
  },
  'CAP-ARCHITECTURE': {
    group: 'Testing & quality',
    check: 'Module boundaries',
    why: 'Responsibilities should be separated cleanly so a change in one layer does not ripple unpredictably through unrelated files.',
  },
  'CAP-AI-ENGINEERING': {
    group: 'AI engineering',
    check: 'AI provider reliability & structured outputs',
    why: 'AI calls need timeouts, retries, validated JSON shapes, secret redaction and a deterministic fallback when the provider fails.',
  },
  'CAP-LEGAL': {
    group: 'Governance & privacy',
    check: 'Privacy documentation',
    why: 'If personal data is collected, policies and consent records must exist and be maintained — drafted by the owner, not invented by a tool.',
  },
  'CAP-PRIVACY': {
    group: 'Governance & privacy',
    check: 'Personal data retention',
    why: 'Retention, deletion and export paths must be defined for any stored personal data; missing business facts stay Not verified.',
  },
};

export type EngineeringTone = 'ok' | 'warn' | 'critical' | 'muted';

export function engineeringStatus(status: string): { label: string; tone: EngineeringTone } {
  switch (status) {
    case 'PRESENT_EVIDENCED': return { label: 'Evidenced', tone: 'ok' };
    case 'PRESENT_UNVERIFIED': return { label: 'Signal found — verify', tone: 'warn' };
    case 'PARTIAL': return { label: 'Partial', tone: 'warn' };
    case 'MISSING':
    case 'DEFECTIVE': return { label: 'Missing / defective', tone: 'critical' };
    case 'UNKNOWN': return { label: 'Not verified', tone: 'muted' };
    case 'NOT_APPLICABLE': return { label: 'Not applicable', tone: 'muted' };
    default: return { label: status || 'Not verified', tone: 'muted' };
  }
}

// Extracts the first file path (and optional line) from an evidence string such
// as "Review target: server.ts" or "Candidate signal in src/App.tsx".
export function engineeringEvidenceTarget(text: string): { path: string; line?: number } | null {
  const match = text.match(/([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)(?::(\d+))?/);
  if (!match) return null;
  return { path: match[1], line: match[2] ? Number(match[2]) : undefined };
}

// Prompt for an AI coding agent to close the engineering gaps that actually
// apply to this project. Evidenced capabilities are intentionally excluded.
export function buildEngineeringIntegrationPrompt(
  projectName: string,
  rows: Array<{
    check: string;
    group: string;
    statusLabel: string;
    why: string;
    verify: string;
    acceptance: string;
    evidence: string[];
    target: { path: string; line?: number } | null;
  }>,
  context: {
    purpose?: string;
    technologies?: string[];
    folderMap?: Array<{ top: string; count: number; meaning: string }>;
    meaningfulFiles?: number;
  } = {},
): string {
  const open = rows.filter((r) => r.statusLabel !== 'Evidenced');
  const groups = [...new Set(open.map((r) => r.group))];
  const body = groups.map((group) => {
    const lines = open.filter((r) => r.group === group).map((r) => [
      `- ${r.check} (${r.statusLabel})`,
      `  Why it matters: ${r.why}`,
      `  Evidence: ${r.evidence.length ? r.evidence.join(' | ') : 'None recorded — verify in source.'}`,
      `  Acceptance check: ${r.acceptance || r.verify}`,
      r.target ? `  Start at: ${r.target.path}${r.target.line ? `:${r.target.line}` : ''}` : '  Start at: locate the relevant module in the repository.',
    ].join('\n'));
    return [`### ${group}`, ...lines].join('\n');
  }).join('\n\n');

  const contextLines = [
    `- Project: ${projectName}`,
    context.purpose ? `- Purpose: ${context.purpose}` : '',
    context.technologies?.length ? `- Stack: ${context.technologies.join(', ')}` : '',
    typeof context.meaningfulFiles === 'number' ? `- Meaningful source files: ${context.meaningfulFiles}` : '',
    ...(context.folderMap ?? []).slice(0, 12).map((g) => `  - ${g.top}/ (${g.count}): ${g.meaning}`),
  ].filter(Boolean);

  return [
    `# Applied engineering prompt — ${projectName}`,
    '',
    'You are an AI coding agent working in this repository. Implement ONLY the applicable engineering checks below. Do not create scaffolding for checks that do not apply to this project.',
    '',
    '## Project context',
    ...contextLines,
    '',
    '## Working rules',
    '1. Inspect the actual source before editing. Never invent files, routes, functions or dependencies.',
    '2. Work one group at a time. After each change run type-check, lint, build and the relevant tests.',
    '3. Preserve existing behaviour, API contracts and user data.',
    '4. For every check report: status (closed / Not verified), evidence (file:line), change made, verification command and result, regression risk.',
    '5. If a check cannot be verified here, write "Not verified" and state the blocker.',
    '',
    '## Applicable engineering work',
    '',
    body || 'No open engineering items in this run.',
    '',
    '## Definition of done',
    'Every listed check is closed with a passing verification, or explicitly marked Not verified with a concrete blocker.',
  ].join('\n');
}
