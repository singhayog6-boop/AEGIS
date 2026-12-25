// Professional engineering standards expected of a production website/app.
// These are domain expectations, NOT claims about any analysed project.
// Status is computed only from evidence supplied by the run; when evidence is
// absent the result is "Not evidenced" — never "missing" by assumption.

import type {
  EngineeringCapabilityRecord,
  FindingRecord,
  ImportedFileRecord,
} from './contracts.ts';

export type StandardGroup =
  | 'Security'
  | 'Reliability'
  | 'Performance'
  | 'Observability'
  | 'Data & privacy'
  | 'Frontend & UX'
  | 'Testing & quality'
  | 'DevOps & deployment'
  | 'Architecture & maintainability'
  | 'AI engineering';

export const STANDARD_GROUPS: StandardGroup[] = [
  'Security',
  'Reliability',
  'Performance',
  'Observability',
  'Data & privacy',
  'Frontend & UX',
  'Testing & quality',
  'DevOps & deployment',
  'Architecture & maintainability',
  'AI engineering',
];

export type StandardStatus = 'evidenced' | 'partial' | 'gap' | 'signal' | 'unverified' | 'not_applicable';

export interface ProfessionalStandardDef {
  id: string;
  group: StandardGroup;
  name: string;
  why: string;
  verify: string;
  // Evidence sources used for detection. Capability IDs are the strongest signal.
  capabilities?: string[];
  paths?: string[];
  findingWords?: string[];
}

