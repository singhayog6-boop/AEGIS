# ASSUMPTIONS.md

Unresolved or default choices. Each line needs an owner decision; nothing here is a verified fact.

| # | Assumption / choice | Default taken | Owner | Status |
| --- | --- | --- | --- | --- |
| 1 | Software license | MIT, "AEGIS contributors" | Owner | Open - final name and holder not decided |
| 2 | Public product name | `AEGIS` in the UI | Owner | Open - `aegis-ai` is taken on npm |
| 3 | Jurisdiction | India (Ambikapur, Chhattisgarh) | Owner | Confirmed by owner, not legally reviewed |
| 4 | Retention schedule | Nothing expires automatically | Owner | Open - a retention policy is required for a hosted service |
| 5 | Hosted service or local-only | Local-only tool | Owner | Open - if hosted, the operator needs their own privacy notice and terms |
| 6 | Cloud AI providers | OpenRouter free models only ($0/$0), Gemini as an alternative | Owner | Implemented; paid fallback does not exist |
| 7 | Local model | Only with `AEGIS_LOCAL_REVIEW_MODEL` | Owner | Implemented, never auto-detected |
| 8 | OS/test env vars (`USERNAME`, `LOCALAPPDATA`, `VITEST`, ...) | Not listed in `.env.example` because they are not app configuration | Owner | Decision recorded; the scanner treats them as built-ins |
| 9 | Python suites in CI | Offline suites only; browser, local-Ollama, live-provider and private-key suites excluded | Owner | Documented in `README.md` |
| 10 | Backup contents | Database backup strips the saved provider key; full data backup includes the whole data root | Owner | Documented in `README.md` |
| 11 | Encryption at rest | Not implemented; data-root ACL restriction only | Owner | Open - design item |
| 12 | CI action pinning | Major tags, not SHA-pinned | Owner | Open - repository-side step |
