# Pipeline stage verification

Two saved runs of the user's current backend projects were inspected through the local API. Each had 20 indexed files, 35 architecture edges and 25 capability checks. For one run, architecture mapping took 5 ms and issue investigation took 13 ms. The old document stage took about two minutes because it included local model review. The older understanding stage used optional cloud enrichment to decide the full stage status even when the static stack was detected.

The updated stage graph measures static project understanding, local route and business rule review, document generation and final integrity independently. Optional cloud limits are recorded in the details. The local route stage reports processed routes and validated checks. Fast stages display their measured duration without animation delays. A run may still be partial when analysis coverage is incomplete.

A new run checks the archived ZIP against its import SHA-256. The final stage verifies all three report files against recorded sizes and hashes. Synthetic checks altered a stored ZIP and confirmed that the next analysis failed before indexing. The ordinary HTTP, browser, cancellation and recovery workflows also passed. Historical runs continue to display their recorded results. New timings and stage boundaries apply to runs executed by the updated server.

In the synthetic Ollama run, stack detection took 3 ms, local route review took 59,307 ms, three reports took 268 ms to generate, and final file integrity took 6 ms. All ten model checks returned unresolved conclusions. Four validated batches were reused after a restart and retry. See [execution logs](pipeline-evidence.txt).

## Offline activity and timing

The Analysis screen shows per-stage work counts from the server and counts of recorded Gemini calls and accepted outputs for cloud understanding and evidence review. Permission does not establish an active connection. Route tracing shows validated on-device model checks separately. Polling reads the durable run state every 500 ms while the run is active. Multiple fast stages may still appear in a single update. A five-file offline regression completed in 611 ms, recorded eleven stage timings, traced one route, and recorded zero Gemini calls and zero validated on-device model checks. A separate consented run with no key also recorded zero Gemini calls. Both runs stayed partial and generated local reports.

Route tracing and README candidate extraction now finish before prompt generation. Both prompts include a bounded, labeled summary of the saved traces, rule candidates and optional model coverage. DOCX reports retain the complete route review output.