export const PROFESSIONAL_STANDARDS: ProfessionalStandardDef[] = [
  // ---------------------------------------------------------------- Security
  { id: 'sec-tls', group: 'Security', name: 'HTTPS / TLS on every endpoint', why: 'Traffic must be encrypted in transit and clients forced onto HTTPS with HSTS.', verify: 'Load the site over http:// and confirm redirect to https://; check HSTS header and certificate validity.' },
  { id: 'sec-headers', group: 'Security', name: 'Security response headers', why: 'CSP, X-Content-Type-Options, X-Frame-Options and Referrer-Policy prevent common browser attacks.', verify: 'Inspect response headers with curl -I and check each header value.', capabilities: ['CAP-SEC-RATE-LIMIT'] },
  { id: 'sec-cors', group: 'Security', name: 'CORS origin allowlist', why: 'Wildcard CORS lets any site read authenticated responses.', verify: 'Send Origin: https://evil.example and confirm the request is rejected.', findingWords: ['cors', 'origin'] },
  { id: 'sec-rate', group: 'Security', name: 'Rate limiting', why: 'Without per-client limits, login and AI endpoints are open to brute force and cost abuse.', verify: 'Send more requests than the configured threshold and expect HTTP 429.', capabilities: ['CAP-SEC-RATE-LIMIT'] },
  { id: 'sec-body', group: 'Security', name: 'Request size limits', why: 'Unbounded bodies allow memory exhaustion and denial of service.', verify: 'POST an oversized body and expect HTTP 413.', capabilities: ['CAP-ABUSE', 'CAP-SEC-RATE-LIMIT'] },
  { id: 'sec-validation', group: 'Security', name: 'Input schema validation', why: 'Fields, types and bounds must be checked before use; extra fields must not silently pass.', verify: 'Send wrong types, empty values and extra fields; expect a consistent 400.', capabilities: ['CAP-BE-VALIDATION'] },
  { id: 'sec-xss', group: 'Security', name: 'Output encoding / XSS defence', why: 'Untrusted text rendered as HTML can execute script in another user’s browser.', verify: 'Inject a harmless <script> marker into every input and confirm it renders as text.', findingWords: ['xss', 'sanitiz', 'innerhtml'] },
  { id: 'sec-csrf', group: 'Security', name: 'CSRF protection for state changes', why: 'Cookie-authenticated POST routes need an anti-CSRF token or SameSite=Strict.', verify: 'Submit a cross-site form POST and confirm it is rejected.', paths: ['csrf', 'sameSite'] },
  { id: 'sec-auth', group: 'Security', name: 'Authentication and session lifecycle', why: 'Sessions must expire, be invalidated on logout, and reject tampered tokens.', verify: 'Use the app, log out, then replay the old cookie/token; expect 401.', capabilities: ['CAP-AUTH-ACCESS', 'CAP-SESSION'] },
  { id: 'sec-authz', group: 'Security', name: 'Authorization / ownership checks', why: 'Authentication alone does not stop user A reading user B’s data.', verify: 'Log in as user A and request user B’s resource id; expect 403.', capabilities: ['CAP-AUTH-ACCESS'] },
  { id: 'sec-passwords', group: 'Security', name: 'Password storage with slow hash', why: 'Passwords must never be stored in plain text or fast hashes.', verify: 'Inspect the storage code for argon2/bcrypt/scrypt and a per-user salt.', paths: ['bcrypt', 'argon2', 'scrypt'] },
  { id: 'sec-secrets', group: 'Security', name: 'Secrets outside source control', why: 'Committed API keys and passwords are exposed to everyone with repository access.', verify: 'Search the repository for sk-, AKIA, private keys and check the .env template has placeholders only.', capabilities: ['CAP-OPS-ENV'], findingWords: ['secret', 'credential', 'hardcoded', 'api key'] },
  { id: 'sec-deps', group: 'Security', name: 'Dependency vulnerability scanning', why: 'Known CVEs in dependencies are a common production entry point.', verify: 'Run npm audit / pip-audit / osv-scanner and review the report.', paths: ['dependabot', 'audit', 'osv-scanner'] },
  { id: 'sec-upload', group: 'Security', name: 'Upload validation', why: 'File type, size and storage path must be constrained to prevent path traversal and malware upload.', verify: 'Upload a renamed .exe, a 0-byte file and a path-like filename; expect rejection.', paths: ['upload', 'multer', 'multipart'] },
  { id: 'sec-sqli', group: 'Security', name: 'SQL injection prevention', why: 'Queries must use bound parameters, never string concatenation.', verify: 'Send a quote-based payload into a search field and confirm it does not change the query.', findingWords: ['sql injection', 'string concat', 'interpolat'] },
  { id: 'sec-ssrf', group: 'Security', name: 'SSRF protection on outbound URLs', why: 'User-supplied URLs must not reach internal metadata services or private networks.', verify: 'Submit http://169.254.169.254/ and confirm it is blocked.', paths: ['allowlist', 'private ip', 'ssrf'] },
  { id: 'sec-auditlog', group: 'Security', name: 'Security audit trail', why: 'Login, permission and destructive actions must be attributable during an incident.', verify: 'Perform a privileged action and confirm an immutable log entry with actor and timestamp.', capabilities: ['CAP-OBSERVABILITY'] },

  // ------------------------------------------------------------- Reliability
  { id: 'rel-health', group: 'Reliability', name: 'Health and readiness checks', why: 'Orchestrators need a real readiness signal, not just an open port.', verify: 'Call /api/health and verify it reports dependency status.', capabilities: ['CAP-REL-HEALTH'] },
  { id: 'rel-timeout', group: 'Reliability', name: 'Outbound timeouts', why: 'A single slow dependency must not hang every request.', verify: 'Point a dependency at a black-hole address and confirm the request times out boundedly.', capabilities: ['CAP-REL-HEALTH'] },
  { id: 'rel-retry', group: 'Reliability', name: 'Retry with backoff', why: 'Transient failures need a bounded retry, not an immediate tight loop.', verify: 'Simulate one 503 and one permanent 401; confirm only the transient one is retried.', capabilities: ['CAP-AI-ENGINEERING', 'CAP-RECOVERY'] },
  { id: 'rel-shutdown', group: 'Reliability', name: 'Graceful shutdown', why: 'SIGTERM must stop new work, drain in-flight requests and close resources.', verify: 'Send SIGTERM during a request and confirm a clean exit with no dropped writes.', capabilities: ['CAP-REL-HEALTH'] },
  { id: 'rel-recovery', group: 'Reliability', name: 'Bounded job recovery', why: 'Interrupted jobs must resume from a checkpoint rather than restart or vanish.', verify: 'Restart mid-job and confirm the saved checkpoint is reused.', capabilities: ['CAP-RECOVERY'] },
  { id: 'rel-idempotency', group: 'Reliability', name: 'Idempotent writes', why: 'A retried payment or create request must not apply twice.', verify: 'Send the same idempotency key twice and confirm one persisted effect.', capabilities: ['CAP-IDEMPOTENCY'] },
  { id: 'rel-transaction', group: 'Reliability', name: 'Atomic transactions', why: 'A failure halfway through a multi-step write must roll back everything.', verify: 'Force a failure after the first write and confirm no partial state remains.', capabilities: ['CAP-TRANSACTION'] },
  { id: 'rel-concurrency', group: 'Reliability', name: 'Concurrent update control', why: 'Parallel requests must not corrupt counters or balances.', verify: 'Fire N parallel increments and confirm the final value is exactly N.', capabilities: ['CAP-CONCURRENCY'] },
  { id: 'rel-backup', group: 'Reliability', name: 'Backup and restore path', why: 'A production system needs a tested restore, not just a dump.', verify: 'Restore the latest backup into a scratch environment and validate row counts.', paths: ['backup', 'restore'] },
  { id: 'rel-circuit', group: 'Reliability', name: 'Circuit breaker for failing dependencies', why: 'Repeatedly calling a dead dependency wastes capacity and slows all users.', verify: 'Fail a dependency N times and confirm calls are short-circuited before recovering.', paths: ['circuit breaker', 'circuitbreaker'] },

  // ------------------------------------------------------------- Performance
  { id: 'perf-pagination', group: 'Performance', name: 'Paginated / bounded list reads', why: 'Unbounded SELECT * grows slower and larger every day.', verify: 'Request a list endpoint with 100k rows and confirm a bounded page.', capabilities: ['CAP-PERFORMANCE'] },
  { id: 'perf-indexes', group: 'Performance', name: 'Indexes on hot queries', why: 'Filtered and joined columns need indexes as data grows.', verify: 'Run EXPLAIN on the top 5 queries and confirm index usage.', capabilities: ['CAP-DB-MIGRATIONS'] },
  { id: 'perf-cache', group: 'Performance', name: 'Isolated cache with invalidation', why: 'Shared cache keys leak data between users; stale caches serve wrong state.', verify: 'Change data as user A and confirm user B sees the updated value.', capabilities: ['CAP-CACHING'] },
  { id: 'perf-cdn', group: 'Performance', name: 'Static asset delivery / CDN', why: 'Assets should be cached and served close to the user.', verify: 'Check cache-control headers and asset URLs on a cold load.', paths: ['cdn', 'cloudfront', 'vercel.json', 'netlify'] },
  { id: 'perf-bundle', group: 'Performance', name: 'Bundle size budget', why: 'A growing JS bundle directly slows first paint.', verify: 'Run the production build and inspect the emitted chunk sizes.', paths: ['vite.config', 'webpack', 'next.config', 'bundle'] },
  { id: 'perf-lazy', group: 'Performance', name: 'Lazy loading of heavy screens', why: 'Code not needed on first load should not block it.', verify: 'Confirm route-level dynamic imports in the build output.', paths: ['lazy', 'dynamic(', 'react.lazy'] },

  // ----------------------------------------------------------- Observability
  { id: 'obs-logs', group: 'Observability', name: 'Structured logging', why: 'Plain console text cannot be filtered or correlated in production.', verify: 'Trigger an error and confirm a JSON log with level, request id and action.', capabilities: ['CAP-OPS-ENV'] },
  { id: 'obs-correlation', group: 'Observability', name: 'Request correlation IDs', why: 'One user action spans several services; a shared id makes it traceable.', verify: 'Send X-Request-Id and confirm it appears in every related log line.', capabilities: ['CAP-OBSERVABILITY'] },
  { id: 'obs-errortrack', group: 'Observability', name: 'Error tracking / crash reporting', why: 'Silent client failures are otherwise invisible to the team.', verify: 'Throw a test error and confirm it reaches the tracking dashboard.', paths: ['sentry', 'datadog', 'rollbar'] },
  { id: 'obs-metrics', group: 'Observability', name: 'Application metrics', why: 'Latency and error-rate trends reveal degradation before users complain.', verify: 'Check /metrics or the vendor dashboard for request duration and error counters.', paths: ['prometheus', 'metrics', 'opentelemetry'] },
  { id: 'obs-alerts', group: 'Observability', name: 'Alerting on failure rates', why: 'A metric without an alert still requires someone to stare at a graph.', verify: 'Force the error rate above the threshold and confirm an alert fires.', paths: ['alert', 'pagerduty', 'slack webhook'] },

  // ----------------------------------------------------------- Data & privacy
  { id: 'data-migrations', group: 'Data & privacy', name: 'Versioned schema migrations', why: 'Manual schema edits drift between environments and break deploys.', verify: 'Apply all migrations to an empty database and confirm the expected schema.', capabilities: ['CAP-DB-MIGRATIONS'] },
  { id: 'data-retention', group: 'Data & privacy', name: 'Retention and deletion rules', why: 'Storing personal data indefinitely creates legal and breach risk.', verify: 'Confirm a documented retention period and a working deletion path.', capabilities: ['CAP-PRIVACY'] },
  { id: 'data-minimization', group: 'Data & privacy', name: 'Personal data minimization', why: 'Only data needed for the stated purpose should be collected.', verify: 'List collected fields and remove any not used by a documented workflow.', capabilities: ['CAP-PRIVACY'] },
  { id: 'data-consent', group: 'Data & privacy', name: 'Consent records for external processing', why: 'Sending user data to a third-party AI provider requires a recorded permission.', verify: 'Confirm per-project consent is stored and revocation blocks further transfer.', capabilities: ['CAP-LEGAL'] },
  { id: 'data-export', group: 'Data & privacy', name: 'User data export', why: 'Users must be able to retrieve their own data in a portable format.', verify: 'Request an export and confirm it contains the user’s records only.', paths: ['export', 'gdpr'] },
  { id: 'data-audit', group: 'Data & privacy', name: 'Data access audit trail', why: 'Reads of sensitive records must be attributable.', verify: 'Read a sensitive record and confirm an audit entry with actor and time.', capabilities: ['CAP-OBSERVABILITY'] },

  // -------------------------------------------------------------- Frontend UX
  { id: 'fe-boundary', group: 'Frontend & UX', name: 'Error boundaries', why: 'One broken component must not blank the entire screen.', verify: 'Force a child component to throw and confirm a scoped fallback UI.', capabilities: ['CAP-FE-RESILIENCE'] },
  { id: 'fe-states', group: 'Frontend & UX', name: 'Loading, empty and error states', why: 'A screen with no data or a failed request must still explain itself.', verify: 'Visit each screen with zero data and with a failed API response.', capabilities: ['CAP-FE-RESILIENCE'] },
  { id: 'fe-a11y', group: 'Frontend & UX', name: 'Keyboard access and accessible names', why: 'Controls must work without a mouse and be labelled for screen readers.', verify: 'Tab through every screen and check visible focus and accessible names.', capabilities: ['CAP-ACCESSIBILITY'] },
  { id: 'fe-responsive', group: 'Frontend & UX', name: 'Responsive layout', why: 'Mobile and narrow widths must not clip or overlap controls.', verify: 'Resize to 375px and check every screen for overflow.', paths: ['responsive', 'media query', 'tailwind'] },
  { id: 'fe-form', group: 'Frontend & UX', name: 'Form validation feedback', why: 'Invalid input must be explained next to the field, not only in a toast.', verify: 'Submit empty and invalid forms and check inline messages.', paths: ['validation', 'form'] },
  { id: 'fe-seo', group: 'Frontend & UX', name: 'Page metadata / SEO basics', why: 'Public pages need a title, description and crawl directives.', verify: 'View source on each public route and check title, meta description and robots.', paths: ['metadata', 'robots.txt', 'sitemap'] },
  { id: 'fe-compat', group: 'Frontend & UX', name: 'Browser support definition', why: 'Without a browserslist, build output silently targets an unknown set.', verify: 'Check browserslist / .browserslistrc and test the oldest supported browser.', paths: ['browserslist'] },

  // -------------------------------------------------------- Testing & quality
  { id: 'test-unit', group: 'Testing & quality', name: 'Automated unit tests', why: 'Critical logic needs repeatable automated checks before each release.', verify: 'Run the unit suite and confirm it passes from a clean checkout.', capabilities: ['CAP-TEST-SUITE'] },
  { id: 'test-integration', group: 'Testing & quality', name: 'Integration tests for routes', why: 'Unit tests do not prove that routes, validation and storage work together.', verify: 'Run an integration suite that exercises each production route.', capabilities: ['CAP-TEST-SUITE'] },
  { id: 'test-e2e', group: 'Testing & quality', name: 'End-to-end browser tests', why: 'Only a real browser proves that screens and navigation still work.', verify: 'Run Playwright/Cypress across the main user journey.', paths: ['playwright', 'cypress', 'browser.py'] },
  { id: 'test-ci', group: 'Testing & quality', name: 'CI pipeline runs tests', why: 'Tests that only run locally will eventually be skipped.', verify: 'Open a pull request and confirm the CI job runs and gates merge.', paths: ['.github/workflows', 'gitlab-ci', 'jenkinsfile'] },
  { id: 'test-coverage', group: 'Testing & quality', name: 'Coverage thresholds', why: 'A coverage number without a threshold is not enforced.', verify: 'Confirm the test config defines a minimum coverage percentage.', paths: ['coverage', 'vitest.config', 'jest.config'] },
  { id: 'test-lint', group: 'Testing & quality', name: 'Lint and format enforcement', why: 'Automated style checks remove review noise and catch common mistakes.', verify: 'Run lint and confirm it fails on an intentionally badly formatted file.', paths: ['eslint', 'prettier', 'biome'] },
  { id: 'test-types', group: 'Testing & quality', name: 'Static type checking', why: 'Type errors caught at build time are cheaper than runtime incidents.', verify: 'Run tsc --noEmit or mypy and confirm zero errors.', paths: ['tsconfig', 'mypy', 'pyright'] },

  // ------------------------------------------------------- DevOps / deployment
  { id: 'ops-env', group: 'DevOps & deployment', name: 'Environment configuration template', why: 'A new environment must be reproducible without guessing secret names.', verify: 'Copy .env.example to .env and confirm the app starts with documented values.', capabilities: ['CAP-OPS-ENV'] },
  { id: 'ops-container', group: 'DevOps & deployment', name: 'Containerized runtime', why: 'A container makes the runtime deterministic across machines.', verify: 'Build the image and run it with only the documented env vars.', paths: ['dockerfile', 'docker-compose'] },
  { id: 'ops-cicd', group: 'DevOps & deployment', name: 'CI/CD deployment pipeline', why: 'Manual deploys are error-prone and unauditable.', verify: 'Confirm a pipeline that builds, tests and deploys with approval.', paths: ['.github/workflows', 'gitlab-ci', 'jenkinsfile'] },
  { id: 'ops-rollback', group: 'DevOps & deployment', name: 'Rollback strategy', why: 'Every deploy must have a tested way back.', verify: 'Deploy a known-bad version, roll back and confirmService health returns.', paths: ['rollback', 'deployment'] },
  { id: 'ops-version', group: 'DevOps & deployment', name: 'Versioning and changelog', why: 'Without versions, incident reports cannot identify what was running.', verify: 'Confirm a semantic version and a changelog entry for the current build.', paths: ['changelog', 'version'] },
  { id: 'ops-secrets-ci', group: 'DevOps & deployment', name: 'CI secrets management', why: 'Pipelines must read secrets from the platform store, never from committed files.', verify: 'Inspect workflow files for secret references and confirm no literal values.', paths: ['secrets.', 'vault', 'secret env'] },
  { id: 'ops-docs', group: 'DevOps & deployment', name: 'Setup and operations documentation', why: 'A professional handoff needs reproducible setup and run steps.', verify: 'Follow the README on a clean machine without asking the author.', capabilities: ['CAP-DOCUMENTATION'] },

  // --------------------------------------------- Architecture / maintainability
  { id: 'arch-boundaries', group: 'Architecture & maintainability', name: 'Clean module boundaries', why: 'Unclear ownership makes every change risky.', verify: 'Check that each layer has a single documented responsibility.', capabilities: ['CAP-ARCHITECTURE'] },
  { id: 'arch-acyclic', group: 'Architecture & maintainability', name: 'No circular dependencies', why: 'Cycles create initialization bugs and make modules impossible to reuse.', verify: 'Run a dependency-cycle check and confirm zero cycles.', findingWords: ['circular', 'cycle'] },
  { id: 'arch-contracts', group: 'Architecture & maintainability', name: 'Documented API contracts', why: 'Consumers need request/response shapes, not guesses from handlers.', verify: 'Open the OpenAPI/Swagger or shared contract file and compare with a real response.', paths: ['openapi', 'swagger', 'contracts.ts'] },
  { id: 'arch-readme', group: 'Architecture & maintainability', name: 'README with purpose and structure', why: 'The first file a new engineer opens must explain the system.', verify: 'Confirm purpose, stack, setup, commands and architecture are documented.', capabilities: ['CAP-DOCUMENTATION'] },
  { id: 'arch-style', group: 'Architecture & maintainability', name: 'Consistent code style', why: 'Mixed styles slow reviews and hide real defects.', verify: 'Confirm a formatter config and run it in check mode.', paths: ['eslint', 'prettier', 'biome'] },
  { id: 'arch-deadcode', group: 'Architecture & maintainability', name: 'Dead code and unused dependencies cleaned', why: 'Unused code increases attack surface and maintenance cost.', verify: 'Run a dead-code/unused-dependency check and review each candidate.', findingWords: ['unused', 'dead code', 'obsolete'] },

  // --------------------------------------------------------------- AI engineering
  { id: 'ai-retry', group: 'AI engineering', name: 'Provider timeout and retry policy', why: 'Free-tier rate limits and upstream outages are normal; a bounded retry keeps the pipeline usable.', verify: 'Simulate 429 then success and confirm one retry, then deterministic fallback.', capabilities: ['CAP-AI-ENGINEERING'] },
  { id: 'ai-structured', group: 'AI engineering', name: 'Structured output validation', why: 'Model output must be schema-checked before it is trusted or persisted.', verify: 'Return a wrong shape from a stub and confirm validation rejects it.', capabilities: ['CAP-AI-ENGINEERING'] },
  { id: 'ai-injection', group: 'AI engineering', name: 'Prompt-injection containment', why: 'Project files are untrusted input; embedded instructions must not alter the workflow.', verify: 'Place "ignore previous instructions" in a fixture file and confirm it is quoted but not obeyed.', paths: ['untrusted', 'aiDirectives', 'wrapUntrusted'] },
  { id: 'ai-redaction', group: 'AI engineering', name: 'Secret redaction before model transfer', why: 'Credentials must never leave the machine inside an AI prompt.', verify: 'Add a fake key to a fixture and confirm it is masked in the generated context.', paths: ['secretRedactor', 'redact'] },
  { id: 'ai-cost', group: 'AI engineering', name: 'Cost and token budget controls', why: 'Unbounded prompts on a free tier will fail at the worst moment.', verify: 'Confirm context char caps and a per-stage request budget.', paths: ['budget', 'maxContextChars', 'token'] },
];

