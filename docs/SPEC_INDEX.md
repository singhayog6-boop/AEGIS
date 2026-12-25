# ProjectDoctor specification index

Source of truth: `docs/ProjectDoctor-Specification.pdf` (68 pages, copied unchanged).
This index is a working map, not a verbatim transcription; when they differ, the PDF wins.

Status legend: **EXISTS** (AEGIS has it) · **PARTIAL** · **MISSING** · **DIFFERENT** (equivalent but not the spec's shape).

## Part 1 - Product
- Purpose, users, inputs (zip/folder/GitHub/URL/docs/EXE), outputs (report, phases, agent files, tests, tracker), non-goals, principles: PARTIAL. Inputs today: ZIP and git URL only (no URL crawler, document ingestion or binary analysis). Outputs today: 3 DOCX + SARIF/JSON/CSV + rescue pack + control pack.

## Part 2 - System architecture
- Web UI (Next.js): **DIFFERENT** - React + Vite.
- API (FastAPI): **DIFFERENT** - Express/TypeScript.
- Job queue / workers: PARTIAL - in-process queue, no worker process.
- Sandbox runner (Docker): **MISSING** (no sandbox execution; static only).
- Knowledge engine: PARTIAL - capability catalog, rule packs, rescue playbook.
- LLM router: PARTIAL - OpenRouter/Gemini/Ollama; no tiers, council or call ledger.
- RAG over documents: **MISSING**.
- Research module: **MISSING**.
- Compiler + export: PARTIAL - prompts and rescue phases; DOCX/SARIF/JSON/CSV; no PDF.
- Data model (projects/sources/runs/facts/features/phases/...): DIFFERENT - own schema with evidence, findings, baselines, phases in settings.
- API surface: DIFFERENT - documented in `docs/HANDOVER.md`.

## Part 3 - LLM layer
- Providers behind one interface: PARTIAL (3 providers, no unified interface).
- Router tiers/fallback/cache/cost: PARTIAL - free-model rotation, health, no token/cost counter per stage.
- JSON reliability: PARTIAL - schema validation exists for several stages.
- Council mode (3 models, majority, arbiter): **MISSING**.
- Privacy mode (local only), redaction: PARTIAL - consent per project, redaction exists, no privacy mode switch.
- Designing for free models: PARTIAL.

## Part 4 - Analysis pipeline (S0-S13)
- S0 ingest: PARTIAL (ZIP, git; no URL/docs/EXE).
- S1 fingerprint + 20-type multi-label taxonomy: **MISSING** (stack/industry detection only).
- S1b knowledge loading: PARTIAL.
- S2 static facts + graphs: EXISTS (imports, routes, API calls, DB models, env vars, tests).
- S3 sandbox build/run/scenarios: **MISSING**.
- S4 map / S5 reduce / diagrams: PARTIAL (architecture graph + narrative; no Mermaid export).
- S5b Fake-Feature / Mock detectors: PARTIAL (mock/placeholder and taint detection; no UI-to-DB chain tracing).
- S6 intent + owner questionnaire: PARTIAL (product assessment; no adaptive questionnaire).
- S7 gap analysis with Absent/Stub/Partial/Working/Hardened: PARTIAL (capability statuses differ).
- S7b technology-pack scan: PARTIAL.
- S8 generator -> critic -> verifier -> council: **MISSING** (single AI review stage exists).
- S9 research: **MISSING**.
- S10 plan synthesis: PARTIAL (rescue tasks).
- S11 phase compiler: PARTIAL (rescue phases, control pack).
- S12 prompt writer: PARTIAL.
- S13 export + Phase Tracker: PARTIAL (exports yes, tracker no).

## Part 5 - Verification and scoring
- Finding model with evidence: EXISTS (confidence score, factors, fingerprints, groups).
- Lifecycle raw -> challenged -> verified: MISSING.
- Reasoning chain (critic/verifier/council): MISSING.
- Severity matrix: PARTIAL (rule severity + calibration).
- Health Score + Launch Verdict: MISSING.
- Degraded mode: EXISTS (honest AI errors, PARTIAL status).

## Part 6 - Knowledge engine
- Project taxonomy T1-T20: MISSING.
- YAML detection signals: MISSING.
- Playbook schema (modules, rules, scenarios, weights, blockers, fixtures): PARTIAL (rule packs + rescue phases cover ideas, not this schema).
- Technology packs: PARTIAL (framework detector + capability catalog).
- Cross-cutting modules: PARTIAL (22 capability areas).
- Reality detectors: PARTIAL.
- Freshness job: MISSING.

## Part 7 - Playbooks for all 20 types: MISSING (no per-type playbooks).

## Part 8 - Outputs
- Engineering report structure (12 sections, verdict): PARTIAL (3 DOCX with many sections, no Health Score/verdict).
- Phase compiler rules + prompt template: PARTIAL (rescue pack phases + control pack prompts).
- Agent context files: EXISTS (control pack: AGENTS.md, STATE.md, DONE.md, WORKFLOW.md, ARCHITECTURE.md, gate.sh + reviewer rubric).
- Generated executable tests: MISSING.
- Phase Tracker loop: MISSING.

## Part 9 - Build plan B0-B20: adapted status in `docs/CONVERSION_PLAN.md`.

## Part 10 - Benchmark and evaluation: MISSING (no seeded-bug benchmark, no scoreboard, no regression gate).

## Part 11 - Risks, limits, maintenance: PARTIAL - documented honestly in SECURITY.md, README and the audit checklist.
