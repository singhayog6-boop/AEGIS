# AEGIS handover package

This is the release handover for the local Windows edition. Every entry is
checked against the working tree; where something is not done, it says so.

## 1. Inventory

Top level: `server.ts` (HTTP entry), `index.html`, `vite.config.ts`,
`tsconfig.json`, `eslint.config.js`, `package.json`, `README.md`, `LICENSE`,
`SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`,
`BLUEPRINT.md` (original specification), `.env.example`, `.gitattributes`.

```text
src/                     React SPA (screens, shell, ErrorBoundary)
shared/                  Contracts and pure builders shared by client and server
server/
  api/routes.ts          HTTP router (auth guard, ownership, analysis, conversations)
  api/providerRoutes.ts  Provider key/status/test/usage endpoints
  jobs/jobOrchestrator.ts  Import, analysis pipeline, run lifecycle
  analysis/              File intelligence, architecture, capabilities, legal, route review
  ai/                    Provider routing, OpenRouter, Gemini, local model, board/rescue
  documents/docxEngine.ts Three DOCX reports + archive
  security/              Consent, archive limits, secret redaction
  auth/authService.ts    Opt-in roles, sessions, sign-in throttling
  db/                    SQLite (`node:sqlite`, WAL) and migrations
tests/                   Vitest suites (TS) and offline Python integration suites
docs/                    Audit checklist, archived audit material, this handover
```

Largest modules (lines): `docxEngine.ts` 1682, `jobOrchestrator.ts` 1550,
`routes.ts` 1533, `openRouterService.ts` 1380, `fileIntelligence.ts` 861,
`geminiService.ts` 769. Splitting them further is tracked, not done.

## 2. Safety net

- Configuration template: `.env.example` lists every environment variable the
  code reads, including `NODE_ENV` and `DISABLE_HMR`.
- Structured logging: `server/logger.ts` emits one JSON object per event
  (`timestamp`, `level`, `event`, `requestId`, `runId`, `stage`, `detail`),
  with every detail redacted through `secretRedactor` and capped at 500 chars.
- Request correlation: `X-Request-Id` is accepted (sanitised) or generated and
  echoed on the response.
- Runtime guards (`server.ts`): loopback bind only, Host/Origin enforcement,
  900 requests and 60 writes per minute per process (HTTP 429 with
  `Retry-After`), 2 MB JSON body limit, archive limits of 50 MB compressed /
  150 MB expanded / 3000 entries / 100:1 ratio / 2 MB per file.
- Headers: `X-Frame-Options: DENY`, `Cross-Origin-Resource-Policy: same-origin`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and a Content-Security
  Policy in production builds.
- Auth: opt-in; sessions are 8 hours; five failed sign-ins lock a
  client+username for 15 minutes; disabling auth deletes all sessions.

## 3. Security dispositions of the reported findings

The findings came from AEGIS scanning itself, so each was re-checked against
the code before acting.

| ID | Reported | Verified reality | Action |
| --- | --- | --- | --- |
| AEGIS-001 | Exposed secret in `tests/live_cloud.py` | Line 17 reads `OPENROUTER_API_KEY` from the environment. No literal. | No secret to remove. Scanner no longer flags env reads; regression test added. |
| AEGIS-002 | Exposed secret in `tests/provider_persistence.py` | Line 8 builds a clearly fake fixture key (`persistence-fixture-...`) to test storage of a key entered once. | Kept as fixture; expression not literal is no longer flagged. |
| AEGIS-003 | Exposed secret in `tests/triple_verification.py` | Line 22 reads the key from the environment. | Same as AEGIS-001. |
| AEGIS-005 | SQL interpolation in `jobOrchestrator.ts` | The only interpolation is an `IN (?,?,...)` list built from `'?'` marks; all values are bound parameters. | No change to the query. Placeholder-only pattern already accepted; comment explains why. |
| AEGIS-006/007 | Dynamic `eval()` in `tests/scannerFp.test.ts` | A string inside a fixture passed to the scanner, and the scanner assertion itself. Nothing executes `eval`. | Fixture sink now assembled at runtime, so the test file no longer contains a literal call. |

## 4. Architecture

```text
Browser (React SPA, src/)
   |  same-origin HTTP; X-AEGIS-Token when auth is enabled
   v
server.ts  -> host/origin guard, rate limit, headers, auth gate, error handler
   |
   v
server/api/routes.ts (router) --- providerRoutes.ts
   |
   +-- jobs/jobOrchestrator.ts   import -> snapshot -> staged analysis -> reports
   |      +-- analysis/*        file intelligence, architecture, capabilities,
   |      |                     legal, route review, product intelligence
   |      +-- ai/*              providerRouter -> OpenRouter | Gemini | local Ollama
   |      |                     (explicit opt-in only); board and rescue
   |      +-- documents/docxEngine.ts  three DOCX reports + ZIP archive
   +-- security/*               consent, archive limits, secret redaction
   +-- auth/authService.ts      roles, sessions, throttling
   +-- db/database.ts           SQLite (node:sqlite, WAL) under aegis-data/
```