export interface StandardEvaluation {
  id: string;
  group: StandardGroup;
  name: string;
  why: string;
  verify: string;
  status: StandardStatus;
  // True only when the run produced evidence that this check applies to this
  // project. "Not evidenced" and pure path hints are not treated as required.
  required: boolean;
  locations: string[];
  evidence: string[];
  target: { path: string; line?: number } | null;
  source: 'capability' | 'finding' | 'path' | 'none';
}

function statusFromCapability(status: string): StandardStatus {
  if (status === 'PRESENT_EVIDENCED') return 'evidenced';
  if (status === 'PRESENT_UNVERIFIED' || status === 'PARTIAL') return 'partial';
  if (status === 'MISSING' || status === 'DEFECTIVE') return 'gap';
  if (status === 'NOT_APPLICABLE') return 'not_applicable';
  return 'unverified';
}

function firstTarget(texts: string[]): { path: string; line?: number } | null {
  for (const text of texts) {
    const match = text.match(/([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)(?::(\d+))?/);
    if (match) return { path: match[1], line: match[2] ? Number(match[2]) : undefined };
  }
  return null;
}

export function evaluateProfessionalStandards(input: {
  capabilities: EngineeringCapabilityRecord[];
  findings: FindingRecord[];
  files: ImportedFileRecord[];
}): StandardEvaluation[] {
  const meaningfulFiles = input.files.filter((f) => !f.excluded);
  return PROFESSIONAL_STANDARDS.map((def): StandardEvaluation => {
    const capMatches = input.capabilities.filter((c) =>
      (def.capabilities ?? []).includes(c.capabilityId),
    );
    const confirmedCap = capMatches.find((c) => c.status === 'PRESENT_EVIDENCED')
      || capMatches.find((c) => c.status === 'MISSING' || c.status === 'DEFECTIVE')
      || capMatches.find((c) => c.status === 'PRESENT_UNVERIFIED' || c.status === 'PARTIAL')
      || capMatches[0];
    if (confirmedCap) {
      const evidence = (confirmedCap.supportingEvidence ?? []).slice(0, 3);
      const status = statusFromCapability(confirmedCap.status);
      return {
        id: def.id, group: def.group, name: def.name, why: def.why, verify: def.verify,
        status,
        required: confirmedCap.applicable && status !== 'not_applicable' && status !== 'evidenced',
        locations: (confirmedCap.existingFilesToExtend ?? []).slice(0, 5),
        evidence: evidence.length ? evidence : [`Capability record: ${confirmedCap.capabilityId} (${confirmedCap.status})`],
        target: firstTarget(evidence),
        source: 'capability',
      };
    }

    const words = def.findingWords ?? [];
    const finding = words.length ? input.findings.find((f) => {
      const text = `${f.title} ${f.category} ${f.currentImplementation}`.toLowerCase();
      return words.some((w) => text.includes(w.toLowerCase()));
    }) : undefined;
    if (finding) {
      const range = finding.sourceRanges?.[0];
      const evidence = [
        `${finding.title} (${finding.severity}, ${finding.confidence})`,
        range ? `${range.filePath}:${range.startLine}-${range.endLine}` : '',
      ].filter(Boolean);
      const status: StandardStatus = finding.confidence === 'Confirmed' ? 'gap' : 'signal';
      return {
        id: def.id, group: def.group, name: def.name, why: def.why, verify: def.verify,
        status,
        required: status === 'gap',
        locations: (() => {
          const all = finding.affectedFiles ?? [];
          const source = all.filter((f) => !/(^|\/)(tests?|fixtures?|__tests__|spec)(\/|$)/i.test(f) && !/\.(test|spec)\.[cm]?[jt]sx?$/i.test(f));
          return (source.length ? source : all).slice(0, 5);
        })(),
        evidence,
        target: range ? { path: range.filePath, line: range.startLine } : firstTarget(evidence),
        source: 'finding',
      };
    }

    const pathHits = (def.paths ?? []).flatMap((pattern) => {
      const needle = pattern.toLowerCase();
      return meaningfulFiles.filter((f) => f.relativePath.toLowerCase().includes(needle)).slice(0, 2)
        .map((f) => `Path signal: ${f.relativePath}`);
    }).slice(0, 3);
    if (pathHits.length) {
      return {
        id: def.id, group: def.group, name: def.name, why: def.why, verify: def.verify,
        status: 'signal', required: false, locations: [],
        evidence: pathHits, target: firstTarget(pathHits), source: 'path',
      };
    }

    return {
      id: def.id, group: def.group, name: def.name, why: def.why, verify: def.verify,
      status: 'unverified', required: false, locations: [],
      evidence: ['No supporting evidence recorded in this run — verify manually.'],
      target: null, source: 'none',
    };
  });
}

export function standardCounts(results: StandardEvaluation[]) {
  return {
    evidenced: results.filter((r) => r.status === 'evidenced').length,
    partial: results.filter((r) => r.status === 'partial').length,
    gap: results.filter((r) => r.status === 'gap').length,
    signal: results.filter((r) => r.status === 'signal').length,
    unverified: results.filter((r) => r.status === 'unverified').length,
    notApplicable: results.filter((r) => r.status === 'not_applicable').length,
  };
}

export function buildStandardsIntegrationPrompt(
  projectName: string,
  results: StandardEvaluation[],
  context: {
    purpose?: string;
    technologies?: string[];
    folderMap?: Array<{ top: string; count: number; meaning: string }>;
    meaningfulFiles?: number;
  } = {},
): string {
  // Only items this run proved applicable. Pure path hints and "Not evidenced"
  // checks are deliberately excluded — the agent works on required work only.
  const required = results.filter((r) => r.required && r.status !== 'evidenced');
  const byGroup = STANDARD_GROUPS
    .map((group) => ({ group, items: required.filter((r) => r.group === group) }))
    .filter((entry) => entry.items.length > 0);
  const body = byGroup.map(({ group, items }) => {
    const lines = items.map((r) => [
      `- [${r.id}] ${r.name} (${r.status})`,
      `  Why it matters: ${r.why}`,
      `  Files to inspect or extend: ${r.locations.length ? r.locations.join(', ') : 'Locate in the repository before editing.'}`,
      `  Acceptance check: ${r.verify}`,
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
    `# Implementation prompt — professional readiness gaps in ${projectName}`,
    '',
    'You are an AI coding agent working inside this repository. Implement ONLY the required items below. Do not add generic scaffolding, extra services or abstractions that this project does not need.',
    '',
    '## Project context',
    ...contextLines,
    '',
    '## Working rules',
    '1. Inspect the real source at the listed paths before editing. Never invent a file, route, function or dependency.',
    '2. Work one group at a time. After each change run type-check, lint, build and the relevant tests.',
    '3. Preserve existing public behaviour, API contracts and user data.',
    '4. For every item report: status (closed / Not verified), evidence (file:line), change made, verification command and result, regression risk.',
    '5. If a check cannot be run here, write "Not verified" and state the exact blocker. Never report "done" without a passing verification.',
    '',
    '## Required work',
    '',
    body || 'No required gaps were recorded in this run.',
    '',
    '## Definition of done',
    'Every required item is either closed with a recorded passing check, or explicitly marked Not verified with a concrete blocker.',
  ].join('\n');
}
