// AI Engineering Board — a board of specialist planning brains that turns a
// static analysis into one professional implementation roadmap. Every claim is
// grounded in the run's recorded capabilities, findings and file evidence;
// unproven items stay "Not verified" instead of being asserted as missing.

import type {
  EngineeringCapabilityRecord,
  FindingRecord,
  ImportedFileRecord,
} from './contracts.ts';
import type { ProductAssessment } from '../server/analysis/productIntelligence.ts';

export type BrainId =
  | 'product'
  | 'architecture'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'auth'
  | 'security'
  | 'reliability'
  | 'devops'
  | 'qa'
  | 'admin';

export interface BrainSpec {
  id: BrainId;
  name: string;
  role: string;
  focus: string;
  capabilityIds: string[];
  fileHints: string[];
}

export const BRAIN_SPECS: BrainSpec[] = [
  { id: 'product', name: 'Product & Domain', role: 'Senior product engineer', focus: 'What the product does, users, workflows and what is missing from a complete product.', capabilityIds: [], fileHints: ['readme', 'docs'] },
  { id: 'architecture', name: 'Architecture & Boundaries', role: 'Principal architect', focus: 'Layers, module ownership, dependency direction and clean boundaries.', capabilityIds: ['CAP-ARCHITECTURE'], fileHints: ['src', 'server', 'shared'] },
  { id: 'frontend', name: 'Frontend & UX', role: 'Staff frontend engineer', focus: 'Screens, states, accessibility, responsiveness and live browser behaviour.', capabilityIds: ['CAP-FE-RESILIENCE', 'CAP-ACCESSIBILITY'], fileHints: ['src', 'components', 'pages', 'app'] },
  { id: 'backend', name: 'Backend & API', role: 'Staff backend engineer', focus: 'Routes, validation, structured errors, contracts and idempotent writes.', capabilityIds: ['CAP-BE-VALIDATION', 'CAP-BE-ERROR-HANDLER', 'CAP-IDEMPOTENCY', 'CAP-PERFORMANCE'], fileHints: ['server', 'api', 'routes'] },
  { id: 'database', name: 'Database & Data', role: 'Data engineer', focus: 'Migrations, transactions, indexes, retention and safe data access.', capabilityIds: ['CAP-DB-MIGRATIONS', 'CAP-TRANSACTION', 'CAP-CONCURRENCY', 'CAP-CACHING'], fileHints: ['db', 'database', 'migration', 'schema'] },
  { id: 'auth', name: 'Auth & Access Control', role: 'Security engineer', focus: 'Session lifecycle, logout invalidation, ownership and role checks.', capabilityIds: ['CAP-AUTH-ACCESS', 'CAP-SESSION'], fileHints: ['auth', 'session', 'jwt'] },
  { id: 'security', name: 'Security & Abuse Protection', role: 'Application security engineer', focus: 'Rate limiting, body limits, headers, secrets, XSS/CSRF/injection and audit trails.', capabilityIds: ['CAP-SEC-RATE-LIMIT', 'CAP-ABUSE', 'CAP-OBSERVABILITY'], fileHints: ['security', 'middleware', 'config'] },
  { id: 'reliability', name: 'Reliability & Performance', role: 'SRE', focus: 'Timeouts, retries, graceful shutdown, recovery, caching and bounded reads.', capabilityIds: ['CAP-REL-HEALTH', 'CAP-RECOVERY'], fileHints: ['server', 'jobs', 'config'] },
  { id: 'devops', name: 'DevOps & Deployment', role: 'Platform engineer', focus: 'Environment config, containers, CI/CD, rollback, versioning and deployment docs.', capabilityIds: ['CAP-OPS-ENV', 'CAP-DEPLOYMENT', 'CAP-DOCUMENTATION'], fileHints: ['dockerfile', '.github', 'config', 'readme'] },
  { id: 'qa', name: 'Testing & Quality', role: 'QA lead', focus: 'Unit, integration and browser tests, CI gating, lint and type checks.', capabilityIds: ['CAP-TEST-SUITE'], fileHints: ['tests', 'spec', 'vitest', 'jest'] },
  { id: 'admin', name: 'Admin Console', role: 'Product operations engineer', focus: 'Which admin panels are needed, who uses them, and what actions they must support.', capabilityIds: [], fileHints: ['admin', 'dashboard', 'settings'] },
];

