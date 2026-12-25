# Changelog

## Unreleased

### Added
- `npm run release`: builds the versioned ZIP in `release/` and writes `SHA256SUMS`.
- Evidence graph per run (`/analyses/:runId/evidence-graph`), cross-file taint-lite pass, calibrated finding confidence, finding groups, baselines and suppressions, SARIF/JSON/CSV exports, project rule packs, run comparison, incremental parse cache and an explainability panel.
- `analyst` role with a least-privilege route policy, admin audit-log viewer, system status endpoint and privacy transfer summary.
- Headless CLI (`npm run analyze`) with a composite GitHub Action and self-scan workflow, git repository import, GitHub Issues export, completion webhook, project data export ZIP and `.well-known/security.txt`.
- Full verified data backup (`npm run data:backup`), security scanning CI (gitleaks, npm audit gate, CodeQL), third-party notices generator and a documented threat model.
- AI Build Control Pack in the Rescue Playbook (vendor-neutral AGENTS.md, STATE.md, DONE.md, WORKFLOW.md, ARCHITECTURE.md, gate.sh, reviewer rubric, testing levels, E2E template, feature tiers).
- MIT license, `.gitattributes`, GitHub Actions CI, Dependabot and repository policy files.
- Opt-in role enforcement on every API route and ownership checks for run, snapshot, report and conversation identifiers.
- Honest AI unavailability errors for the engineering board and Rescue Playbook.

### Changed
- Reorganised dependencies; build, test and type packages are now development dependencies.
- Document 02 now includes the agency checklist, A1–A20 mapping, audit deliverables and business questions.
- Long-label charts use horizontal bars with full labels.
- Historical self-audit material moved to `docs/archive/`; personal paths removed from evidence files.

### Fixed
- Removed 21 unused imports and locals, a dead Vite plugin and AI Studio leftovers.
- The scanner no longer reports placeholder-only SQL templates as string interpolation.
- Cached AI board and Rescue reports remain viewable when the free-tier pool is rate limited.
- Ask AI no longer falls back silently when OpenRouter fails.

## 1.0.0

Initial local Windows package: ZIP import, static analysis, three DOCX reports and the browser workspace.
