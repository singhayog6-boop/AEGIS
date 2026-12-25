# AEGIS Master Improvement Plan

This document is the working plan for turning AEGIS from a solid local analyzer
into a product with a real reasoning engine, management panels, integrations
and a release process. Each item states what exists today (verified against the
code), what is missing, and a prompt that can be given to a coding agent to
implement it. Items marked **[now]** were implemented in this pass.

Where the current engine is heuristic, this document says so. AEGIS does not
claim more reasoning than the code performs.

---

## 0. Verified starting point

- Analysis is deterministic: line/AST rules in `fileIntelligence.ts`, an import
  graph in `architectureMapper.ts`, capability assessment over departments,
  and three DOCX reports. AI stages (understanding, evidence review,
  cross-verification, route review, board, rescue) exist but need a provider
  key and project consent; without them a run is `PARTIAL` and says so.
- The server binds loopback only, enforces Host/Origin, rate-limits, and has
  opt-in auth with operator/viewer/admin roles.
- 18 frontend screens/components, 29 database tables, 56 Vitest tests, and
  offline Python integration suites.
- What is **not** built: cross-file data-flow reasoning, taint analysis,
  confidence calibration, finding baselines, SARIF/JSON export, git or CI
  integrations, an admin console beyond the Settings screen, browser E2E
  tests, load tests, an installer, and a client source-handover package.

Existing docs cover the verification record (`FINAL_AUDIT_CHECKLIST.md`),
security/roles (README), and release handover (`HANDOVER.md`). They do not
cover the product direction below.

---

## 1. Fix the foundation first

### 1.1 Provider connection resilience **[now]**
Now: OpenRouter requests go through a single-flight queue with free-model
rotation, `Retry-After` waits, and honest 503 errors when the free pool is
exhausted. Model failure history is kept in `server/ai/modelHealth.ts`,
persisted in settings, restored on startup (fatal blocks never survive a
restart), and exposed as `modelHealth` in `GET /api/provider/openrouter/status`.
Covered by `tests/modelHealth.test.ts`.
Remaining gap: no configurable per-request timeout separate from the SDK
default, and no metrics for queue wait time.
Prompt:
> Add queue metrics to the OpenRouter status: pending requests, average wait
> before a slot is granted, and last busy rejection, kept in memory. Expose
> them in the status payload and add a test with a faked pending set. Keep the
> honest "Provider busy" error unchanged.

### 1.2 Process-level crash safety **[now]**
Now: only SIGTERM/SIGINT are handled. An unhandled rejection or uncaught
exception could leave the process in an unknown state without a log entry.
Change: handlers log a redacted entry and shut down cleanly.

### 1.3 SQLite durability **[now]**
Now: WAL, foreign keys, `synchronous=NORMAL`, `PRAGMA busy_timeout = 5000`,
and `npm run db:backup`, which runs `PRAGMA integrity_check` and writes a
consistent `VACUUM INTO` copy under `aegis-data/backups/` (never overwriting
an existing backup). Restore steps are in README and covered by
`tests/backup.test.ts`.

### 1.4 Session hygiene **[now]**
Now: sessions expire in `userForToken`, but expired rows stay forever and
disabling auth deleted sessions only since F87.
Change: purge expired sessions at startup and after each successful sign-in,
with a test.

### 1.5 Module decomposition (in progress)
Now: `docxEngine.ts` 1697, `jobOrchestrator.ts` 1601, `openRouterService.ts`
1387, `routes.ts` 1283 (was 1773), `fileIntelligence.ts` 861, `geminiService.ts`
769. Extracted so far: `server/api/providerRoutes.ts` (105),
`server/api/conversationRoutes.ts` (372, moved verbatim) and
`server/security/verifiedSource.ts`. Each move is proven by lint,
107 unit tests and all nine Python suites.
Prompt (one module per task):
> Extract <module> into focused units with no behaviour change: <unit list>.
> Move code verbatim, re-export the existing public API, and prove equality by
> running the full suite before and after. Do not rename events or change
> messages. Update imports only. Run lint/test/build.
Next candidates: report/export handlers from `routes.ts`, local-model
streaming from `geminiService.ts`, and the board/rescue section of
`openRouterService.ts`.