export type BoardStatus = 'evidenced' | 'signal' | 'unproven';

export interface BrainPlan {
  id: BrainId;
  name: string;
  role: string;
  focus: string;
  status: BoardStatus;
  current: string;
  missing: string;
  recommendations: string[];
  files: string[];
  acceptance: string[];
  risks: string;
}

export interface RoadmapPhase {
  phase: number;
  title: string;
  goal: string;
  items: string[];
  verification: string;
}

export interface EngineeringBoard {
  projectName: string;
  category: string;
  comparison: {
    reference: string;
    why: string;
    sharedWithReference: string[];
    gapsToClose: string[];
    caveat: string;
  };
  brains: BrainPlan[];
  adminPanels: Array<{ name: string; users: string; actions: string[]; evidence: string }>;
  roadmap: RoadmapPhase[];
  integratedSummary: string;
  generatedBy: 'ai' | 'deterministic';
  model: string | null;
  note: string;
  applyPrompt: string;
}

export interface BoardInput {
  projectName: string;
  category: string;
  purpose: string;
  capabilities: EngineeringCapabilityRecord[];
  findings: FindingRecord[];
  files: ImportedFileRecord[];
  product: ProductAssessment | null;
  browserNote: string | null;
}

function statusFor(spec: BrainSpec, caps: EngineeringCapabilityRecord[], findings: FindingRecord[]): BoardStatus {
  const related = caps.filter((c) => spec.capabilityIds.includes(c.capabilityId));
  if (related.some((c) => c.status === 'PRESENT_EVIDENCED')) return 'evidenced';
  const text = findings.map((f) => `${f.title} ${f.category}`).join(' ').toLowerCase();
  if (spec.fileHints.some((h) => text.includes(h)) || related.length) return 'signal';
  return 'unproven';
}

