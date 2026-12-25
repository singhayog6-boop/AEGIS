# AEGIS deep debugging checkpoint

This pass reviewed the existing Windows application from upload through graph construction, findings, project history, report regeneration and downloads. The working app and fixture tests used separate data roots. No live provider call was made.

## Fixes and evidence

| Area | Change | Evidence |
|---|---|---|
| Client and server connections | JavaScript and TypeScript calls use literal HTTP methods from the syntax tree when available. Known method mismatches remain unresolved. Dynamic calls stay inferred. Axios calls are excluded from the server route scan. | Unit test covers a POST against a GET handler and a client-only Axios call. Large fixture tests both a parameterized match and a mismatch. |
| Mixed-language monorepos | Resolve unambiguous local package entries from manifest exports or main. Discover Python modules beside nested service files. Preserve ambiguity for duplicate package names. | Workspace tests and a mixed JavaScript, TypeScript and Python archive. |
| Run isolation | Reject historical retries while another analysis for the same snapshot is active. | The local HTTP workflow exercises historical findings, retry and regeneration. The process interruption suite exercises recovery. |
| Report storage | Generate each replacement set at a fresh location. Publish only after all three pass validation. Reject overlapping regeneration for the same run and keep previous downloads available while replacement files are written. | Concurrent ZIP downloads checked against regeneration in the large fixture. Existing tests check tampered downloads and report persistence. |

## Follow-up audit (14 December 2026)
The department acceptance gate was unsatisfiable because it required a `VERIFIED` status and `NOT_APPLICABLE` applicability that `assessDepartments` never produced. It now checks evidence coverage and marks irrelevant departments explicitly `NOT_APPLICABLE`; offline runs remain `PARTIAL` because no cloud model accepted an understanding pass. Route-review placeholders are labeled `Pending • no model verification` instead of `Suspected` so unvalidated checks are not mistaken for findings. Stage-level debug events (`analysis_stage_completed`, `analysis_stage_failed`, `analysis_run_completed`) now record status, units, evidence, limitation counts and the gate result. Applicable departments are promoted to `VERIFIED` only when an accepted model review validated every source path behind their evidence; without a model they stay `PARTIAL`. See [the updated execution log](debug-evidence.txt).

## Test scope

The near-limit fixture contains 2,809 files, a 2,800-file dependency chain, a workspace package, a Python API, one syntax defect and a method mismatch. It checks the three document downloads, unchanged source bytes, complete file paths in the handbook, prompt coverage, finding evidence and graph relationships. See [the execution logs](debug-evidence.txt) for the measured timings and results.

The default archive cap is 3,000 files, 50 MiB compressed and 150 MiB expanded. The indexing cap defaults to 2 MiB per file, with a lower grammar adapter threshold for detailed structure. Literal module entries and Python links identify static candidates. Computed routing, custom router identifiers, runtime-generated modules, conditional package exports and full compiler semantics still need separate validation. Historical report generations consume local disk space until their project is deleted. Live provider inference is outside this verification.
