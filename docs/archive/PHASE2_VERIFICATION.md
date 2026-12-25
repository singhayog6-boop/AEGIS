# AEGIS Phase 2 verification

The Windows build passed local acceptance on 13 December 2026. Live AI remains blocked. Tests used synthetic archives and an isolated SQLite database. The schema migration adds per-run report context and keeps existing application data. Production responds on loopback port 3000.

## Work packages

| Package | Implementation and evidence | Open items |
|---|---|---|
| WP13 • AI qualification | Confirmed the credential-free state and reproduced the API denials for uploads without consent. Reviewed Google's model API, pricing, terms, structured-output and rate-limit documentation. | Gemini API terms require users to be 18 or older. No live qualification, account eligibility test, timing, streaming, alternative provider evaluation or billing changes were performed. |
| WP14 • Engineering intelligence | Added local cross-file import and export comparisons, parameterized route matching and consistency checks that reject invalid findings and capability paths before report generation. Added path evidence for both ends of a named import. | AI-assisted interpretations and independent AI reasoning remain unverified. Method-level API and database flow analysis still have gaps. |
| WP15 • Language analysis | Added Babel and Lezer Python parsing with bounded source length, symbol locations and parser coverage. Tests confirm comment handling, named exports and Python grammar diagnostics. | Type checking the imported project, full semantic resolution, Django includes, Flask blueprints and monorepo alias resolution remain incomplete. |
| WP16 • Capability catalog | Expanded from 13 to 25 controls. Added session invalidation, transactional writes, concurrent updates, replay safety, accessibility, documentation, recovery, abuse prevention, caching, deployment, module boundaries and privacy documentation. Static applicability was tested and candidate profiles are reported. | New pattern-based signals require verification. The catalog does not validate every named profile or framework. |
| WP17 • Prompt quality | Validated complete finding and capability headings instead of relying on length. Included bounded excerpts, correction order, file responsibilities and conditional legal review. Checked all three prompts in the database, DOCX files, browser viewer and clipboard. Compared stored UPR-1.0 against the blueprint. | AI planning quality and receiving-agent outcomes remain unverified. |
| WP18 • Complex reports | Nine fixtures produced 27 DOCX files. Checked project identity, all meaningful paths, prompt coverage and partial status. Opened all three monorepo reports in Word and reviewed the 7, 17 and 6 page layouts. | Visual inspection covers the monorepo sample. Long-report typography and navigation remain open for other fixtures. |
| WP19 • Frontend | Preserved the graphite theme. Added graph layout from dependency edges, visible limits, reduced animation, a more compact pipeline, collapsible prompt viewing and keyboard focus for code excerpts. Compared baseline and updated screenshots. | The headless browser did not apply the native zoom shortcut. CSS zoom in the upload dialog passed. Screen-reader and full accessibility checks remain open. |
| WP20 • Recovery | Interrupted isolated processes during extraction, indexing, mapping, prompt generation and DOCX generation. Four persisted jobs retried and downloaded successfully. Also verified active cancellation, concurrent imports, separate findings for identical projects and historical evidence after regeneration. | AI-generation interruption, provider revocation during live inference and forced interruption within every code path remain unverified. Old reports without saved context still use the legacy fallback. |
| WP21 • Legal readiness | Versioned the DPDP reference data and included candidate collection, storage and deletion paths with source lines. Verified the privacy fixture and checked the official commencement notices. | The records require qualified review of jurisdiction, applicable duties and amendments. The reference catalog updates through code review. |
| WP22 • Performance | Deferred screens and source viewer, bounded the graph and moved inventory pagination into SQLite. Checked the second page of a 321-file inventory. | The full architecture endpoint still returns the snapshot graph. Browser timing and large-network-load measurements are pending. |
| WP23 • Acceptance | Re-ran clean npm install, type check, 27 tests, production build, browser acceptance, report matrix, recovery and loopback startup. Verified source bytes after both analysis and restart. | Overall acceptance remains partial. See the remaining items above. |

## Language coverage

| Input | Verified coverage | Limits |
|---|---|---|
| JavaScript, TypeScript, React and Node | esbuild syntax checks, Babel source structure, literal exports and imports, bounded symbol extraction and local relationship checks | Generated code, runtime routing, full type resolution and dynamic module resolution |
| Python and FastAPI | Lezer grammar and symbols, literal import extraction, candidate API linkage | CPython analysis and runtime behavior |
| Flask and Django | Manifest and selected route conventions | Full registration graphs and dynamically configured endpoints |
| HTML and CSS | Selected static reference relationships and file classification | Browser semantics |
| JSON and configuration | JSON parsing and supported manifest or text checks | General configuration semantics |
| Other formats and over-limit sources | Inventory and recorded coverage limits | Supported grammar and semantic checks vary by format |

## Performance and test results

The production entry JavaScript fell from 1,127.24 kB to 286.49 kB minified, a 74.6% reduction. Its gzip size fell from 332.01 kB to 88.21 kB. Overview loads a separate 437.20 kB chunk. These are build artifact sizes. The 321-file matrix run logged 897 ms of analysis on this machine in one run.

The existing live Windows process held the esbuild executable open during the first clean-install attempt. Closing that process allowed npm ci to pass, after which production restarted over the same storage. The build still reports the React Flow compiler-runtime directive warning. The Google SDK dependency tree still brings in node-domexception. Neither warning caused the build or tested workflow to fail.

The syntax fixture returned all 32 planted defects. The healthy static fixture returned zero confirmed defects. This test set cannot establish a general detection or false-positive rate.

## Sources and evidence

- [Phase 2 execution logs](phase2/evidence.txt)
- [Requirements register](REQUIREMENTS_REGISTER.md)
- [Architecture before](phase2/before/Architecture.png) and [architecture after](phase2/after/Architecture1024.png)
- [Word audit layout](phase2/word/mixed01.png), [Word capability layout](phase2/word/mixed02.png), [Word handbook layout](phase2/word/mixed03.png)
- Google references cover [Gemini API terms](https://ai.google.dev/gemini-api/terms), [model discovery](https://ai.google.dev/api/models), [pricing](https://ai.google.dev/gemini-api/docs/pricing), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) and [structured output](https://ai.google.dev/gemini-api/docs/structured-output).
- India’s official Gazette references cover the [Act commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) and [Rules commencement schedule](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf#page=24).
