# AEGIS AI — local Windows edition

AEGIS imports a project ZIP, builds an evidence-backed snapshot, and produces three DOCX reports: remediation, engineering capabilities and upgrade, and architecture handover. Analysis is static — source is indexed, never built or executed.

## Quickstart

Requires Node 24.x and npm 11. Use the full install; `tsx` runs the server and is a development dependency, so do not use `--omit=dev`. For contributors: TypeScript 6 is installed as `typescript` for ESLint's compiler API, while TypeScript 7 is installed as `@typescript/native` and provides `tsc`.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open `http://127.0.0.1:3000`. Press Ctrl+C to stop. For development use `npm.cmd run dev`. A static `dist` upload cannot run the API - keep the full source tree.

## Desktop app (Windows)

Run AEGIS as a desktop window (Electron):

```powershell
npm.cmd ci
npm.cmd run desktop:start
```

For development (after a build), you can also use `npm.cmd run desktop`.

## Access and security

The server binds to loopback only and checks Host and Origin headers. Archives are size- and entry-limited. Provider keys entered in the UI are stored only in the local `aegis-data` directory (never in the repository) and are sent only to the provider you selected.

Authentication is **opt-in**. With it disabled, the tool is single-user: any local process that can reach the port acts as the workspace owner. Do not forward the port or expose it through a tunnel. Enable local authentication in Settings to use roles:

| Panel | Role | Access |
| --- | --- | --- |
| Customer · Upload Workspace | `operator` | Uploads projects and manages only projects it owns |
| Partner · Analysis Monitor | `viewer` | Reads analysis and exports; cannot change settings, providers or run state |
| Analyst · Review Workspace | `analyst` | Reads every project, triages findings, manages baselines and regenerates reports; cannot upload, delete or change settings |
| Admin · System Control | `admin` | Manages users, settings, provider keys and inspects all sources |

Keep the entire `aegis-data` directory private. It contains raw ZIPs and snapshots, which are stored unencrypted. Back it up with the server stopped.

Retention: nothing expires automatically. Imported projects stay until an admin deletes them (the project delete removes its runs, snapshots and report files), so keep or delete `aegis-data` yourself. Uploaded source is never sent anywhere except a cloud AI provider you have explicitly authorized for that project.

Backup: `npm.cmd run db:backup` runs an integrity check and writes a consistent copy to `aegis-data/backups/` (override with `AEGIS_BACKUP_DIR`). The saved provider key is deliberately stripped from the backup, so re-enter it after a restore. To restore, stop the server, replace `aegis-data/aegis.sqlite` with the backup, and start again. Snapshot and report files in `aegis-data/` should be copied alongside it. For a full verified copy of everything (database, snapshots, reports, rule packs) use `npm.cmd run data:backup -- --target D:\aegis-backups`: it writes a manifest with each file's SHA-256 and re-hashes the copy before reporting success.

Project rule packs: an operator can store declarative regex rules per project (`aegis-data/rule-packs/`, 200 rules / 256 KB limit). Rule text is data, never executed as code; matches appear as Project Rule Pack findings in the next analysis.

## AI providers

AEGIS supports multiple AI providers (configured in **AI Setup**, not in Settings):

- **FreeLLMAPI (recommended free path):** paste your unified FreeLLMAPI key. AEGIS uses model `auto` (FreeLLMAPI handles model routing/rotation). Default base URL is `https://api.freellmapi.ai/v1` (override with `FREELLMAPI_BASE_URL`).
- **OpenRouter:** enter a key in AI Setup; only models priced at $0 input and $0 output are eligible.
- **Gemini:** direct Gemini connector (key entered in AI Setup).
- **Local Ollama (optional):** used only when you explicitly set `AEGIS_LOCAL_REVIEW_MODEL`; it is never auto-detected or silently selected.

Cloud transfer requires explicit consent per project. Without a connected provider, analysis still completes as `PARTIAL` and deterministic reports are generated. Ask AI, Engineering Board, and Vibe Rescue need a connected AI provider and return a clear error when unavailable - they do not present deterministic output as an AI plan.

## Limitations

- Static analysis cannot prove runtime behaviour. `Not verified` means there is no evidence; `Not applicable` means no action is needed.
- The legal assessment is engineering guidance, **not legal advice**.
- Sending source to a cloud provider means that code is transferred to Gemini or OpenRouter. Do not import confidential code unless that transfer is acceptable.
- Redaction uses patterns and cannot guarantee removal of every secret. Review suspected findings before acting.
- Live provider qualification and browser-driven UI tests are not part of the automated suite.

The original specification in [BLUEPRINT.md](BLUEPRINT.md) was written for a Google AI Studio preview environment; this distribution is a standalone local tool and does not depend on that environment.

## Checks

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Offline Python integration scripts live in `tests/` and run in CI on Linux and Windows. Browser, local-Ollama, live-provider and private-answer-key suites are optional and excluded from CI because they need external services.

Release: `npm.cmd run release` writes `release/AEGIS-Windows-OpenRouter-<version>.zip` and `release/SHA256SUMS` (verify with `Get-FileHash -Algorithm SHA256` or `sha256sum -c SHA256SUMS`).

CI integration: `npm.cmd run analyze -- --path . --out aegis.sarif` runs the offline analysis without the server and writes SARIF (a `.json` output name writes the JSON envelope). `.github/workflows/aegis-self-scan.yml` runs it and uploads the SARIF to GitHub code scanning.

## Documentation

The running verification record is [docs/FINAL_AUDIT_CHECKLIST.md](docs/FINAL_AUDIT_CHECKLIST.md). Historical self-audit material is archived under `docs/archive/`.

## License

MIT — see [LICENSE](LICENSE).
