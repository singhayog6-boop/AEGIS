# WORKFLOW.md

## Task selection
Take the next item from `docs/MASTER_IMPROVEMENT_PLAN.md` or the owner's instruction. One task at a time,
one observable result, one named verification. If the task is bigger than 1-2 hours, split it.

## Change scope
- The task names the files it may touch; anything else needs a reason first.
- Read the current code before editing; never assume unseen behaviour.
- Keep the public API stable unless the task is about that contract.

## Review
- The author is never the only judge. A separate session reviews the diff against `AGENTS.md` and `DONE.md`.
- The reviewer outputs PASS/FAIL with file:line; anything without proof is UNVERIFIED, never PASS.

## Retry policy
- Fix one thing at a time, rerun the gate after each change.
- After three failed attempts on one item: stop, record the blocker in `STATE.md`, and report it.
- Never weaken a test or disable a check to make the gate pass.

## Release approval
- `npm run release` creates the versioned ZIP and SHA256SUMS; only the owner approves a release.
- Payments, authentication, personal data, legal sign-off and go-live are human decisions.
