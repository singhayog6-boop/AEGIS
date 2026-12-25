# Security policy

AEGIS is a local, loopback-only tool. Report suspected vulnerabilities privately through GitHub's private vulnerability reporting rather than opening a public issue.

## Scope

- Archive handling, path traversal and resource limits
- Authentication, session handling and role enforcement
- Secret redaction and credential storage
- Exposure of project source, snapshots or reports across users

## Supported use

Bind to loopback, do not forward the port, and keep `aegis-data` private. Raw archives and snapshots are unencrypted at rest. On startup the data directory is restricted to the current account (and SYSTEM on Windows); this is filesystem protection, not encryption, so treat any copy of the directory as sensitive. Cloud AI features require explicit per-project consent and transfer source to the selected provider.

## Threat model (attacker classes)

AEGIS is a loopback-only local tool, so most internet-facing attacker classes do not apply unless the operator forwards the port (which is unsupported). Current posture, honestly:

| Attacker | Applies here? | Current defense | Known gap |
| --- | --- | --- | --- |
| Human attacker / stolen session | Only if the port is exposed | Loopback bind, Host/Origin checks, opt-in auth, 8 h sessions, ownership checks, admin audit log | No TLS because there is no network listener by design |
| Credential stuffing / brute force | If login is enabled | Per client+username progressive delay, 15 min lockout after 5 failures, 429 with retry time | No MFA or breached-password check |
| Scraper / spam bots | Only if exposed | Request rate limits, auth required when enabled | No CAPTCHA or WAF (not applicable locally) |
| Payment / card-testing bots | Not applicable | AEGIS has no payment endpoint | - |
| DDoS / resource exhaustion | Only if exposed | Request size limits, archive limits, stage timeouts | No CDN or edge protection |
| Prompt injection via project files | Yes | Untrusted project content is wrapped and labelled; model output is never executed as code | A model could still be influenced; review AI suggestions |
| AI agent acting as a user | Yes, via Ask AI | Authenticated session, role policy, no external agent API | No per-agent quotas |
| AI-assisted social engineering | Marginal | No KYC or support flow exists | - |
| AI-accelerated vulnerability hunting | Yes | Dependabot, npm audit gate, gitleaks, CodeQL workflow | CI actions are not SHA-pinned yet |
| Insider / supply chain | Yes | Lockfile, pinned dependency ranges, audit log | No signed builds or SBOM yet |

## Dependency advisories

A `minimatch` override in `package.json` (`overrides: { "minimatch": "^11.0.8" }`)
resolves the advisories that came through `archiver` -> `readdir-glob`.
`npm audit --omit=dev` reports zero vulnerabilities and the full unit suite and
build pass with the override. CI still fails on any high or critical advisory.

## Reporter expectations

Include the version, operating system, Node version and a minimal reproduction. Please allow time for a fix before public disclosure. GitHub secret scanning with push protection should be enabled on the repository; this is a repository setting, not a file in this tree.
