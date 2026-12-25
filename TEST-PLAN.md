# TEST-PLAN.md

Every feature and fix maps to a repeatable check. A check that cannot fail proves nothing.

## Levels
| Level | What it proves | Command |
| --- | --- | --- |
| Unit | Pure logic: scanner rules, calibration, grouping, fingerprints, baselines, exports, graph builder, cache, rule packs, comparison, auth throttling/policy, storage diagnostics, webhook, notices, git URL policy, release packing | `npm test` (Vitest) |
| API / integration | Real server over HTTP: import, analysis, reports, auth roles, recovery, evidence graph, baselines, rule packs, exports, audit log | the Python suites in `tests/` (`acceptance.py`, `audit_acceptance.py`, `complex.py`, `master_product_matrix.py`, `matrix.py`, `prompt_consistency.py`, `recovery.py`, `roles.py`, `stage_integrity.py`, `triple_verification.py`) |
| End-to-end | The offline pipeline from a directory to a SARIF file | `npx tsx scripts/analyze.ts --path <dir> --out <file>` and `tests/headlessCli.test.ts` |
| Benchmark | Detection quality against seeded bugs | `python bench/score.py <project> --output <analysis output>` |
| Security | Secrets, vulnerable dependencies, static analysis | gitleaks, `npm audit --audit-level=high --omit=dev`, CodeQL (CI: `.github/workflows/security.yml`) |
| Robustness | The scanner never crashes on hostile input | `tests/scannerRobustness.test.ts` |
| Manual | Visual layout and keyboard use at narrow and wide widths; AI flows with a connected model | Owner |

## Map of major areas
| Area | Check |
| --- | --- |
| ZIP / git import, archive limits | `acceptance.py`, `tests/archive*` paths in suites |
| Analysis pipeline and stages | `acceptance.py`, `stage_integrity.py`, `complex.py` |
| Role enforcement | `roles.py`, `tests/routePolicy.test.ts`, `tests/auth.test.ts` |
| Evidence graph and findings | `tests/evidenceGraph.test.ts`, `acceptance.py` |
| Baselines and grouping | `tests/baseline.test.ts`, `tests/findingGrouping.test.ts`, `acceptance.py` |
| Reports and exports | `audit_acceptance.py`, `tests/exportFormats.test.ts`, `triple_verification.py` |
| Backup and restore | `tests/backup.test.ts`, `tests/dataBackup.test.ts` |
| Type detection | `tests/projectType.test.ts` |
| ProjectDoctor conversion | `docs/CONVERSION_PLAN.md` per-phase acceptance |

## Rule for bugs
Write the failing regression test first, fix the root cause, then confirm it passes. Never weaken a test or disable a check to get a pass.

## CI
`.github/workflows/ci.yml` runs lint, unit tests and build on Ubuntu and Windows plus the offline Python suites. `.github/workflows/security.yml` runs secret scanning, the dependency audit gate and CodeQL. A local run of all commands above is the acceptance standard.
