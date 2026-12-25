# Contributing

## Development setup

Use Node 24.x and npm 11. Install the full dependency set with `npm ci`; the server runs through `tsx`, which is a development dependency.

TypeScript 6 is deliberately installed under the `typescript` package name because `typescript-eslint` reads the TypeScript 6 compiler API. TypeScript 7 is installed as `@typescript/native` and supplies the `tsc` binary. `node_modules/typescript` being 6.x is therefore expected; `npx tsc --version` reports the 7.x compiler used for type checking.

```powershell
npm.cmd ci
npm.cmd run dev
```

## Before opening a pull request

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

All three must pass. `npm run lint` is a strict TypeScript check with unused-symbol diagnostics. Add or update tests for behaviour changes, especially in the scanner, authorization and report generation.

## Principles

- Never present deterministic output as AI-generated analysis.
- Use `Not verified` for missing evidence and `Not applicable` for no action needed; never invent facts.
- Keep all user-facing text in professional English.
- Do not add paid model fallbacks or silent local-provider switching.
- Do not weaken archive limits, consent checks or role guards.

Historical audit material lives in `docs/archive/` and is not updated during feature work. The current verification record is `docs/FINAL_AUDIT_CHECKLIST.md`.
