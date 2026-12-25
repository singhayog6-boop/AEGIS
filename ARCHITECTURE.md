# ARCHITECTURE.md

## Stack (fixed; change only with a logged decision)
Node 24 + TypeScript, Express 4, SQLite via `node:sqlite` (WAL), React 19 + Vite 8 + Tailwind 4,
Vitest for unit tests, Python scripts for integration suites.

## Entry points
- `server.ts`: HTTP bootstrap - host/origin guard, rate limits, headers, auth gate, API router, Vite
  middleware in development, static `dist` in production, graceful shutdown.
- `scripts/analyze.ts`: headless CLI (`npm run analyze`) for CI; no server.
- `src/main.tsx` -> `src/App.tsx`: the single-page UI.

## Boundaries (dependency direction)
`src` (UI) -> `src/lib/api.ts` (HTTP client) -> `server/api/*` (routes: validate only) ->
`server/jobs`, `server/analysis`, `server/ai`, `server/documents` (logic) -> `server/db` (SQLite).

- UI never touches the database.
- Routes hold no business logic; they validate and call services.
- `server/security` owns consent, archive limits, redaction, network targets and verified source reads.
- `server/auth` owns roles (`admin`, `operator`, `viewer`, `analyst`), sessions, throttling and route policy.

## API and contracts
The router is mounted at `/api`; `shared/contracts.ts` is the single contract for request/response shapes
(zod schemas where input is parsed). Frontend and backend change the contract together.

## Data ownership
`aegis-data/` (gitignored) is the only runtime data root: `aegis.sqlite`, `snapshots/`, `reports/`,
`uploads-tmp/`, `rule-packs/`, `backups/`. It is restricted to the current OS account at startup.
No other directory is written at runtime.

## Error paths
- API errors return JSON `{ error }` with an HTTP status; unknown endpoints return 404 JSON.
- The global handler logs a redacted message and returns `500 {"error":"Internal server error."}`.
- Analysis failures are recorded on the run (`FAILED`, `BLOCKED`, `CANCELED`, `INTERRUPTED`) with a message,
  never silently.
- AI unavailability is an explicit 503 with a real reason; deterministic output is never presented as AI.
