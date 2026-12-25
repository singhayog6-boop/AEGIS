# DECISIONS.md

Lightweight decision records. Format: ID, date, decision, reason, status.

- **D-001** (2026-12-21) The existing Node/Express + React/Vite stack is kept while the
  ProjectDoctor architecture is implemented on it; the spec's Next.js + FastAPI stack is
  mapped to equivalents. Reason: the current stack is built, tested and audited, and
  rewriting it in one step would discard verified work. Status: **proposed - needs the
  owner's confirmation**; if the owner requires the exact stack, this becomes a rewrite plan.
- **D-002** (2026-12-21) `docs/ProjectDoctor-Specification.pdf` is stored unchanged as the
  source of truth; `docs/SPEC_INDEX.md` is a working map, not a verbatim transcription.
  Reason: exact wording is preserved in the PDF, and an index is honest about being an aid.
- **D-003** (2026-12-21) Only features listed in the spec are added; no extra features.
  Reason: owner instruction and spec principle.
- **D-004** (2026-12-21) Every conversion phase must pass lint, unit tests, build and the
  applicable Python suites before it is marked done, and is recorded in
  `docs/FINAL_AUDIT_CHECKLIST.md` with real evidence.
- **D-005** (2026-12-21) Stack traces or findings are never labelled verified without a test.
  Spec principle "verify, never trust" plus the owner's audit rule.
- **D-006** (2026-12-21) Type-detection signals are TypeScript data
  (`server/detect/projectType.ts`) instead of YAML files. Reason: the stack has
  no YAML parser and the spec's intent is "signals are data, not code", which
  the engine honours. Status: recorded deviation; migrate to YAML when a parser
  is justified.
  Spec principle "verify, never trust" plus the owner's audit rule.
