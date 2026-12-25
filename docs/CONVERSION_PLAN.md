# ProjectDoctor conversion plan

Goal: turn AEGIS into the ProjectDoctor described in `docs/ProjectDoctor-Specification.pdf`,
adding only what the spec lists (`DECISIONS.md` D-003), one phase at a time, each phase
gated by lint, unit tests, build and the Python suites.

Status: **done** · **partial** · **missing** · **blocked**

| Phase | Spec deliverable | Status | What exists now | Next action |
| --- | --- | --- | --- | --- |
| B0 | Skeleton, Compose, settings, health | partial | Express/Vite app, health endpoint, settings storage, structured logs | Add a worker/queue split and the spec's `/data/projects/<id>` layout decision |
| B1 | LLM layer (adapters, router tiers, cache, JSON repair, council) | partial | OpenRouter/Gemini/Ollama, free-model rotation, model health, some schema validation | One provider interface, tier routing, per-call ledger, council helper |
| B2 | Ingest, fingerprint, static facts, graphs | partial | ZIP + git ingest; stack detection; import/route/DB/env/call graphs | URL crawler, document ingestion, 20-type taxonomy |
| B3 | Sandbox runner | blocked | None (static analysis only) | Needs Docker in the environment; check before starting |
| B4 | Seeded-bug benchmark + scoring | partial | 2 seeded projects, ground_truth.json, score.py (SARIF/JSON), index; measured B01 recall 0.80 / precision 0.67 / evidence 1.00, B02 1.00/1.00/1.00 | Grow to the spec's 12 projects and add a regression gate |
| B5 | Knowledge engine (playbook schema, executors, scoring) | partial | Rule packs, capability catalog, rescue playbook | Playbook schema + executors + verdicts |
| B6 | Multi-label type detector | partial | `server/detect/projectType.ts`: 20 types, data signals, weighted scoring, negatives, secondary labels, ambiguity flag; 9 tests; recorded in run `metrics.projectType` and logged. Signals are TS data (D-006). Acceptance passes | Show the type in the report/UI with an owner override, then expand fixtures to >= 95% accuracy |
| B7 | Document ingestion and RAG | missing | None | Requires an embedding path; decide local embedder |
| B8 | Map-reduce architecture + Mermaid | partial | Architecture graph + narrative | Mermaid export from the graph |
| B9 | Fake-Feature and Mock detectors | partial | Mock/placeholder rules, taint pass | UI-to-DB chain tracer; Playwright verifier needs E2E setup |
| B10-B11 | Playbooks v1, verified gap analysis (critic/verifier/council) | partial/missing | Findings pipeline, calibration, evidence graph | Playbook YAML per type; critic/verifier loop |
| B12 | Owner questionnaire | missing | None | Adaptive question set from detection |
| B13 | Research module + freshness | missing | None | Needs network sources and dated citations |
| B14 | Plan/prompt compiler + agent context files | partial | Rescue phases, control pack, prompts | PROJECT_BRAIN.json, DECISIONS.md generators |
| B15 | Test generator | missing | None | Characterization + acceptance test templates |
| B16 | Export (DOCX/PDF/MD) + report UI | partial | DOCX (3), SARIF/JSON/CSV; viewer screens | PDF export; report tabs per spec |
| B17 | Phase Tracker + re-audit diff | partial | Run comparison endpoint; no tracker | Upload agent report, re-run tests, update brain |
| B18-B19 | Remaining playbooks, crawler, binary analyzer | missing | None | After B10-B11 |
| B20 | Benchmark vs chat models, release | missing | Release script + security CI exist | Benchmark scoreboard and regression gate |

## Immediate next three phases (with real acceptance tests)
1. **B4 (benchmark first, per the spec's advice)**: create `bench/` with at least one seeded project and
   `score.py` (recall, precision, verdict match). Acceptance: score.py runs on a stored output and
   produces deterministic numbers.
2. **B6 (type detector)**: signals as data, weighted scoring, fixtures for at least 5 types.
   Acceptance: >= 95% primary accuracy on clean fixtures; LLM only in ambiguous cases (asserted by mock count).
3. **B1 (LLM layer)**: one provider interface + per-call ledger in SQLite + council helper with majority
   and tie-break. Acceptance: mocked fallback/backoff/cache/council tests pass.

Phases that are blocked in this environment: B3 sandbox (needs Docker), B9/B15 dynamic verification
(needs Playwright), B7 RAG (needs an embedding provider).
