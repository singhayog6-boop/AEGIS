# PRD: AEGIS - local engineering intelligence

## Goal
Give a developer or auditor a defensible engineering assessment of a codebase: what exists, what is
broken, what is missing, and what to do next - with every claim traceable to evidence.

## Users and roles
| User | Role | Main job |
| --- | --- | --- |
| Customer / uploader | `operator` | Import a project, watch the run, download reports; sees own projects |
| Partner / monitor | `viewer` | Read runs, findings and exports across projects |
| Analyst / reviewer | `analyst` | Triage findings, manage baselines, regenerate reports |
| Administrator | `admin` | Users, settings, provider keys, deletion, system console |
| Local single user | no auth | Everything, when auth is disabled (loopback only) |

## Journeys
1. Import a ZIP (or git URL) -> run analysis -> read Overview/Issues/Gaps -> download 3 DOCX reports + SARIF/JSON/CSV.
2. Ask AI about the project (cloud, with consent) or query saved project data (local).
3. Review a run: evidence graph, confidence factors, groups, baseline dispositions, compare with the previous run.
4. Admin: manage users, providers, storage, audit log and exports; back up data.

## Goals and acceptance criteria
- Every finding cites file and line and has evidence IDs; `Not verified` is used instead of guessing.
- AI is never faked: without a provider the run is PARTIAL and says so; board and rescue require AI.
- Loopback only, opt-in auth with enforced roles, no source sent without per-project consent.
- Deterministic reports always generate; the full test suite and build pass.

## Non-goals
- No cloud hosting, no multi-tenant SaaS, no payments, no automatic code changes to the analyzed project.
- Legal assessments are engineering guidance, not legal advice.

## Out of scope for now
OIDC/SSO, Windows installer, browser E2E suite, encryption at rest of the local database.

## Open questions
See `ASSUMPTIONS.md`.