### 1.6 Frontend API client **[now]**
Now: `src/lib/api.ts` has one request path with a 30 s AbortController timeout
(callers that bring their own signal keep their deadline), uniform `{error}`
parsing, a 401 path that clears the token and returns to the login screen via
an `aegis:unauthorized` event, and a 429 path that appends `Retry-After`.
Covered by `tests/apiClient.test.ts` (token header, 401 session expiry, failed
login not treated as expiry, 429 hint, timeout abort).

### 1.7 Data and file management **[now]**
Now: uploads are size/entry limited; project delete removes runs, snapshots and
reports; retention is manual (documented in README). `GET /api/settings/storage`
returns per-directory sizes for `snapshots`, `reports`, `uploads-tmp` and
`backups`, unreferenced snapshot/report entries (detected, never auto-deleted),
and stale upload files. The Settings screen shows them; `POST
/api/settings/storage/clean` (admin) deletes only upload temp files older than an
hour and returns every deleted name. Covered by `tests/storageDiagnostics.test.ts`.
Remaining gap: rows with no file on disk are not yet listed (only files with no
row). Prompt:
> Extend the storage report with "missing files": every `snapshots.storage_rel_path`
> and `reports.storage_rel_path` whose target does not exist on disk, listed by
> id with the expected path. Read-only; add a test with one deleted snapshot dir.

---

## 2. Missing features (the "logic brain")

The core improvement is replacing isolated heuristics with an evidence graph
that later passes can reason over.

### 2.1 Unified evidence graph **[now]**
Now: migration 9 adds `evidence_nodes`/`evidence_edges` with provenance
(source pass, file, line range, excerpt hash). `server/analysis/evidenceGraph.ts`
builds it after every run from files, symbols, imports, routes, rules, findings
and evidence; the existing tables are untouched. `GET
/api/analyses/:runId/evidence-graph?kind=&limit=` returns a page with per-kind
edge counts; a unit test proves a finding links to its exact file, lines,
evidence hash and rule, and `acceptance.py` checks the endpoint on a real run.
Remaining gap: no graph viewer in the UI.
Prompt:
> Add an Evidence Graph tab to the Issues screen that queries the endpoint,
> filters by kind, and highlights the selected finding's rule, source ranges and
> evidence. Keep the table view as the default and add no new dependencies.

### 2.2 Cross-file reasoning pass (taint-lite) **[now]**
Now: `server/analysis/crossFileTaint.ts` follows request input
(`req.query/body/params`) through assignments and imported function calls (hop
limit, default 3) into SQL interpolation, shell exec, filesystem writes, dynamic
code and HTML sinks. Validators (`validate*`, `sanitize*`, `parseInt`, `Number`,
Zod, allowlists, ...) clear taint; SQL values bound as parameters are never
flagged. Chains are fed into `issueInvestigator` as Suspected findings with the
full `file:line` path, evidence per step and `dependency_graph` provenance. 5
tests cover vulnerable, validated, parameterized, hop-limited and same-file
chains, and all nine Python integration suites still pass.
Remaining limitations: name-based (no aliasing/objects/branching), first call
per line, JS/TS only.

### 2.3 Confidence calibration **[now]**
Now: every finding stores `confidenceScore` (0..1) and `confidenceFactors`
(label, weight, observed) from `server/analysis/confidenceCalibration.ts`
(persistence migration 10). Factors: deterministic label, evidence count
(capped), parser-backed vs heuristic detector, cross-file confirmation, static
evidence, and the AI verdict when one exists. The AI factor is recorded as
"Not observed" at creation because the AI review runs after investigation and
only the investigator assigns confidence. Test matrix proves confirmed >
cross-file > AST > single regex, plus factor completeness and bounds.
Remaining gap: no UI panel yet (covered by 2.10) and no post-AI recalibration.
Prompt:
> After the AI evidence review stage, recalibrate only findings whose evidence
> was explicitly accepted or rejected, passing `aiAccepted` into
> `calibrateConfidence` and storing the updated score and factors. Never
> override the investigator's label. Add a test with one accepted and one
> rejected finding.

