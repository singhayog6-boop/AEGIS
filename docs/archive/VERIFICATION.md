# Verification record • 13 December 2026

**Disposition — partial local acceptance.** The functional test exercised deterministic analysis. No user project was submitted to a provider. No billing was activated. The supplied blueprint was in the public upload folder. It is now repository documentation outside the production web root.

| Package | Work and evidence | Residual limits |
|---|---|---|
| WP01 | Windows npm failed with ERESOLVE on esbuild 0.25.12 and Vite 8.4.2. Aligned direct esbuild with the resolved 0.28.2, removed bun.lock, added npm lock and Windows startup. Clean install, type check, tests, build and direct server startup passed. | Vite warns about a large client bundle and a compiler-runtime directive. npm reports a transitive deprecation and install script notices. npm.cmd start served the production UI and health endpoint on an isolated database and received SIGINT. |
| WP02 | Strict Host and same-origin checks, no forwarded-host trust, local-only binding, project and request ceilings, Windows filename checks, consent guards, revocation and snapshot-pinned chats. HTTP denials and rate limit tested. | Single local owner. No public authentication, tenant separation or per-account quotas. Cloud grant covers the disclosed Gemini workflow as a whole. |
| WP03 | SQLite foreign keys and integrity checked after restart. Changed global finding keys to include run IDs. Two identical imports kept separate findings after deletion. Retry of a partial run passed. Canceled and interrupted state transitions tested in memory. | No process-kill test during every stage. Earlier runs share some snapshot-derived indexes. Live interruption during a long synchronous parse remains limited. |
| WP04 | Gemini discovery, explicit model restriction, session qualification, structured review, timeouts, cancellation signals, deduplication and cooldown. Credential-free provider endpoint, consent and quote validation tested. | No key or verified free account. Live output, latency, cancellation, usage, retry behavior, revocation during a request and streaming remain unverified. One qualification task cannot establish statistical reliability. No automatic model fallback. Groq and OpenRouter would require separately approved external processing and verified entitlements. Ollama requires a confirmed local service and compatible installed model. Groq remains disabled. OpenRouter is integrated as a manually keyed connector limited to $0-priced text models; live reasoning still needs a qualified account. Ollama needs a confirmed local service and compatible installed model; a local review model was exercised in later integration runs. |
| WP05 | Per-file parsing information and per-language counts in run metrics. Tested React/Node indexing, FastAPI descriptor detection, Python imports and a 2,500-node graph. | Graph fixture tests resolution only. Large full-document generation and mixed monorepos remain unverified. |
| WP06 | Clamped source ranges, filtered evidence, reduced confidence for pattern and size heuristics, included dynamic imports and framework route exclusions. Tests cover a syntax defect, broken full stack, environment references and duplicate logic. | Patterns can miss defects and do not prove reachability, exploitability, state correctness or runtime API compatibility. Full rule precision and recall remain open. |
| WP07 | Added performance, privacy and observability reviews, checked existing paths and surfaced uncertainty when samples are incomplete. Static site exclusions tested. | Catalog is incomplete. Library signals and proposed integrations need manual confirmation. |
| WP08 | Updated Indian commencement references, marked uncertainty and included candidate paths alongside conditional guidance. | Offline reference snapshot only. No automatic legal updates, full jurisdiction mapping or legal certification. Obtain qualified review. |
| WP09 | Removed path inventory cutoff. Compared the exact stored UPR-1.0 string with the blueprint and checked full prompt content in downloaded XML ignoring whitespace. | AI recommendations are hypotheses. Quote matching does not prove the interpretation. |
| WP10 | Checked full prompts, heading numbers, project identity, file presence, package structure and report hashes. Deliberate file changes blocked single and bulk downloads. Regeneration and restart passed. Word contact sheets in docs/layout show 9, 13 and 6 pages for an OrchidFixture sample. | Contact sheets are a layout check on one sample, not a readability guarantee for every table or project. Handbook uses compact entries for large inventories. |
| WP11 | Kept React Flow. Retired the optional Three.js view because it consumed the same evidence through a separate renderer. Isolated project response state and removed external fonts. Chrome exercised ten screens with keyboard navigation at four widths, upload and ZIP download. | Page-level overflow and runtime errors tested. 125% CSS zoom tested in upload only. Native browser zoom, screen readers and every interactive control remain unverified. |
| WP12 | 42 Vitest cases and synthetic HTTP/browser workflow passed. See evidence.txt. | No live Gemini acceptance. Completion of all blueprint requirements is not claimed. |

## Analysis boundaries

| Inputs | Classification and detection | Parsing and symbols | Relationships and checks |
|---|---|---|---|
| JS, TS, JSX, TSX and supported module extensions | File and package rules, React and Node indicators | esbuild syntax diagnostics, pattern-based symbols | Static paths, literal dynamic imports, inferred aliases, selected API and security checks |
| JSON | Manifest and configuration classification | JSON parse, no language type analysis | Declared dependencies and scripts |
| Python | File classification and manifest indicators | Heuristic functions and imports, no Python compiler | Candidate local modules and route patterns |
| HTML and CSS | Asset and style classification | Structural pattern scans | Selected references and stylesheet links |
| Other text | Manifest or extension where recognized | Generic markers | No claim of compiler, semantic or comprehensive security analysis |
| Excluded files | Inventory and reason | None | No analysis inferred |

## Chart scope

Overview uses the selected run and its snapshot. CH01–03 group findings by severity, category and confidence. CH04 counts meaningful files by category. CH05 groups detected technologies by family. CH06 counts all capability statuses. CH07 groups partial, missing and defective capabilities by priority. CH08 compares indexed and excluded files using all inventory entries as denominator. CH09 groups findings by first affected file layer. CH10 displays up to ten run-matched latencies from the latest 50 global provider events. It can omit older events. CH11 groups report records by status. CH12 shows snapshot relationships. Counts are records, not quality scores. A partial run cannot establish absence of defects.

## References checked

Google documents [model listing](https://ai.google.dev/api/models), [model-specific prices](https://ai.google.dev/gemini-api/docs/pricing) and [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits). No account entitlement was inferred.

India’s [commencement notification G.S.R. 843(E)](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) and [2025 Rules, rule 1](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf#page=24) phase in requirements. The cited schedule places sections 4 and 5, much of section 6 and rule 3 in the 18-month group. Confirm further amendments and the applicable processing basis before deployment.

