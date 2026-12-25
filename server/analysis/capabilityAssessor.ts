import crypto from 'node:crypto';
import type {
  CapabilityStatus,
  EngineeringCapabilityRecord,
} from '../../shared/contracts.ts';
import type { ParsedFileAnalysis } from './fileIntelligence.ts';
import type { ProjectDetectionSummary } from './frameworkDetector.ts';

interface CapabilityBlueprint {
  capabilityId: string;
  category: string;
  name: string;
  applicableWhen: (d: ProjectDetectionSummary, files: ParsedFileAnalysis[]) => {
    applicable: boolean;
    rationale: string;
  };
  evaluate: (
    d: ProjectDetectionSummary,
    files: ParsedFileAnalysis[],
    allContent: string,
  ) => {
    status: CapabilityStatus;
    evidence: string[];
    priority: 'P0' | 'P1' | 'P2' | 'P3' | 'N/A';
    complexity: 'Low' | 'Medium' | 'High';
    technicalImportance: string;
    businessImpact: string;
    recommendedImplementation: string;
    existingFilesToExtend: string[];
    necessaryNewFiles: string[];
    fileResponsibilities: Record<string, string>;
    integrationFlow: string;
    dependencies: string[];
    configurationRequirements: string;
    dataModelChanges: string;
    securityConsiderations: string;
    testStrategy: string;
    acceptanceCriteria: string[];
    risks: string;
  };
}