### 2.4 Finding grouping and deduplication **[now]**
Now: every finding keeps its own row and gets a `groupKey` (migration 11):
same category + detection method for rule families, or the same sink for
taint findings. The Issues screen shows an "N locations" badge with
expandable child rows, and the inspector lists the whole group. 3 unit tests
cover family grouping, no grouping across rules/categories, and sink-based
taint grouping; `acceptance.py` asserts every finding has a group key.
Remaining gap: no "merge into one issue" action and no baseline interaction.
Prompt:
> Add a group view toggle that collapses each group into one row using the
> highest-severity member, with the count and every child still selectable.
> Keep the flat view as the default and add no new dependencies.

### 2.5 Baselines and suppressions **[now]**
Now: every finding has a stable `fingerprint` (sha256 of rule + normalized
paths + normalized evidence excerpts; migration 12). A project baseline
(`finding_baselines`) stores kind (`accepted_risk` | `false_positive` |
`will_fix`), reason, author and optional expiry. Baselines are attached at
read/report time only (API findings, DOCX notes) and never hide rows; expired
entries stop applying. Endpoints: list, replace (import), upsert one, delete
one. The Issues inspector saves/removes a disposition; Reports exports and
imports the JSON. Tests cover fingerprint stability, validation, annotation,
expiry and removal.
Remaining gap: no baseline diff on the run-comparison screen (2.8).
Prompt:
> Add a baseline summary to the Overview screen: active, expired and removed
> entries, each linking to its finding when it still exists in the run.

### 2.6 Machine-readable exports **[now]**
Now: `server/documents/exportFormats.ts` builds SARIF 2.1.0 (deduplicated rule
metadata, severity levels, physical locations, fingerprints, baseline as an
external suppression, confidence properties), a versioned JSON envelope with a
summary, and escaped CSV. `GET /analyses/:runId/export/{sarif,json,csv}` serve
them with correct content types, and Reports has one download button per
format. 5 tests cover SARIF structure, suppressions, structural validation
failure, CSV quoting and the deterministic JSON envelope.
Remaining gap: `validateSarif` checks the fields we emit, not the full
JSON-Schema (the schema file is not available offline); no UI consumer yet.
Prompt:
> Vendor the official SARIF 2.1.0 JSON Schema into `tests/fixtures/` and validate
> the export against it in the test suite with a small JSON-Schema validator.
> Keep the structural validator for fast failure messages.

### 2.7 Rule packs **[now]**
Now: `server/analysis/rulePacks.ts` defines a validated pack format
(`version: 1`, rules with id, languages, severity, precision, message,
remediation, regex matcher + flags). Packs are stored per project under
`aegis-data/rule-packs/` via `GET|PUT|DELETE /projects/:projectId/rule-pack`,
with 200 rules / 500-char pattern / 256 KB limits and a sanitized project id.
Rule text is data, never executed code. The investigator turns matches into
`Project Rule Pack` findings (confidence from precision). 5 tests include an
equivalence check that pack regexes reproduce the built-in eval / Function /
dangerouslySetInnerHTML line numbers exactly, and `acceptance.py` covers the
API round-trip.
Remaining gap: no AST matcher kind yet, and packs are regex-only (a
catastrophic pattern is a documented risk of trusted local input).
Prompt:
> Add an `ast` matcher kind using the existing Babel parser: match node types
> with an optional simple predicate on callee/member names, keep the same
> finding pipeline, and add fixtures for one matching and one non-matching
> node.

### 2.8 Run comparison **[now]**
Now: `server/analysis/runComparison.ts` matches two runs of the same project by
fingerprint and returns new / fixed / persisting findings, stage status
changes and coverage-note counts. Runs without fingerprints are reported as
not comparable instead of being matched. `GET
/projects/:projectId/compare-runs?base=&head=` exposes it (404 for unknown runs
or another project, 400 for missing ids), and Document 01 includes a short
comparison inside its issue section, with no section-count change. 3 tests.
Remaining gap: no Overview UI yet.
Prompt:
> Add a "Compare runs" panel to the Overview screen: pick base and head from the
> project's runs, show new/fixed/persisting counts with severity badges, and
> list changed stages. Keep the API contract and add an empty state for runs
> that are not comparable.