function referencedPaths(spec: BrainSpec, files: ImportedFileRecord[], caps: EngineeringCapabilityRecord[] = []): string[] {
  const hits = files.filter((f) => !f.excluded && spec.fileHints.some((h) => f.relativePath.toLowerCase().includes(h)));
  const paths = hits.slice(0, 4).map((f) => f.relativePath);
  if (paths.length) return paths;
  // Capability evidence often names the exact file even when the path hints
  // do not match, so use it before falling back to "locate in repository".
  for (const cap of caps.filter((c) => spec.capabilityIds.includes(c.capabilityId))) {
    for (const text of cap.supportingEvidence ?? []) {
      const match = text.match(/([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)/);
      if (match && files.some((f) => f.relativePath === match[1])) {
        paths.push(match[1]);
        if (paths.length >= 4) return paths;
      }
    }
  }
  if (paths.length) return [...new Set(paths)];
  // Last resort: point the agent at real source files rather than a guess.
  const backend = files.filter((f) => !f.excluded && f.category === 'Backend source');
  const frontend = files.filter((f) => !f.excluded && f.category === 'Frontend source');
  const source = backend.length ? backend : frontend;
  return source.slice(0, 2).map((f) => f.relativePath);
}

function pickReference(input: BoardInput): EngineeringBoard['comparison'] {
  const text = `${input.category} ${input.purpose} ${(input.product?.features ?? []).map((f) => f.name).join(' ')}`.toLowerCase();
  const isMarketplace = /order|delivery|vendor|cart|payment|listing|marketplace|booking/.test(text);
  const reference = isMarketplace
    ? 'Marketplace / delivery platform (orders, vendors, fulfilment, tracking)'
    : 'Modern full-stack SaaS application (auth, workspace, admin, API, data, observability)';
  return {
    reference,
    why: 'Used only as a professional reference model to expose missing capabilities — not as a claim that this project is that product.',
    sharedWithReference: input.capabilities.filter((c) => c.status === 'PRESENT_EVIDENCED').slice(0, 6).map((c) => c.name),
    gapsToClose: input.capabilities.filter((c) => c.applicable && ['MISSING', 'PARTIAL', 'DEFECTIVE', 'UNKNOWN'].includes(c.status)).slice(0, 6).map((c) => c.name),
    caveat: 'Comparison is a planning aid. Verify every item against this project’s own source before implementing.',
  };
}

function deterministicAdminPanels(input: BoardInput): EngineeringBoard['adminPanels'] {
  const hasAuth = input.capabilities.some((c) => c.capabilityId === 'CAP-AUTH-ACCESS' && c.status === 'PRESENT_EVIDENCED');
  const hasData = input.files.some((f) => /database|migration|schema/i.test(f.relativePath));
  return [
    {
      name: 'Operations dashboard',
      users: 'Product owners and support staff',
      actions: ['See product usage and health', 'Review failed jobs and errors', 'Export records for analysis'],
      evidence: hasData ? 'Data layer evidenced' : 'Not verified — data layer not evidenced',
    },
    {
      name: 'User & access administration',
      users: 'Administrators',
      actions: ['List users and roles', 'Suspend access', 'Review permission changes'],
      evidence: hasAuth ? 'Access control evidenced' : 'Not verified — access control not evidenced',
    },
    {
      name: 'Configuration & integrations',
      users: 'Administrators and engineers',
      actions: ['Manage environment settings', 'Rotate provider credentials', 'Review connected services'],
      evidence: input.capabilities.some((c) => c.capabilityId === 'CAP-OPS-ENV' && c.status === 'PRESENT_EVIDENCED')
        ? 'Configuration template evidenced'
        : 'Not verified — configuration template not evidenced',
    },
  ];
}

function roadmapFrom(brains: BrainPlan[], comparison: EngineeringBoard['comparison']): RoadmapPhase[] {
  const priority = (b: BrainPlan) => b.status === 'evidenced' ? 2 : b.status === 'signal' ? 1 : 0;
  const ordered = [...brains].sort((a, b) => priority(b) - priority(a));
  const concrete = ordered.filter((b) => b.status !== 'evidenced')
    .slice(0, 6)
    .map((b) => `${b.name}: ${b.recommendations[0]}`);
  return [
    {
      phase: 1,
      title: 'Stabilise the foundation',
      goal: 'Close confirmed defects and unproven controls before adding features.',
      items: concrete.slice(0, 3),
      verification: 'Type-check, lint, build and the relevant tests pass after each change.',
    },
    {
      phase: 2,
      title: 'Complete the professional baseline',
      goal: comparison.gapsToClose.length ? 'Close the gaps identified against the reference model.' : 'Close the remaining unproven controls from the specialist plans.',
      items: comparison.gapsToClose.length ? comparison.gapsToClose.slice(0, 5) : concrete.slice(3, 6),
      verification: 'Each item has a passing verification or is explicitly marked Not verified.',
    },
    {
      phase: 3,
      title: 'Implement the admin and operations layer',
      goal: 'Give operators safe, auditable control of the system.',
      items: ['Operations dashboard', 'User & access administration', 'Configuration & integrations'],
      verification: 'Every admin action is role-checked, audited and covered by an integration test.',
    },
  ];
}

export function buildDeterministicBoard(input: BoardInput): EngineeringBoard {
  const brains: BrainPlan[] = BRAIN_SPECS.map((spec) => {
    const status = statusFor(spec, input.capabilities, input.findings);
    const related = input.capabilities.filter((c) => spec.capabilityIds.includes(c.capabilityId));
    const files = referencedPaths(spec, input.files, input.capabilities);
    const recommendations = related
      .filter((c) => c.applicable && c.status !== 'PRESENT_EVIDENCED')
      .slice(0, 3)
      .map((c) => `${c.name}: ${c.recommendedImplementation || c.name}`);
    const acceptance = related
      .filter((c) => c.applicable)
      .slice(0, 2)
      .flatMap((c) => c.acceptanceCriteria.slice(0, 1));
    return {
      id: spec.id,
      name: spec.name,
      role: spec.role,
      focus: spec.focus,
      status,
      current: status === 'evidenced'
        ? `${related.filter((c) => c.status === 'PRESENT_EVIDENCED').map((c) => c.name).join(', ')} evidenced.`
        : status === 'signal'
          ? `Candidate signals recorded in ${files.join(', ') || 'source'}; runtime proof not established.`
          : 'Not verified — no supporting evidence recorded for this area in this run.',
      missing: recommendations.length ? recommendations.join('; ') : (status === 'unproven' ? 'Verify this area in source before deciding.' : 'No open item recorded.'),
      recommendations: recommendations.length ? recommendations : [`Inspect ${files[0] || 'the relevant module'} and document the current behaviour.`],
      files,
      acceptance: acceptance.length ? acceptance : [`Record evidence for ${spec.name.toLowerCase()} with file and line.`],
      risks: status === 'unproven' ? 'Assuming absence without source verification.' : 'Change may affect connected modules; check callers before editing.',
    };
  });
  const comparison = pickReference(input);
  return {
    projectName: input.projectName,
    category: input.category,
    comparison,
    brains,
    adminPanels: deterministicAdminPanels(input),
    roadmap: roadmapFrom(brains, comparison),
    integratedSummary: `${input.projectName} is a ${input.category}. Evidence-backed areas are kept; unproven areas are planned rather than assumed missing. Follow the roadmap in phases and verify each item.`,
    generatedBy: 'deterministic',
    model: null,
    note: 'Deterministic baseline from this run’s evidence. AI enrichment is applied when a connected model is available.',
    applyPrompt: '',
  };
}

export function buildEngineeringBoardPrompt(input: BoardInput): string {
  const evidence = input.capabilities
    .filter((c) => c.applicable && c.status !== 'PRESENT_EVIDENCED')
    .slice(0, 14)
    .map((c) => `${c.capabilityId}=${c.status}: ${c.recommendedImplementation}`)
    .join('\n');
  const findings = input.findings.slice(0, 8).map((f) => `[${f.id}] ${f.title} (${f.severity}/${f.confidence})`).join('\n');
  const files = input.files.filter((f) => !f.excluded).slice(0, 45).map((f) => f.relativePath).join('\n');
  return [
    `PROJECT: ${input.projectName}`,
    `CATEGORY: ${input.category}`,
    `PURPOSE: ${input.purpose || 'Not verified'}`,
    '',
    'APPLICABLE OPEN CAPABILITIES',
    evidence || 'None recorded',
    '',
    'CONFIRMED / SUSPECTED ISSUES',
    findings || 'None recorded',
    '',
    'FILE INVENTORY (first 45)',
    files || 'None recorded',
    '',
    `BROWSER VERIFICATION: ${input.browserNote || 'Not verified'}`,
    '',
    'You are a board of 11 specialist engineering brains: product, architecture, frontend, backend, database, auth, security, reliability, devops, qa, admin. Each brain must reason only from the supplied evidence, never invent a file or feature, and mark unproven areas as Not verified.',
    'Return ONE JSON object with keys: boards (array of 11 objects {id,name,current,missing,recommendations,files,acceptance,risks}), comparison ({reference,gapsToClose}), adminPanels (array of {name,users,actions}), roadmap (array of up to 3 {title,goal,items}), integratedSummary (string).',
    'Keep every string short and concrete. Use only file paths from the inventory.',
  ].join('\n');
}

function asStrings(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v)).filter((v) => v.trim().length > 0).slice(0, 6);
  if (typeof value === 'string' && value.trim()) return [value];
  return [];
}

