# Engineering department acceptance gate

The saved analysis includes all 22 requested areas. Each row records applicability, the analysis performed, source references, linked existing defects, observed implementation, missing and incomplete capabilities, grounded recommendations and verification limits. Reports and Overview reuse the saved run record. Historical runs without a matrix retain their original status and records.

An unknown department remains visible. A recommendation appears in the matrix when a capability gap has an indexed file to extend. The report retains the gap when an implementation target cannot be established. Existing findings preserve their original confidence. Matrix inclusion does not establish correctness or certify legal or security readiness.

The gate requires evidence coverage for each applicable department and a documented reason for any inapplicable department. An applicable department is `PARTIAL` from static evidence alone, `MODEL_REVIEWED` when an accepted model review assessed all of its source paths without supporting citations, and `VERIFIED` only when that review cited evidence for every path. There is no runtime execution path, so an offline run remains partial. This is deliberately conservative. It does not infer production behavior, sector requirements, verified role enforcement, or complete business logic from source patterns.

Five fixtures exercised the matrix, including static content, a custom service, hybrid UI/API, a disconnected checkout and an undocumented tool. Tested the gate, file/line bounds, implementation target paths, browser display, the department section in Report 02 and restart persistence. See department-evidence.txt. The running app process was preserved.
