# STATE.md

Last updated: 2026-12-20
Current task: none (review backlog)
Branch: no git repository yet - working copy only

## Status legend
planned > in_progress > built > verified > blocked
(`verified` only after the gate passes AND an end-to-end or manual test confirmed the flow)

## Verified this session (see docs/FINAL_AUDIT_CHECKLIST.md, F1-F138)
- Logic brain: evidence graph, cross-file taint, confidence calibration, grouping, baselines,
  SARIF/JSON/CSV exports, rule packs, run comparison, incremental cache, explainability.
- Panels and roles: audit-log viewer, system status, analyst role with a least-privilege route policy.
- Integrations and ops: git import, headless CLI + GitHub Action, issue export, webhook, project export,
  verified data backup, release script, security-scanning CI, threat model, security.txt.
- Review fixes: SSRF bypasses, key validation, 401 resurrection, chat delete, SQL concat and database
  detection, data-root ACL hardening, backup secret stripping, mojibake.

## Last recorded gate
- `npm run lint`: pass · `npm test`: 160 passed (35 files) · `npm run build`: pass
- Python suites: all ten passed at F134; a final rerun after F138 is pending.

## Known issues / blockers
- OpenRouter free-tier pool is shared and rate-limits; board and rescue return an honest 503 with Retry.
- `git` is not installed on this machine, so repository import could not be executed here.
- No browser (Playwright) E2E suite yet; no live Gemini qualification.
- True encryption at rest for the local database is still a design item (ACL hardening and
  backup secret stripping are done).
- CI actions are on major tags, not SHA-pinned; gitleaks-action needs a license for org repos.
- Analyst role has unit-tested policy but no live end-to-end session test.

## Next task
ProjectDoctor conversion (`docs/CONVERSION_PLAN.md`): start with B4 (benchmark + scoring), then B6
(20-type detector), then B1 (LLM layer). Each phase needs the gate and a checklist row with evidence.
Stack mapping is decision D-001 and awaits the owner's confirmation.