export function mergeAiBoard(base: EngineeringBoard, data: unknown, model: string): EngineeringBoard {
  if (!data || typeof data !== 'object') return base;
  const obj = data as Record<string, unknown>;
  const aiBoards = Array.isArray(obj.boards) ? obj.boards as Array<Record<string, unknown>> : [];
  const brains = base.brains.map((brain) => {
    const match = aiBoards.find((b) => b.id === brain.id || String(b.name || '').toLowerCase().includes(brain.name.toLowerCase().split(' ')[0]));
    if (!match) return brain;
    return {
      ...brain,
      current: typeof match.current === 'string' ? match.current.slice(0, 500) : brain.current,
      missing: typeof match.missing === 'string' ? match.missing.slice(0, 500) : brain.missing,
      recommendations: asStrings(match.recommendations).length ? asStrings(match.recommendations) : brain.recommendations,
      files: asStrings(match.files).filter((p) => base.brains.some((b) => b.files.includes(p)) || /\.[a-z0-9]+$/i.test(p)).slice(0, 5),
      acceptance: asStrings(match.acceptance).length ? asStrings(match.acceptance) : brain.acceptance,
      risks: typeof match.risks === 'string' ? match.risks.slice(0, 300) : brain.risks,
    };
  });
  const cmp = obj.comparison && typeof obj.comparison === 'object' ? obj.comparison as Record<string, unknown> : null;
  const comparison = cmp ? {
    ...base.comparison,
    reference: typeof cmp.reference === 'string' ? cmp.reference : base.comparison.reference,
    gapsToClose: asStrings(cmp.gapsToClose).length ? asStrings(cmp.gapsToClose) : base.comparison.gapsToClose,
  } : base.comparison;
  const adminRaw = Array.isArray(obj.adminPanels) ? obj.adminPanels as Array<Record<string, unknown>> : [];
  const adminPanels = adminRaw.length ? adminRaw.slice(0, 6).map((p, i) => ({
    name: String(p.name || `Admin panel ${i + 1}`),
    users: String(p.users || 'Administrators'),
    actions: asStrings(p.actions),
    evidence: 'AI-proposed — verify in source.',
  })) : base.adminPanels;
  const roadmapRaw = Array.isArray(obj.roadmap) ? obj.roadmap as Array<Record<string, unknown>> : [];
  const roadmap = roadmapRaw.length ? roadmapRaw.slice(0, 3).map((p, i) => {
    const deterministic = base.roadmap[i];
    return {
      phase: i + 1,
      title: String(p.title || deterministic?.title || `Phase ${i + 1}`),
      goal: String(p.goal || deterministic?.goal || ''),
      items: asStrings(p.items),
      verification: deterministic?.verification || 'Verify with build and tests after each change.',
    };
  }) : base.roadmap;
  const merged: EngineeringBoard = {
    ...base,
    brains,
    comparison,
    adminPanels,
    roadmap,
    integratedSummary: typeof obj.integratedSummary === 'string' ? obj.integratedSummary.slice(0, 1200) : base.integratedSummary,
    generatedBy: 'ai',
    model,
    note: `AI-guided plan from ${model}; every item must still be verified against source.`,
  };
  return { ...merged, applyPrompt: buildBoardApplyPrompt(merged) };
}