### 2.9 Incremental analysis **[now]**
Now: `server/analysis/analysisCache.ts` caches the per-file parse result
(migration 13) keyed by parser version + path + SHA-256 + size limit, so an
unchanged file is not re-parsed and a changed file always is. Files over
256 KB are not cached, a corrupt payload is ignored and re-analysed, and the
cache is pruned at startup (30 days / 20 000 entries). Only the per-file parse
is reused; every cross-file pass still runs on the full set, so a changed
shared module cannot leave stale dependent results. The indexing stage reports
"Parsed N file(s); reused M cached parse result(s)" honestly. 4 tests plus all
nine Python suites.
Remaining gap: per-stage reuse beyond parsing (for example unchanged report regeneration).
Prompt:
> Reuse the previous run's architecture graph and route review when the full
> file set (by SHA-256) is unchanged for the same project, recording
> "reused from run X" in the stage details, and invalidate everything if any
> file differs. Never reuse evidence or findings.

### 2.10 Explainability view **[now]**
Now: the Issues inspector has a "Why this finding" panel with the rule, the
0..1 confidence score, every recorded factor (label, weight, observed reason),
the AI reviewer verdict and the report sections that cite the finding.
Evidence excerpts carry a redaction note. Absent data is shown as
"Not verified" with the reason, never filled in: no AI verdict is stored per
finding, and old runs without calibration factors say so.
Remaining gap: factors for runs created before calibration exists.
Prompt:
> Add a "compare with previous run" toggle inside the panel that shows the
> same finding's score and factors from the previous run, when fingerprints
> match, side by side with the current values.

---

## 3. Integrations

Each integration is a separate task; none should change the local-first default.

- **3.1 Git import [now]**: `POST /api/projects/import/git` accepts an http(s)
  URL and optional branch, shallow-clones (`--depth 1 --single-branch
  --no-tags`, no submodules, 120 s timeout, no prompts), removes symlinks,
  archives without `.git`, then reuses the ZIP import safety checks.
  Loopback/private hosts and credential-bearing URLs are rejected (SSRF guard).
  5 tests cover URL/branch validation, the exact clone command, symlink removal
  and `.git`-free archiving. Live check on this machine: git is not installed,
  so a valid URL returns the honest 503, and invalid/private URLs return 400.
  The clone itself could not be executed here and remains unverified.
- **3.2 GitHub Action [now]**: the real headless path exists:
  `npm run analyze -- --path . --out aegis.sarif` (`scripts/analyze.ts` →
  `server/cli/headless.ts`) zips the directory, imports it, waits for the
  offline pipeline and writes SARIF or the JSON envelope. A composite action
  (`.github/actions/aegis/action.yml`) and a self-scan workflow that uploads
  SARIF to code scanning are included. `tests/headlessCli.test.ts` runs the
  real pipeline end to end and validates the SARIF output.
- **3.3 Issue tracker export [now]**: `POST /projects/:projectId/export/issues`
  plans one GitHub issue per finding group (markdown body, severity labels),
  dry-runs by default, uses the token only in the request (never stored or
  logged), creates (never edits) issues, and records idempotency keys in
  `issue_exports` (migration 14) so a second export skips them. 3 tests cover
  planning, repository validation, the adapter (header, error without token)
  and the skip behaviour. Remaining: Jira/Linear adapters and an export UI.
- **3.4 Notifications [now]**: `server/notifications/webhook.ts` stores one
  validated URL (`GET|PUT|DELETE /settings/webhook`, admin-only because the URL
  can embed a token; https required except loopback http, credentials
  rejected) and sends one compact JSON message on run completion or failure
  with a 5 s timeout. Delivery failures are logged and never fail the run.
  `tests/webhook.test.ts` delivers to a real loopback HTTP server and covers
  500, refused connection, no webhook and a rejecting fetch.
- **3.5 Provider interface**: keep OpenRouter/Gemini/Ollama behind one
  interface so a new provider is a small adapter.
  Prompt: > Define `AiProvider` with listModels/test/complete/stream, move the
  three existing providers onto it without changing public behaviour, and add
  one contract test suite that every adapter must pass.