export function assessEngineeringCapabilities(
  runId: string,
  snapshotId: string,
  detection: ProjectDetectionSummary,
  files: ParsedFileAnalysis[],
): EngineeringCapabilityRecord[] {
  const catalogVersion='2026.12';
  const meaningful = files.filter((f) => !f.excluded);
  const combinedContent = meaningful
    .map((f) => `${f.relativePath}\n${(f.rawRedactedContent || '').slice(0, 10000)}`)
    .join('\n');

  const profile=[detection.applicationType,
    detection.hasPayments?'commerce':'',detection.hasAiIntegration?'AI':'',detection.isMonorepo?'monorepo':'',
    /electron|tauri/i.test(combinedContent)?'desktop candidate':'',
    /react-native|flutter/i.test(combinedContent)?'mobile candidate':'',
    /tenantId|tenant_id/.test(combinedContent)?'multi-tenant candidate':''].filter(Boolean).join(', ');
  const serverEntry =
    meaningful.find((f) => /^(server|app|index)\.(ts|js|py)$/i.test(f.relativePath) || /(^|\/)server\.(ts|js)$/i.test(f.relativePath))
      ?.relativePath || 'server/index.ts';
  const frontendRoot =
    meaningful.find((f) => /(^|\/)App\.(tsx|jsx)$/.test(f.relativePath))?.relativePath ||
    meaningful.find((f) => f.category === 'Frontend source')?.relativePath ||
    'src/App.tsx';

  const blueprints: CapabilityBlueprint[] = [
    {
      capabilityId: 'CAP-BE-VALIDATION',
      category: 'Backend Engineering',
      name: 'Request & Response Schema Validation',
      applicableWhen: (d) => ({
        applicable: d.hasBackend,
        rationale: d.hasBackend
          ? 'Project includes backend HTTP endpoints or server handlers requiring input validation.'
          : 'Not applicable: no backend API layer detected in this project.',
      }),
      evaluate: (_d, mFiles, content) => {
        const hasZodOrJoi = /\b(zod|joi|yup|ajv|pydantic|valibot)\b/i.test(content);
        const routeFiles = mFiles.filter((f) => f.routes.length > 0).map((f) => f.relativePath);
        const status: CapabilityStatus = hasZodOrJoi ? 'PRESENT_EVIDENCED' : routeFiles.length > 0 ? 'MISSING' : 'UNKNOWN';
        return {
          status,
          evidence: hasZodOrJoi
            ? ['Schema validation library (Zod/Joi/Pydantic/etc.) referenced in source/manifest.']
            : routeFiles.length > 0
              ? [`Detected ${routeFiles.length} route file(s) (${routeFiles.slice(0, 3).join(', ')}) with no schema validator detected.`]
              : ['Backend files present without static route/validator match.'],
          priority: status === 'MISSING' ? 'P0' : 'N/A',
          complexity: 'Low',
          technicalImportance: 'Prevents malformed payloads, type confusion, and injection vectors at API boundaries.',
          businessImpact: 'Reduces runtime crashes and invalid persisted state from unexpected client requests.',
          recommendedImplementation: 'Validate all request bodies, params, and query strings with Zod (or Pydantic for Python) in route middleware before invoking business logic.',
          existingFilesToExtend: routeFiles.length > 0 ? routeFiles.slice(0, 3) : [serverEntry],
          necessaryNewFiles: ['server/validation/schemas.ts'],
          fileResponsibilities: {
            'server/validation/schemas.ts': 'Centralized request/response runtime validation schemas.',
          },
          integrationFlow: 'HTTP Request -> Validation Middleware (400 on failure) -> Route Handler -> Service.',
          dependencies: ['zod'],
          configurationRequirements: 'None beyond schema package.',
          dataModelChanges: 'None.',
          securityConsiderations: 'Strip unknown fields and enforce strict string length / numeric bounds.',
          testStrategy: 'Unit test valid/malformed payloads against every endpoint schema.',
          acceptanceCriteria: ['Invalid payloads return HTTP 400 with structured field errors.'],
          risks: 'Strict validation may reject undocumented legacy client fields if not audited first.',
        };
      },
    },
    {
      capabilityId: 'CAP-BE-ERROR-HANDLER',
      category: 'Backend Engineering',
      name: 'Centralized Error Handling & Structured Errors',
      applicableWhen: (d) => ({
        applicable: d.hasBackend,
        rationale: d.hasBackend
          ? 'Backend APIs require centralized exception handling to avoid leaking stack traces or hanging requests.'
          : 'Not applicable: static/frontend-only application.',
      }),
      evaluate: (_d, mFiles, content) => {
        const hasErrorMiddleware = /\(err\s*[:,\w\s]*,\s*req\s*[,:\w\s]*,\s*res\s*[,:\w\s]*,\s*next|setErrorHandler|exception_handler/i.test(content);
        return {
          status: hasErrorMiddleware ? 'PRESENT_EVIDENCED' : 'PARTIAL',
          evidence: hasErrorMiddleware
            ? ['Global error middleware/handler detected in backend source.']
            : [`Backend files (${mFiles.filter((f) => f.category === 'Backend source').length}) lack a clearly identified centralized error handler.`],
          priority: hasErrorMiddleware ? 'N/A' : 'P1',
          complexity: 'Low',
          technicalImportance: 'Guarantees consistent HTTP status codes and avoids unhandled promise rejections crashing the process.',
          businessImpact: 'Improves reliability and hides internal stack details from users.',
          recommendedImplementation: 'Add a centralized error-handling middleware that maps domain errors to structured JSON error envelopes without leaking stack traces in production.',
          existingFilesToExtend: [serverEntry],
          necessaryNewFiles: ['server/middleware/errorHandler.ts'],
          fileResponsibilities: {
            'server/middleware/errorHandler.ts': 'Maps known errors and unexpected exceptions to structured HTTP responses.',
          },
          integrationFlow: 'Route/Service throws typed AppError -> Error Middleware logs requestId + returns JSON error.',
          dependencies: [],
          configurationRequirements: 'NODE_ENV determines stack detail suppression.',
          dataModelChanges: 'None.',
          securityConsiderations: 'Never return raw SQL errors, file paths, or secrets in HTTP error bodies.',
          testStrategy: 'Simulate thrown domain errors and unexpected exceptions in API integration tests.',
          acceptanceCriteria: ['All unhandled route errors return consistent JSON error structure with HTTP 5xx/4xx.'],
          risks: 'Low.',
        };
      },
    },
    {
      capabilityId: 'CAP-SEC-RATE-LIMIT',
      category: 'API & Security Protection',
      name: 'Rate Limiting, Request Size Limits & Secure Headers',
      applicableWhen: (d) => ({
        applicable: d.hasBackend,
        rationale: d.hasBackend
          ? 'Exposed backend routes require request size bounds, rate limiting, and secure HTTP headers.'
          : 'Not applicable: no backend HTTP server detected.',
      }),
      evaluate: (_d, _mFiles, content) => {
        const hasRateLimit = /\b(express-rate-limit|@fastify\/rate-limit|slowapi|ratelimit|RateLimiter)\b/i.test(content);
        const hasHelmet = /\b(helmet|@fastify\/helmet|X-Content-Type-Options)\b/i.test(content);
        const status: CapabilityStatus =
          hasRateLimit && hasHelmet ? 'PRESENT_EVIDENCED' : hasRateLimit || hasHelmet ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: [
            hasRateLimit ? 'Rate limiting middleware detected.' : 'No rate-limiting middleware detected.',
            hasHelmet ? 'Security header middleware detected.' : 'No helmet/security header hardening detected.',
          ],
          priority: status === 'MISSING' ? 'P1' : status === 'PARTIAL' ? 'P2' : 'N/A',
          complexity: 'Low',
          technicalImportance: 'Mitigates brute-force attacks, payload memory exhaustion, and clickjacking/MIME-sniffing.',
          businessImpact: 'Protects API availability and prevents abuse of downstream AI/database resources.',
          recommendedImplementation: 'Configure Express/Fastify security headers (helmet), explicit JSON body size limits, and per-route rate limiting on sensitive endpoints.',
          existingFilesToExtend: [serverEntry],
          necessaryNewFiles: [],
          fileResponsibilities: {
            [serverEntry]: 'Register security header middleware, body size limits, and rate limiter.',
          },
          integrationFlow: 'Incoming HTTP request -> Security Headers -> Rate Limiter -> Body Size Parser -> Routes.',
          dependencies: ['helmet', 'express-rate-limit'],
          configurationRequirements: 'Configurable window/max thresholds via environment.',
          dataModelChanges: 'None.',
          securityConsiderations: 'Ensure trust proxy setting matches actual reverse proxy topology.',
          testStrategy: 'Send burst requests exceeding limit and verify HTTP 429 response.',
          acceptanceCriteria: ['HTTP 429 returned after threshold; oversized bodies return 413; security headers present.'],
          risks: 'Overly strict limits can throttle legitimate bursts if not tuned.',
        };
      },
    },
    {
      capabilityId: 'CAP-AUTH-ACCESS',
      category: 'Authentication & Authorization',
      name: 'Session Lifecycle & Resource Access Control',
      applicableWhen: (d) => ({
        applicable: d.hasAuth || d.hasPayments,
        rationale:
          d.hasAuth || d.hasPayments
            ? 'Authentication or payment modules were detected, requiring verified session lifecycle and access checks.'
            : 'Not applicable: application does not appear to manage user accounts or protected multi-tenant data.',
      }),
      evaluate: (_d, mFiles, content) => {
        const hasJwtOrSession = /\b(jsonwebtoken|express-session|passport|next-auth|firebase\/auth|bcrypt|argon2)\b/i.test(content);
        const hasRoleCheck = /\b(requireAuth|isAuthenticated|authorize|checkRole|verifyToken)\b/i.test(content);
        const status: CapabilityStatus =
          hasJwtOrSession && hasRoleCheck ? 'PRESENT_EVIDENCED' : hasJwtOrSession ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: mFiles
            .filter((f) => /auth|login|session/i.test(f.relativePath))
            .slice(0, 4)
            .map((f) => `Auth-related file: ${f.relativePath}`),
          priority: status === 'MISSING' ? 'P0' : status === 'PARTIAL' ? 'P1' : 'N/A',
          complexity: 'Medium',
          technicalImportance: 'Ensures every protected endpoint verifies identity and resource ownership.',
          businessImpact: 'Prevents unauthorized access to user data or privileged operations.',
          recommendedImplementation: 'Enforce centralized authentication and ownership verification middleware on all non-public routes.',
          existingFilesToExtend: [serverEntry],
          necessaryNewFiles: ['server/middleware/authGuard.ts'],
          fileResponsibilities: {
            'server/middleware/authGuard.ts': 'Validates session/token and attaches verified principal to request context.',
          },
          integrationFlow: 'Request -> Auth Guard -> Ownership/Role Check -> Handler.',
          dependencies: [],
          configurationRequirements: 'Session secret / token verification settings in environment.',
          dataModelChanges: 'Ensure user ownership foreign key on protected domain tables.',
          securityConsiderations: 'Use constant-time password hashes (bcrypt/argon2) and httpOnly/SameSite cookies.',
          testStrategy: 'Integration tests verifying 401 for unauthenticated and 403 for cross-user access.',
          acceptanceCriteria: ['Protected endpoints reject unauthenticated or unauthorized callers.'],
          risks: 'Retrofitting auth requires careful migration for existing records.',
        };
      },
    },
    {
      capabilityId: 'CAP-DB-MIGRATIONS',
      category: 'Database & Storage',
      name: 'Schema Migrations, Transactions & Indexes',
      applicableWhen: (d, files) => {
        // Access calls in code count even when the driver is not in a manifest.
        const codeAccess = files.some((f) => f.databaseOps.length > 0);
        return {
          applicable: d.hasDatabase || codeAccess,
          rationale: d.hasDatabase
            ? 'Database modules or schema definitions detected.'
            : codeAccess
              ? 'Database access calls detected in source code.'
              : 'Not applicable: no database layer detected in this project.',
        };
      },
      evaluate: (_d, mFiles, content) => {
        const hasMigrations = mFiles.some((f) => f.category === 'Migration') || /\b(migrate|migrations|prisma migrate|drizzle-kit)\b/i.test(content);
        const hasTransactions = /\b(BEGIN|COMMIT|ROLLBACK|transaction)\b/i.test(content);
        const status: CapabilityStatus =
          hasMigrations && hasTransactions ? 'PRESENT_EVIDENCED' : hasMigrations || hasTransactions ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: [
            hasMigrations ? 'Migration files or migration tooling detected.' : 'No explicit database migration workflow detected.',
            hasTransactions ? 'Transactional blocks detected in database access.' : 'No explicit transaction boundaries detected.',
          ],
          priority: status === 'MISSING' ? 'P1' : status === 'PARTIAL' ? 'P2' : 'N/A',
          complexity: 'Medium',
          technicalImportance: 'Protects schema evolution and multi-step write atomicity.',
          businessImpact: 'Prevents data corruption and deployment downtime during schema changes.',
          recommendedImplementation: 'Introduce versioned idempotent migrations and wrap multi-table mutations inside explicit transactions.',
          existingFilesToExtend: mFiles.filter((f) => f.category === 'Database').slice(0, 2).map((f) => f.relativePath),
          necessaryNewFiles: ['migrations/001_initial.sql'],
          fileResponsibilities: {
            'migrations/001_initial.sql': 'Versioned schema migration baseline.',
          },
          integrationFlow: 'App Startup -> Migration Runner (tracked in schema_migrations) -> Ready.',
          dependencies: [],
          configurationRequirements: 'Database connection path/URI via environment.',
          dataModelChanges: 'Add schema_migrations tracking table and indexes on foreign keys.',
          securityConsiderations: 'Ensure parameterized queries across all data access layers.',
          testStrategy: 'Run migrations against a fresh temporary DB and test rollback on failure.',
          acceptanceCriteria: ['Migrations apply idempotently without resetting user data.'],
          risks: 'Destructive migrations must never run automatically without backup.',
        };
      },
    },
    {
      capabilityId: 'CAP-REL-HEALTH',
      category: 'Reliability & Operations',
      name: 'Health Checks, Timeouts & Graceful Shutdown',
      applicableWhen: (d) => ({
        applicable: d.hasBackend,
        rationale: d.hasBackend
          ? 'Long-running server processes require health endpoints, outbound timeouts, and clean shutdown.'
          : 'Not applicable: static/client-only project.',
      }),
      evaluate: (_d, mFiles, content) => {
        const hasHealth = mFiles.some((f) => f.routes.some((r) => /health|ready|ping/i.test(r.path)));
        const hasShutdown = /\b(SIGTERM|SIGINT|server\.close|graceful)\b/i.test(content);
        const status: CapabilityStatus =
          hasHealth && hasShutdown ? 'PRESENT_EVIDENCED' : hasHealth || hasShutdown ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: [
            hasHealth ? 'Health check endpoint detected.' : 'No /health or /ready endpoint detected.',
            hasShutdown ? 'Signal/shutdown handler detected.' : 'No SIGTERM/SIGINT graceful shutdown handler detected.',
          ],
          priority: status === 'MISSING' ? 'P1' : status === 'PARTIAL' ? 'P2' : 'N/A',
          complexity: 'Low',
          technicalImportance: 'Prevents dropped in-flight requests during restarts and enables readiness probes.',
          businessImpact: 'Improves uptime and faster incident triage.',
          recommendedImplementation: 'Expose /api/health verifying DB/dependency readiness and handle SIGTERM/SIGINT to close HTTP server and DB handles cleanly.',
          existingFilesToExtend: [serverEntry],
          necessaryNewFiles: [],
          fileResponsibilities: {
            [serverEntry]: 'Add /api/health endpoint and process signal shutdown hooks.',
          },
          integrationFlow: 'SIGTERM -> Stop accepting new connections -> Drain requests -> Close DB -> Exit 0.',
          dependencies: [],
          configurationRequirements: 'None.',
          dataModelChanges: 'None.',
          securityConsiderations: 'Do not expose internal secrets or environment dumps on health endpoint.',
          testStrategy: 'Verify GET /api/health returns 200 and clean exit on SIGTERM.',
          acceptanceCriteria: ['/api/health reports real subsystem status; shutdown closes resources cleanly.'],
          risks: 'Low.',
        };
      },
    },
    {
      capabilityId: 'CAP-FE-RESILIENCE',
      category: 'Frontend Engineering',
      name: 'Error Boundaries, Loading/Empty States & Accessibility',
      applicableWhen: (d) => ({
        applicable: d.hasFrontend,
        rationale: d.hasFrontend
          ? 'Frontend UI detected; resilient error boundaries, async states, and keyboard/screen-reader accessibility apply.'
          : 'Not applicable: no frontend UI layer detected.',
      }),
      evaluate: (_d, _mFiles, content) => {
        const hasErrorBoundary = /\b(ErrorBoundary|componentDidCatch|getDerivedStateFromError)\b/i.test(content);
        const hasAria = /\b(aria-label|aria-labelledby|role=|focus-visible)\b/i.test(content);
        const status: CapabilityStatus =
          hasErrorBoundary && hasAria ? 'PRESENT_EVIDENCED' : hasErrorBoundary || hasAria ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: [
            hasErrorBoundary ? 'React ErrorBoundary detected.' : 'No React ErrorBoundary component detected.',
            hasAria ? 'ARIA / accessibility attributes detected.' : 'Limited ARIA / focus-visible attributes detected.',
          ],
          priority: status === 'MISSING' ? 'P1' : status === 'PARTIAL' ? 'P2' : 'N/A',
          complexity: 'Low',
          technicalImportance: 'Prevents blank white-screen crashes on component exceptions and ensures keyboard usability.',
          businessImpact: 'Improves user retention and accessibility compliance.',
          recommendedImplementation: 'Wrap primary workspace views in a React ErrorBoundary with recovery action and ensure interactive controls include aria-labels and keyboard focus rings.',
          existingFilesToExtend: [frontendRoot],
          necessaryNewFiles: ['src/components/ErrorBoundary.tsx'],
          fileResponsibilities: {
            'src/components/ErrorBoundary.tsx': 'Catches render-time exceptions and displays actionable fallback UI.',
          },
          integrationFlow: 'Root App -> ErrorBoundary -> Active Screen.',
          dependencies: [],
          configurationRequirements: 'None.',
          dataModelChanges: 'None.',
          securityConsiderations: 'Avoid displaying raw stack traces to end users.',
          testStrategy: 'Throw synthetic render error in component test and verify fallback UI renders.',
          acceptanceCriteria: ['Uncaught UI errors display graceful fallback rather than blank screen; interactive elements keyboard-accessible.'],
          risks: 'Low.',
        };
      },
    },
    {
      capabilityId: 'CAP-OPS-ENV',
      category: 'Infrastructure & Operations',
      name: 'Environment Configuration Template & Structured Logging',
      applicableWhen: () => ({
        applicable: true,
        rationale: 'Applies to all software projects requiring reproducible setup and operational visibility.',
      }),
      evaluate: (_d, mFiles, content) => {
        const hasEnvExample = mFiles.some((f) => /\.env\.(example|sample|template)$/i.test(f.relativePath));
        const hasStructuredLog = /\b(pino|winston|JSON\.stringify|structlog|logEvent)\b/i.test(content);
        const status: CapabilityStatus =
          hasEnvExample && hasStructuredLog ? 'PRESENT_EVIDENCED' : hasEnvExample || hasStructuredLog ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: [
            hasEnvExample ? '.env.example template present.' : 'No .env.example configuration template found.',
            hasStructuredLog ? 'Structured logging utility detected.' : 'Only unstructured console logging or no logging utility detected.',
          ],
          priority: status === 'MISSING' ? 'P2' : status === 'PARTIAL' ? 'P2' : 'N/A',
          complexity: 'Low',
          technicalImportance: 'Makes onboarding reproducible and allows log correlation without leaking secrets.',
          businessImpact: 'Reduces developer setup friction and speeds up production troubleshooting.',
          recommendedImplementation: 'Provide a documented .env.example (without secret values) and centralize structured logging with redaction.',
          existingFilesToExtend: [serverEntry],
          necessaryNewFiles: ['.env.example'],
          fileResponsibilities: {
            '.env.example': 'Documents required environment variables with placeholder values.',
          },
          integrationFlow: 'Startup validates required env vars -> logs configuration readiness.',
          dependencies: [],
          configurationRequirements: 'Environment variable documentation.',
          dataModelChanges: 'None.',
          securityConsiderations: 'Never commit actual secrets in .env.example.',
          testStrategy: 'Verify fresh checkout builds and documents all required env keys.',
          acceptanceCriteria: ['.env.example lists all runtime variables; logs redact sensitive tokens.'],
          risks: 'Low.',
        };
      },
    },
    {
      capabilityId: 'CAP-TEST-SUITE',
      category: 'Testing & Quality Verification',
      name: 'Automated Unit & Integration Test Coverage',
      applicableWhen: () => ({
        applicable: true,
        rationale: 'Applies to every software project to verify core functionality and prevent regressions.',
      }),
      evaluate: (d, mFiles) => {
        const testFiles = mFiles.filter((f) => f.category === 'Test');
        const status: CapabilityStatus =
          testFiles.length >= 2 ? 'PRESENT_EVIDENCED' : testFiles.length === 1 || d.hasTests ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence:
            testFiles.length > 0
              ? testFiles.slice(0, 5).map((t) => `Test file: ${t.relativePath}`)
              : ['No automated test files detected in the repository.'],
          priority: status === 'MISSING' ? 'P0' : status === 'PARTIAL' ? 'P1' : 'N/A',
          complexity: 'Medium',
          technicalImportance: 'Establishes regression safety net before refactoring or adding features.',
          businessImpact: 'Prevents customer-facing bugs from reaching production.',
          recommendedImplementation: `Add ${d.primaryLanguage === 'Python' ? 'pytest' : 'Vitest'} unit and API integration tests covering core business logic and critical user flows.`,
          existingFilesToExtend: ['package.json'],
          necessaryNewFiles: ['tests/core.test.ts'],
          fileResponsibilities: {
            'tests/core.test.ts': 'Automated unit and integration verification suite.',
          },
          integrationFlow: 'npm test -> Executes isolated unit & integration tests.',
          dependencies: [d.primaryLanguage === 'Python' ? 'pytest' : 'vitest'],
          configurationRequirements: 'Test script in package.json or pyproject.toml.',
          dataModelChanges: 'Use isolated temporary DB/fixtures during test runs.',
          securityConsiderations: 'Include tests for auth, validation, and secret redaction.',
          testStrategy: 'Cover happy paths, edge cases, and failure modes deterministically.',
          acceptanceCriteria: ['Automated test suite passes cleanly on fresh checkout.'],
          risks: 'Flaky tests if external network calls are not isolated.',
        };
      },
    },
    {
      capabilityId: 'CAP-AI-ENGINEERING',
      category: 'AI Engineering',
      name: 'AI Provider Reliability, Structured Outputs & Prompt Hygiene',
      applicableWhen: (d) => ({
        applicable: d.hasAiIntegration,
        rationale: d.hasAiIntegration
          ? 'AI SDK or LLM integration detected in project dependencies/source.'
          : 'Not applicable: no AI/LLM integration detected in this project.',
      }),
      evaluate: (_d, mFiles, content) => {
        const hasSchema = /\b(responseSchema|responseMimeType|Zod|structured)\b/i.test(content);
        const hasTimeoutRetry = /\b(AbortController|timeout|retry|backoff)\b/i.test(content);
        const status: CapabilityStatus =
          hasSchema && hasTimeoutRetry ? 'PRESENT_EVIDENCED' : hasSchema || hasTimeoutRetry ? 'PARTIAL' : 'MISSING';
        return {
          status,
          evidence: mFiles
            .filter((f) => /ai|gemini|openai|llm|prompt/i.test(f.relativePath))
            .slice(0, 4)
            .map((f) => `AI integration file: ${f.relativePath}`),
          priority: status === 'MISSING' ? 'P0' : status === 'PARTIAL' ? 'P1' : 'N/A',
          complexity: 'Medium',
          technicalImportance: 'Prevents unbounded AI latency, malformed JSON outputs, and prompt-injection execution.',
          businessImpact: 'Controls API cost and prevents unreliable AI responses from breaking UI state.',
          recommendedImplementation: 'Wrap AI provider calls with server-side timeouts, bounded retries, response schema validation, and untrusted-input delimiting.',
          existingFilesToExtend: mFiles.filter((f) => /ai|gemini|openai|llm/i.test(f.relativePath)).slice(0, 2).map((f) => f.relativePath),
          necessaryNewFiles: [],
          fileResponsibilities: {},
          integrationFlow: 'User/App Input -> Sanitize/Delimit -> Server AI Client (Timeout + Schema) -> Validated Result.',
          dependencies: [],
          configurationRequirements: 'Provider API key stored strictly in server-side env secrets.',
          dataModelChanges: 'Track model latency and token usage metadata.',
          securityConsiderations: 'Never call LLM SDKs from browser code with secret API keys.',
          testStrategy: 'Test schema validation rejection and timeout/rate-limit error propagation.',
          acceptanceCriteria: ['Malformed AI outputs are rejected/retried; timeouts propagate gracefully.'],
          risks: 'Upstream provider quota limits require clear degraded UI states.',
        };
      },
    },
  ];

  const checks=[
    {id:'SESSION',name:'Session invalidation',applies:detection.hasAuth,target:/login|session|cookie/i,signal:/revoke|destroySession|logout/i,action:'Invalidate sessions on logout and credential changes',test:'Verify a logged-out session cannot access a protected route'},
    {id:'TRANSACTION',name:'Atomic writes',applies:detection.hasDatabase,target:/insert|update|save/i,signal:/transaction|rollback|atomic/i,action:'Group dependent mutations in one transaction',test:'Fail the second write and check rollback of the first'},
    {id:'CONCURRENCY',name:'Concurrent update control',applies:detection.hasDatabase,target:/update|save/i,signal:/version_id|for update|compareAndSet/i,action:'Check concurrent writes against the record version',test:'Run two conflicting edits and verify the stale write is rejected'},
    {id:'IDEMPOTENCY',name:'Replay-safe requests',applies:detection.hasPayments,target:/payment|checkout|webhook/i,signal:/idempotency|dedup/i,action:'Deduplicate event identifiers in the existing transaction',test:'Replay one event twice and verify one persisted effect'},
    {id:'ACCESSIBILITY',name:'Keyboard operation',applies:detection.hasFrontend,target:/button|input|tabindex/i,signal:/aria-|onKeyDown|:focus-visible/i,action:'Expose labels and visible focus across interactive elements',test:'Navigate by keyboard and check each accessible name'},
    {id:'DOCUMENTATION',name:'Setup documentation',applies:true,target:/scripts|main|entry/i,signal:/npm ci|pip install|getting started/i,action:'Document configuration and startup in existing project documentation',test:'Verify prerequisites and commands against manifests'},
    {id:'RECOVERY',name:'Bounded job recovery',applies:detection.hasBackend,target:/worker|queue|job/i,signal:/retry|checkpoint|backoff/i,action:'Preserve completed work and bound retries',test:'Interrupt an isolated job and verify one consistent outcome'},
    {id:'ABUSE',name:'Request size bounds',applies:detection.hasBackend,target:/router|request|upload/i,signal:/fileSize|max_length|bodyLimit|limit:/i,action:'Set resource limits at request intake',test:'Check an oversized synthetic payload is rejected before persistence'},
    {id:'CACHING',name:'Cache isolation',applies:/redis|cache-control|memcached/i.test(combinedContent),target:/cache|redis/i,signal:/no-store|invalidate|expire/i,action:'Review keys, expiry and private response policy',test:'Verify separate accounts never share private responses'},
    {id:'DEPLOYMENT',name:'Deployment readiness',applies:detection.hasBackend,target:/listen|server|port/i,signal:/readiness|healthcheck|readyz/i,action:'Check dependencies before reporting readiness',test:'Verify unavailable dependencies prevent readiness'},
    {id:'ARCHITECTURE',name:'Module boundaries',applies:detection.isMonorepo,target:/workspace|packages/i,signal:/exports|references/i,action:'Declare package entry points and allowed dependencies',test:'Resolve each package through its public interface'},
    {id:'LEGAL',name:'Privacy documentation',applies:detection.hasAuth || detection.hasTracking || detection.hasPayments,target:/email|phone|consent/i,signal:/privacy policy|privacy notice/i,action:'Review notice coverage with qualified counsel',test:'Trace each field from collection to retention or deletion'},

    {id:'PERFORMANCE',name:'Bounded collection reads',applies:detection.hasBackend && detection.hasDatabase,
     target:/findMany\(|\.find\(|SELECT\s+.+\s+FROM/i,signal:/\b(limit|take|cursor|paginate)\b/i,
     action:'Bound collection reads and return a stable continuation cursor',test:'Request a result set larger than the configured page size. Check stable ordering, page size and no repeated records.'},
    {id:'PRIVACY',name:'Personal data retention',applies:detection.hasAuth || detection.hasPayments || detection.hasTracking,
     target:/\b(email|phone|user_id|profile)\b/i,signal:/retention|purge|eraseAccount|deleteAccount/i,
     action:'Map personal fields to approved retention periods and review deletion across dependent stores',test:'Use an expired fixture and a current fixture. Verify only eligible records are removed and logs contain no personal payloads.'},
    {id:'OBSERVABILITY',name:'Request correlation',applies:detection.hasBackend,
     target:/\b(router|app)\.(get|post|use)\(/,signal:/requestId|traceId|x-request-id/i,
     action:'Propagate a bounded request identifier from ingress through error handling',test:'Send independent requests including one failing request. Verify unique correlation IDs and traceable responses without logging request bodies.'}
  ];
  for(const c of checks)blueprints.push({
    capabilityId:'CAP-'+c.id,category:c.id,name:c.name,
    applicableWhen:()=>({applicable:c.applies,rationale:c.applies?'Review '+c.name+' against detected project features.':'No applicable processing layer identified.'}),
    evaluate:(_,files)=>{
      const targets=files.filter(f=>c.target.test(f.rawRedactedContent||'')).map(f=>f.relativePath);
      const signals=files.filter(f=>c.signal.test(f.rawRedactedContent||'')).map(f=>f.relativePath);
      return {status:signals.length?'PRESENT_UNVERIFIED':'UNKNOWN',priority:'N/A',complexity:'Medium',
        evidence:signals.length?signals.map(p=>'Candidate signal in '+p):['No decisive evidence. Inspect middleware and deployment configuration.'],
        technicalImportance:c.action,businessImpact:'Review operational impact with the service owner.',recommendedImplementation:c.action,
        existingFilesToExtend:targets,necessaryNewFiles:[],fileResponsibilities:Object.fromEntries(targets.map(p=>[p,c.action])),
        integrationFlow:targets.join(', ')||'Identify the responsible boundary first.',dependencies:[],configurationRequirements:'Verify existing configuration before changing defaults.',
        dataModelChanges:'Review storage constraints first.',securityConsiderations:'Enforce project access and avoid recording sensitive values.',
        testStrategy:c.test,acceptanceCriteria:[c.test],risks:'Source patterns cannot establish runtime behavior.'};
    }
  });

  return blueprints.map((bp) => {
    const appCheck = bp.applicableWhen(detection, meaningful);
    if (!appCheck.applicable) {
      return {
        id: `cap_${crypto.createHash('sha1').update(`${runId}:${bp.capabilityId}`).digest('hex').slice(0, 10)}`,
        runId,
        snapshotId,
        capabilityId: bp.capabilityId,
        category: bp.category,
        name: bp.name,
        status: 'NOT_APPLICABLE',
        applicable: false,
        applicabilityExplanation: appCheck.rationale+' Catalog '+catalogVersion+'. Profile '+profile+'.',
        supportingEvidence: [appCheck.rationale],
        technicalImportance: 'Not applicable for this project profile.',
        businessImpact: 'None.',
        recommendedImplementation: 'No action required unless project scope expands.',
        existingFilesToExtend: [],
        necessaryNewFiles: [],
        recommendedRelativePaths: [],
        fileResponsibilities: {},
        integrationFlow: 'N/A',
        dependencies: [],
        configurationRequirements: 'None.',
        dataModelChanges: 'None.',
        securityConsiderations: 'None.',
        testStrategy: 'N/A',
        acceptanceCriteria: [],
        priority: 'N/A',
        complexity: 'Low',
        risks: 'Avoid introducing unnecessary complexity for out-of-scope layers.',
      };
    }

    const res = bp.evaluate(detection, meaningful, combinedContent);
    const existing=res.existingFilesToExtend.filter(p=>meaningful.some(f=>f.relativePath===p));
    const incomplete=meaningful.some(f=>!f.rawRedactedContent || f.rawRedactedContent.length>10000);
    const uncertain=res.status==='MISSING' && bp.capabilityId!=='CAP-TEST-SUITE' && (incomplete || !existing.length || !meaningful.some(f=>/\.[cm]?[jt]sx?$/.test(f.relativePath)));
    return {
      id: `cap_${crypto.createHash('sha1').update(`${runId}:${bp.capabilityId}`).digest('hex').slice(0, 10)}`,
      runId,
      snapshotId,
      capabilityId: bp.capabilityId,
      category: bp.category,
      name: bp.name,
      status: uncertain ? "UNKNOWN" : res.status,
      applicable: true,
      applicabilityExplanation: appCheck.rationale+' Catalog '+catalogVersion+'. Profile '+profile+'.',
      supportingEvidence: uncertain ? ["Insufficient source coverage to establish absence."] : [...res.evidence,...existing.map(p=>"Review target: "+p)],
      technicalImportance: res.technicalImportance,
      businessImpact: res.businessImpact,
      recommendedImplementation: uncertain?'Verify the control in source and deployment configuration before proposing changes.':res.recommendedImplementation,
      existingFilesToExtend: existing,
      necessaryNewFiles: existing.length?[]:res.necessaryNewFiles,
      recommendedRelativePaths: existing.length?existing:res.necessaryNewFiles,
      fileResponsibilities: existing.length?Object.fromEntries(existing.map(p=>[p,res.fileResponsibilities[p]||res.recommendedImplementation])):res.fileResponsibilities,
      integrationFlow: res.integrationFlow,
      dependencies: res.dependencies,
      configurationRequirements: res.configurationRequirements,
      dataModelChanges: res.dataModelChanges,
      securityConsiderations: res.securityConsiderations,
      testStrategy: res.testStrategy,
      acceptanceCriteria: res.acceptanceCriteria,
      priority: uncertain ? "N/A" : res.priority,
      complexity: res.complexity,
      risks: res.risks,
    };
  });
}