export function buildBoardApplyPrompt(board: EngineeringBoard): string {
  const brainLines = board.brains.filter((b) => b.status !== 'evidenced').map((b) => [
    `### ${b.name} (${b.status})`,
    `Current: ${b.current}`,
    `Missing or unproven: ${b.missing}`,
    `Do: ${b.recommendations.join(' | ')}`,
    `Files: ${b.files.length ? b.files.join(', ') : 'locate in repository'}`,
    `Acceptance: ${b.acceptance.join(' | ')}`,
    `Risk: ${b.risks}`,
  ].join('\n')).join('\n\n');
  const phaseLines = board.roadmap.map((p) => `Phase ${p.phase} — ${p.title}: ${p.items.join('; ') || 'see specialist plans'}`).join('\n');
  const adminLines = board.adminPanels.map((p) => `- ${p.name} (${p.users}): ${p.actions.join(', ')}`).join('\n');
  return [
    `# Engineering Board implementation prompt — ${board.projectName}`,
    '',
    'You are a senior engineering team working in this repository. Implement the professional roadmap below using ONLY the evidence recorded by AEGIS.',
    '',
    '## Rules',
    '1. Inspect real source before editing. Never invent a file, route, table, dependency or user.',
    '2. Mark unproven claims as "Not verified" instead of treating them as facts.',
    '3. Work phase by phase. After each change run type-check, lint, build and relevant tests.',
    '4. Preserve public behaviour, API contracts and user data. Add compatible migrations only.',
    '5. Report each item as: status (closed / Not verified), evidence (file:line), change made, verification result, regression risk.',
    '',
    `## Reference model\n${board.comparison.reference}\nGaps against this reference: ${board.comparison.gapsToClose.join('; ') || 'None recorded — unproven controls are listed in the specialist plans below.'}`,
    '',
    '## Roadmap',
    phaseLines,
    '',
    '## Specialist plans',
    brainLines || 'All specialist areas are evidenced or require verification only.',
    '',
    '## Admin console',
    adminLines,
    '',
    '## Definition of done',
    'Every listed item is either closed with a passing verification, or explicitly marked Not verified with a concrete blocker.',
  ].join('\n');
}