- **3.6 OIDC/SSO** for team deployments, mapped to the existing roles.
  Prompt: > Add optional OIDC login (authorization code + PKCE) that maps
  claims to operator/viewer/admin. Keep local accounts working. Never store
  IdP secrets in the database; read them from the environment.
- **3.7 Backup target [now]**: `npm run data:backup -- --target <folder>`
  copies the whole data root (never its own backups) to an external folder,
  refusing unsafe targets, writes a per-file SHA-256 manifest and verifies
  the copy. Object storage remains future work.

---

## 4. Management panels

Today: one Settings screen plus role behaviour inside existing screens. The
target console set:

1. **Customer / Operator workspace** (role `operator`)
   Upload ZIP or git, consent toggles, live stage progress, retry/cancel, my
   projects only, download reports, baseline management, Ask AI per project.
2. **Partner / Viewer monitor** (role `viewer`)
   Read-only run list, findings, reports and exports across projects; no
   settings, no provider keys, no delete.
3. **Analyst / Reviewer workspace** (new role `analyst`, admin-equivalent read)
   Triage queue: accept/reject AI verdicts, mark false positive with reason,
   compare runs, inspect evidence graph and explainability panel, edit
   baselines, approve report regeneration.
4. **Admin console** (role `admin`)
   Users and roles, auth on/off, provider keys and model health, storage
   diagnostics and orphan cleanup, system settings, audit log viewer with
   filters, data export/delete per project, backup/restore guidance.
5. **AI / Provider console**
   Key entry, free-model list with health, usage per run/model, consent per
   project, local Ollama opt-in, clear "what leaves the machine" panel.
6. **Audit / Compliance console**
   Audit trail (who did what, when), retention policy display, per-project
   data inventory, export for a customer request, redaction report.
7. **System / Ops console** (local deployments)
   Health, queue state, disk usage, log tail, version and update check,
   graceful restart instructions.

Prompt template for each panel:
> Build the <panel> screen for role <role> using existing components and the
> existing auth guard. List exactly which API endpoints it calls, add an
> empty state, a loading state, and an error state. Add a route-level role
> check server-side (never only in the UI) and a Vitest test for the 401/403
> paths. No new UI text in Hinglish.

Implemented: the admin audit-log viewer (`GET /audit-log`, admin-only when
auth is enabled, latest entries shown in Settings) with tests; the system/ops
console (`GET /system/status` plus a Settings block); the `analyst` role with a
least-privilege route policy (triage and report refresh only); and the
compliance export (`GET /projects/:projectId/export` ZIP with manifest,
reports and original archives, audit-logged).

Later: maker-checker workflow (an action is proposed by one admin and
approved by another), feature flags, and per-panel audit coverage.

---

## 5. Debugging, testing, audit

- **5.1 Test pyramid**: unit tests per rule, API integration tests per
  endpoint group, and browser E2E for the main flows.
  Prompt: > Add Playwright E2E for: import a fixture ZIP, wait for a run,
  open each screen, download a report. Reuse the Python server bootstrap or a
  dedicated test harness. Wire it as an optional CI job, not blocking offline
  runs.
- **5.2 DOCX golden files**: verify the three documents' section counts and
  required tables.
  Prompt: > Add a Vitest test that generates the three DOCX files from a fixed
  fixture and asserts section counts, headings order, and presence of the
  agency checklist. Store expected outlines as JSON, not binary files.
- **5.3 Scanner property tests [now]**: `tests/scannerRobustness.test.ts` proves
  `analyzeSingleFile` never throws on truncations at any length, binary bytes,
  a 500k-character line, 10k nested braces, unicode, or 3 seeds x 50 random
  mutations (deterministic LCG, reproducible).
- **5.4 Performance and limits**: large archives, 3000 files, memory ceiling.
  Prompt: > Add a benchmark script measuring import, indexing and report
  generation for 100/1000/3000 files, print a table, and assert the existing
  limits are enforced with a clear 413/400 error.
