# Logic review scope and scoring

The review checks authentication, authorization, validation, money, repeated requests, parallel requests, rollback, webhooks, asynchronous work and caching, and rate limiting. The model receives discovered source references and candidate README rules. It only returns defensive check labels and source citations. Each run has a two-minute model budget. Each request uses a bounded set of short excerpts. Timing, dynamic control flow and unsupported source can leave routes unreviewed. A citation can support a hypothesis. Confirmed static findings require their own evidence. Treat model hypotheses and unresolved checks as Suspected.

The audit begins with findings. The route and README section records model coverage, names files absent from validated route excerpts, and retains pending checks. Overview reports static findings separately from route-review coverage. Repository code is read as data. AEGIS does not execute commands from uploaded files.

JavaScript secret fallback detection enumerates syntax-tree matches and redacts their literal values before report generation. It handles multiple fallback expressions in one file, bracket property access, and plain template strings. An absent result can also mean the structural parser could not inspect the expression or file.

## Blind benchmark

Use tests/score_review.py with independent findings exports and a separate synthetic answer key. Keep the key outside the uploaded archive. Provide one entry per planted defect with id, titleContains, file, firstLine, lastLine and optional critical. The script reports recall, critical recall and unmatched confirmed findings per run. An unmatched finding needs manual adjudication before it counts as a false positive. The rubric remains separate from the model prompt.

Run the same archive at least three times and repeat on a different project. Compare the score to the proposed 80% critical and 70% overall recall targets after reviewing unmatched findings. Do not infer those rates from the synthetic route smoke tests. The private ShopCore answer key was unavailable for this checkpoint. The scoring script reads exported findings. Route checklist hypotheses require separate adjudication before scoring. The three synthetic Ollama runs verified report persistence and structured output. They did not establish detection accuracy.