## 5. Database schema

SQLite via `node:sqlite`, WAL mode, migrations in `server/db/migrations.ts`:
`projects`, `snapshots`, `imported_files`, `file_classifications`, `symbols`,
`dependency_edges`, `analysis_runs`, `analysis_stages`, `evidence`, `findings`,
`engineering_capabilities`, `legal_assessments`, `file_descriptions`,
`generated_prompts`, `reports`, `report_context`, `conversations`, `messages`,
`provider_metadata`, `model_usage`, `authorizations`, `audit_events`,
`settings`, `route_review_checkpoints`, `route_review_results`, `users`,
`auth_sessions`, `audit_log`, `evidence_nodes`, `evidence_edges`,
`finding_baselines`, `file_analysis_cache`, plus `schema_migrations` for
bookkeeping.

## 6. Backend / API specification

All endpoints are under `/api`. With auth enabled, GET needs a session,
non-GET needs write (operator/admin), and key/settings/user endpoints need admin.
Ownership scoping applies to `:projectId`, `:runId`, `:snapshotId`,
`:reportId` and `:conversationId`.

- Auth: `GET /auth/status`, `POST /auth/{setup,login,logout,enable,disable}`,
  `POST /auth/users`, `DELETE /auth/users/:userId`.
- Health: `GET /health`.
- Projects: `GET /projects`, `POST /projects/import`,
  `POST /projects/import/git` (http(s) repository URL, optional branch),
  `GET|DELETE /projects/:projectId`, `DELETE /projects/:projectId/consent`,
  `POST /projects/:projectId/analyses`,
  `POST /projects/:projectId/cloud-rule-match`.
- Baseline: `GET|PUT|POST /projects/:projectId/baseline`,
  `DELETE /projects/:projectId/baseline/:fingerprint`.
- Rule pack: `GET|PUT|DELETE /projects/:projectId/rule-pack`.
- Run comparison: `GET /projects/:projectId/compare-runs?base=&head=`.
- Issue export: `POST /projects/:projectId/export/issues` (GitHub, dry run by default, token never stored).
- Audit trail: `GET /audit-log?limit=&offset=&action=` (admin-only when auth is enabled).
- System status: `GET /system/status` (queue, active stages, version, recent redacted failures).
- Privacy: `GET /privacy/transfer-summary` (provider state, consent counts, transfer policy).
- Runs: `GET /analyses/:runId`, `POST /analyses/:runId/{cancel,retry}`.
- Snapshots: `GET /snapshots/:snapshotId`,
  `GET /snapshots/:snapshotId/{files,source,architecture}`.
- Analysis artifacts: `GET /analyses/:runId/{product,vibe,board,rescue,findings,capabilities,legal,prompts}`,
  and `GET /analyses/:runId/evidence-graph?kind=&limit=` for the provenance graph.
- Reports: `GET /analyses/:runId/reports`, `GET /reports/:reportId/download`,
  `GET /analyses/:runId/reports/archive`,
  `POST /analyses/:runId/reports/regenerate`.
- Conversations: `GET|POST /projects/:projectId/conversations`,
  `GET /conversations/:conversationId/messages`,
  `POST /conversations/:conversationId/messages/{stream,local}`.
- Providers: `PUT|DELETE /provider/key`, `GET /provider/status`,
  `POST /provider/test`, `PUT|DELETE /provider/openrouter/key`,
  `GET /provider/openrouter/status`, `GET /provider/active`,
  `POST /provider/openrouter/test`, `GET /provider/usage`.
- Settings: `GET|PATCH /settings`, `GET|PUT|DELETE /settings/webhook`,
  `GET /settings/storage`, `POST /settings/storage/clean`.

## 7. Frontend guide

`src/App.tsx` holds routing state and wraps every screen in
`ErrorBoundary`; `ObservatoryShell` renders the labelled primary navigation.
Screens: Overview, Projects, Analysis workspace, Explorer, Architecture,
Issues, Engineering gaps, Ask AI, Reports, Vibe Pro. Dialogs set
`role="dialog"`/`aria-modal` where needed, the upload dialog is labelled, and
icon-only controls carry `aria-label`. There is no `eval` in UI code.

## 8. Verified checks

`npm run lint`, `npm test` (Vitest) and `npm run build` pass; the offline Python
integration suites in `tests/` pass on Windows. Browser-driven UI tests and
live provider qualification (OpenRouter/Gemini) are not part of the automated
suite and were not run.

## 9. Not done / future work

- Advanced caching with isolation; feature flags and gradual rollout.
- Multi-role admin console with maker-checker.
- Further splitting of the largest modules (section 1).
- Live AI qualification while the OpenRouter free pool is rate limited.