- **5.5 Security scanning in CI [now]**: `.github/workflows/security.yml`
  runs gitleaks (`.gitleaks.toml` extends the default rules with a reviewed
  allowlist for fake fixtures), `npm audit --audit-level=high --omit=dev`
  (verified exit 0) and CodeQL for javascript-typescript on push, PR and a
  weekly schedule. The moderate `minimatch`/`archiver` advisory and its
  unreachable code path are documented in SECURITY.md.
- **5.6 Self-scan regression**: AEGIS analyzing itself must stay clean.
  Prompt: > Add a CI step that runs AEGIS's deterministic analysis over this
  repository and fails if `secretMatches` or `unsafePatterns` appear in
  non-fixture files. Use a task-specific entry script, not the server.
- **5.7 Debug dumps**: request id correlation exists; add a support bundle.
  Prompt: > Add `GET /api/debug/bundle` (admin only) that returns version,
  settings summary (redacted), last N log lines, stage timings and errors for
  a run id. Never include keys, tokens, source content or absolute paths.
- **5.8 Audit coverage**: every sensitive action must write an audit row.
  Prompt: > Enumerate sensitive actions (login, lockout, user change, auth
  toggle, provider key change, project delete, report regenerate, baseline
  change) and assert each writes exactly one audit row in tests.

---

## 6. Production and client handover

### 6.1 Release process **[now]**
Now: `npm run release` (`scripts/release.ts`) packs the source tree with the
same exclusions as the local data directories, writes
`release/AEGIS-Windows-OpenRouter-<version>.zip` and `release/SHA256SUMS`, and
prints files/size/hash. `release/` is gitignored, the exclusion list has a
unit test, and README documents the verify command. Git tags remain for the
repository step (no git repo here yet).

### 6.2 Packaging
Now: source ZIP plus `npm ci && npm run build`.
Prompt:
> Add a Windows installer path (NSIS or MSIX) that bundles Node, the built
> app, and a service/start-menu entry, plus a portable ZIP. Keep the source
> distribution. Signing is optional but documented.

### 6.3 Deployment models
Document three modes: local desktop, on-prem server for a team, and
client-hosted. Each needs bind-host guidance (loopback vs LAN with TLS
termination in front), backup policy and retention.

### 6.4 Source handover to a client
What to include in a client delivery (all verified exist unless stated):
- Full source tree (this repository, no `node_modules`, `dist` or `aegis-data`).
- `README.md`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `HANDOVER.md`.
- `package-lock.json` for reproducible installs, and the Node/npm versions.
- A `SHA256SUMS` file for every delivered file.
- Test instructions (`npm test`, Python suites) and the known limitations.
- A short delivery note: what was built, what was verified, what was not
  (live AI qualification, browser E2E), and support terms.
- Transfer by an agreed channel (client repo, signed archive), never a public
  link; rotate any key the client saw.
Prompt:
> Create `docs/CLIENT_DELIVERY.md` template plus a `scripts/package-client.ps1`
> that assembles the client bundle above, excludes local data, writes
> `SHA256SUMS`, and prints the final inventory. Never include `aegis-data/`.

### 6.5 Commercial and licensing
MIT is the current license. For a paid client delivery decide: keep MIT,
dual-license, or a proprietary agreement. Record the decision in the delivery
note; do not change `LICENSE` without an explicit instruction.

### 6.6 Monitoring and privacy
Local-first: logs stay on disk (JSON lines). Optional crash report and update
check must be opt-in and documented. Add a privacy section listing exactly
what leaves the machine (only AI prompts after consent).

### 6.7 Backup and restore
Prompt:
> Document and script backup (stop server or use the backup API), verify
> restore on a clean directory, and add a test that restores a fixture
> database and reads a project.

---

## Execution order

1. Foundation fixes (section 1) - small, verifiable, no behaviour change.
2. Evidence graph and reasoning passes (section 2.1-2.3) - the core "logic".
3. Exports, baselines, grouping (2.4-2.6).
4. Panels (section 4) behind the existing roles.
5. Integrations (section 3) as adapters.
6. Testing and CI hardening (section 5) alongside every step.
7. Release and handover (section 6) when the product is ready.

Each item ends with: `npm run lint`, `npm test`, `npm run build` passing, a
checklist row with real evidence, and no claim without a verification.
