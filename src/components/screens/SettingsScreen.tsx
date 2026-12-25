import { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  Moon,
  Server,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  SystemSettingsRecord,
} from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

interface Props {
  onThemeChange: (theme: 'dark' | 'light') => void;
  onSignedOut?: () => void;
}

export function SettingsScreen({ onThemeChange, onSignedOut }: Props) {
  const [settings, setSettings] = useState<SystemSettingsRecord | null>(null);
  const [diagnostics, setDiagnostics] = useState<{
    storageMode: string;
    dbFileSizeBytes: number;
    projectsCount: number;
    snapshotsCount: number;
    reportsCount: number;
    nodeVersion: string;
    uptimeSeconds: number;
    memoryRssMb: number;
  } | null>(null);
  const [storage, setStorage] = useState<{
    root: string;
    directories: Array<{ name: string; path: string; bytes: number; files: number }>;
    uploadsTempStale: { count: number; bytes: number; files: string[] };
    orphanSnapshots: string[];
    orphanReports: string[];
    missingEntries: string[];
  } | null>(null);
  const [cleaningStorage, setCleaningStorage] = useState(false);
  const [auditEntries, setAuditEntries] = useState<
    Array<{ id: string; actorName: string | null; actorId: string | null; action: string; target: string; createdAt: string }>
  >([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [system, setSystem] = useState<{
    version: string;
    nodeVersion: string;
    uptimeSeconds: number;
    memoryRssMb: number;
    port: number;
    production: boolean;
    databaseFileBytes: number;
    runsByStatus: Record<string, number>;
    activeStages: number;
    recentFailures: Array<{ id: string; projectId: string; status: string; errorMessage: string | null; completedAt: string | null }>;
  } | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    enabled: boolean;
    hasUsers: boolean;
    user: { id: string; username: string; role: string } | null;
    rolePanels?: Record<string, { name: string; description: string }>;
    users: Array<{ id: string; username: string; role: string }>;
  } | null>(null);
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'viewer' });
  const [authError, setAuthError] = useState('');
  const [usage, setUsage] = useState<
    Array<{
      id: string;
      responsibility: string;
      model: string;
      latencyMs: number;
      promptTokens: number | null;
      outputTokens: number | null;
      success: boolean;
      errorMessage: string | null;
      createdAt: string;
    }>
  >([]);



  async function loadAll() {
    try {
      const [setRes, useRes, storageRes, systemRes] = await Promise.all([
        api.getSettings(),
        api.getProviderUsage(),
        api.getStorageReport(),
        api.getSystemStatus(),
      ]);
      setSettings(setRes.settings);
      setDiagnostics(setRes.diagnostics);
      setUsage(useRes.usage);
      setStorage(storageRes);
      setSystem(systemRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load settings');
    }
  }

  useEffect(() => {
    void loadAll();
    void api.getAuthStatus().then(setAuthStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (authStatus?.user?.role !== 'admin') return;
    void api.getAuditLog(20).then((res) => setAuditEntries(res.entries)).catch(() => {});
    void api.getWebhook().then((res) => setWebhookUrl(res.webhook.url ?? '')).catch(() => {});
  }, [authStatus]);

  async function saveWebhook() {
    try {
      const res = await api.setWebhook(webhookUrl.trim() || null);
      setWebhookUrl(res.webhook.url ?? '');
      toast.success(res.webhook.configured ? 'Completion webhook saved.' : 'Completion webhook removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the webhook.');
    }
  }

  async function refreshAuth() {
    try { setAuthStatus(await api.getAuthStatus()); } catch { /* keep previous state */ }
  }

  async function cleanUploads() {
    setCleaningStorage(true);
    try {
      const result = await api.cleanUploadsTemp();
      toast.success(result.deleted.length
        ? `Deleted ${result.deleted.length} stale upload file(s), ${(result.bytes / 1024).toFixed(1)} KB.`
        : 'No stale upload files to delete.');
      setStorage(await api.getStorageReport());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cleanup failed.');
    } finally { setCleaningStorage(false); }
  }

  async function handleCreateUser() {
    setAuthError('');
    try {
      await api.createUser(newUser.username, newUser.password, newUser.role as 'admin' | 'operator' | 'viewer' | 'analyst');
      setNewUser({ username: '', password: '', role: 'viewer' });
      toast.success('Local user created.');
      void refreshAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not create user.');
    }
  }

  async function handleToggleAuth(enabled: boolean) {
    try {
      await api.setAuthEnabled(enabled);
      toast.success(enabled ? 'Local login enabled.' : 'Local login disabled.');
      void refreshAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not change login setting.');
    }
  }

  async function handleSignOut() {
    await api.logout().catch(() => {});
    localStorage.removeItem('aegis_token');
    onSignedOut?.();
  }


  async function handleSaveSettings(patch: Partial<SystemSettingsRecord>) {
    if (!settings) return;
    try {
      const res = await api.updateSettings(patch);
      setSettings(res.settings);
      if (patch.theme) onThemeChange(patch.theme);
      toast.success('System preferences saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save settings');
    }
  }

  return (
    <div className="h-full w-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold text-[var(--aegis-text)]">
          AI Provider & System Settings
        </h1>
        <p className="mt-0.5 text-xs text-[var(--aegis-text-secondary)]">
          Server-side Gemini integration status, model approval, archive intake bounds, and SQLite storage diagnostics.
        </p>
      </div>

      <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5 space-y-2">
        <div className="flex items-center gap-2.5">
          <Server className="h-4 w-4 text-[var(--aegis-accent)]" />
          <h2 className="text-sm font-semibold text-[var(--aegis-text)]">AI providers</h2>
        </div>
        <p className="text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
          Provider keys and connections are managed in <span className="font-semibold text-[var(--aegis-text)]">AI Setup</span>. Settings now contains system/access/storage controls only.
        </p>
      </section>

      {/* Local access and roles */}
      {authStatus && (
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--aegis-text)]">Local access & roles</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--aegis-text-secondary)]">
            <span>Local login: <strong className="text-[var(--aegis-text)]">{authStatus.enabled ? 'Enabled' : 'Disabled'}</strong></span>
            {authStatus.user && (
              <span>
                Signed in as <strong className="text-[var(--aegis-text)]">{authStatus.user.username}</strong>
                {' · '}{authStatus.rolePanels?.[authStatus.user.role]?.name || authStatus.user.role}
              </span>
            )}
            {authStatus.enabled && (
              <button type="button" onClick={handleSignOut} className="rounded-md border border-[var(--aegis-border)] px-2 py-1 hover:bg-[var(--aegis-elevated)]">Sign out</button>
            )}
          </div>
          {authStatus.user?.role === 'admin' && (
            <>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => handleToggleAuth(!authStatus.enabled)} className="rounded-md border border-[var(--aegis-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--aegis-elevated)]">
                  {authStatus.enabled ? 'Disable local login' : 'Enable local login'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <input value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} placeholder="Username" className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs" />
                <input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="Password (10+ chars)" className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs" />
                <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs">
                  <option value="viewer">Partner · Analysis Monitor — read only</option>
                  <option value="operator">Customer · Upload Workspace — own projects</option>
                  <option value="analyst">Analyst · Review Workspace — triage & reports</option>
                  <option value="admin">Admin · System Control — full control</option>
                </select>
                <button type="button" onClick={handleCreateUser} className="rounded-md bg-[var(--aegis-accent)] px-3 py-2 text-xs font-semibold text-[#101216]">Create user</button>
              </div>
              {authError && <div className="text-xs text-[var(--aegis-critical)]">{authError}</div>}
              <div className="space-y-1.5">
                {authStatus.users.map((user) => (
                  <div key={user.id} className="flex items-center justify-between rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 py-2 text-xs">
                    <span className="text-[var(--aegis-text)]">{user.username} <span className="text-[var(--aegis-text-secondary)]">· {user.role}</span></span>
                    {user.id !== authStatus.user?.id && (
                      <button
                        type="button"
                        onClick={async () => { await api.deleteUser(user.id).catch(() => {}); void refreshAuth(); }}
                        className="text-[var(--aegis-critical)] hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[var(--aegis-text)]">Audit log</h3>
                  <button
                    type="button"
                    onClick={() => { void api.getAuditLog(20).then((res) => setAuditEntries(res.entries)).catch(() => {}); }}
                    className="rounded-md border border-[var(--aegis-border)] px-2 py-1 text-xs hover:bg-[var(--aegis-elevated)]"
                  >
                    Refresh
                  </button>
                </div>
                {auditEntries.length === 0 ? (
                  <div className="text-xs text-[var(--aegis-text-secondary)]">No audit entries recorded yet.</div>
                ) : (
                  auditEntries.map((entry) => (
                    <div key={entry.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[var(--aegis-text)]">{entry.action}</span>
                        <span className="text-[10px] text-[var(--aegis-text-secondary)]">{new Date(entry.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="text-[var(--aegis-text-secondary)]">
                        {entry.actorName ?? entry.actorId ?? 'anonymous'} · {entry.target}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--aegis-text)]">Completion webhook</h3>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={webhookUrl}
                    onChange={(event) => setWebhookUrl(event.target.value)}
                    placeholder="https://hooks.slack.com/services/..."
                    aria-label="Completion webhook URL"
                    className="h-8 min-w-[260px] flex-1 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 text-xs"
                  />
                  <button type="button" onClick={() => void saveWebhook()} className="rounded-md border border-[var(--aegis-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--aegis-elevated)]">Save</button>
                  <button type="button" onClick={() => { setWebhookUrl(''); void api.setWebhook(null).then(() => toast.success('Completion webhook removed.')).catch(() => {}); }} className="rounded-md border border-[var(--aegis-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--aegis-elevated)]">Remove</button>
                </div>
                <div className="text-[11px] text-[var(--aegis-text-secondary)]">
                  One compact message per finished run. Delivery failures are logged and never fail the run.
                </div>
              </div>
            </>
          )}
          <p className="text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
            Roles: Viewer can read analysis results. Operator can upload projects and run analysis. Admin can manage users, settings and delete projects. Deletions are recorded in the local audit log.
          </p>
        </section>
      )}

      {/* Preferences & Analysis Limits */}
      {settings && (
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[var(--aegis-info)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">
              Analysis Policy & Workspace Preferences
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
            <div>
              <label htmlFor="pref-model" className="block font-medium text-[var(--aegis-text)]">
                Server-approved model
              </label>
              <div className="mt-2 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 py-2 text-[var(--aegis-text-secondary)]">
                Managed in AI Setup (active provider/model).
              </div>
            </div>

            <div>
              <span className="block font-medium text-[var(--aegis-text)]">Workspace Theme</span>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveSettings({ theme: 'dark' })}
                  className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium ${
                    settings.theme === 'dark'
                      ? 'border-[var(--aegis-accent)] bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
                      : 'border-[var(--aegis-border)] bg-[var(--aegis-bg)] text-[var(--aegis-text-secondary)]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Observatory Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveSettings({ theme: 'light' })}
                  className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium ${
                    settings.theme === 'light'
                      ? 'border-[var(--aegis-accent)] bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
                      : 'border-[var(--aegis-border)] bg-[var(--aegis-bg)] text-[var(--aegis-text-secondary)]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Daylight Contrast</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="pref-filesize" className="block font-medium text-[var(--aegis-text)]">
                Single File Indexing Limit (KB)
              </label>
              <input
                id="pref-filesize"
                type="number"
                min={64}
                max={2048}
                value={settings.maxFileSizeKb}
                onChange={(e) =>
                  setSettings({ ...settings, maxFileSizeKb: Number(e.target.value) || 2048 })
                }
                onBlur={() =>
                  void handleSaveSettings({ maxFileSizeKb: settings.maxFileSizeKb })
                }
                className="mt-1.5 h-9 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 text-xs text-[var(--aegis-text)] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-maxfiles" className="block font-medium text-[var(--aegis-text)]">
                Max Archive Entries
              </label>
              <input
                id="pref-maxfiles"
                type="number"
                min={50}
                max={3000}
                value={settings.maxFilesPerArchive}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxFilesPerArchive: Number(e.target.value) || 3000,
                  })
                }
                onBlur={() =>
                  void handleSaveSettings({
                    maxFilesPerArchive: settings.maxFilesPerArchive,
                  })
                }
                className="mt-1.5 h-9 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 text-xs text-[var(--aegis-text)] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked disabled
                className="accent-[var(--aegis-accent)]"
              />
              <span>Enforce secret & credential redaction in reports and prompts</span>
            </label>

            <p>Cloud consent is off by default and applies to one import.</p>
          </div>
        </section>
      )}

      {/* Storage & Runtime Diagnostics */}
      {diagnostics && (
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">
              Storage & Runtime Diagnostics
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4 tabular-nums">
            <DiagBox label="Database Engine" value={diagnostics.storageMode} />
            <DiagBox
              label="DB File Size"
              value={`${(diagnostics.dbFileSizeBytes / 1024).toFixed(1)} KB`}
            />
            <DiagBox
              label="Records"
              value={`${diagnostics.projectsCount} projects · ${diagnostics.snapshotsCount} snapshots · ${diagnostics.reportsCount} docs`}
            />
            <DiagBox
              label="Node Runtime"
              value={`${diagnostics.nodeVersion} · ${diagnostics.memoryRssMb} MB RSS`}
            />
          </div>

          {system && (
            <>
              <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4 tabular-nums">
                <DiagBox label="Application" value={`${system.version} · ${system.production ? 'production' : 'development'} · port ${system.port}`} />
                <DiagBox label="Run Queue" value={Object.entries(system.runsByStatus).map(([state, count]) => `${state}: ${count}`).join(' · ') || 'No runs yet'} />
                <DiagBox label="Active Stages" value={String(system.activeStages)} />
                <DiagBox label="Uptime" value={`${Math.floor(system.uptimeSeconds / 60)} min · ${system.memoryRssMb} MB`} />
              </div>
              {system.recentFailures.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--aegis-text)]">Recent failed runs</div>
                  {system.recentFailures.map((failure) => (
                    <div key={failure.id} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 py-2 text-xs">
                      <div className="font-mono text-[11px] text-[var(--aegis-text)]">{failure.id} · {failure.status}</div>
                      <div className="text-[var(--aegis-text-secondary)]">{failure.errorMessage || 'No error message recorded.'}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* File storage: sizes, orphans, stale uploads */}
      {storage && (
        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">File Storage</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4 tabular-nums">
            {storage.directories.map((d) => (
              <DiagBox key={d.name} label={d.name} value={`${(d.bytes / 1024).toFixed(1)} KB · ${d.files} files`} />
            ))}
          </div>
          <div className="text-[11px] text-[var(--aegis-text-secondary)]">
            Unreferenced entries: {storage.orphanSnapshots.length} snapshot dir(s), {storage.orphanReports.length} report dir(s).
            They are listed for review and never deleted automatically.
            {storage.missingEntries.length > 0 && ` ${storage.missingEntries.length} database row(s) point to files that are missing on disk.`}
            {storage.uploadsTempStale.count > 0 && ` ${storage.uploadsTempStale.count} stale upload file(s) (${(storage.uploadsTempStale.bytes / 1024).toFixed(1)} KB) older than an hour can be removed.`}
          </div>
          {(storage.orphanSnapshots.length > 0 || storage.orphanReports.length > 0) && (
            <details className="text-[11px] text-[var(--aegis-text-secondary)]">
              <summary className="cursor-pointer">Show unreferenced entries</summary>
              <ul className="mt-1 space-y-0.5 font-mono">
                {[...storage.orphanSnapshots, ...storage.orphanReports].slice(0, 12).map((name) => <li key={name}>{name}</li>)}
              </ul>
            </details>
          )}
          <button
            type="button"
            disabled={cleaningStorage || storage.uploadsTempStale.count === 0}
            onClick={cleanUploads}
            className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-elevated)] px-3 py-1.5 text-xs text-[var(--aegis-text)] hover:border-[var(--aegis-accent)] disabled:opacity-50"
          >
            {cleaningStorage ? 'Cleaning…' : 'Clean stale uploads'}
          </button>
        </section>
      )}

      {/* Model Usage Audit Log */}
      <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <Activity className="h-4 w-4 text-[var(--aegis-info)]" />
          <h2 className="text-sm font-semibold text-[var(--aegis-text)]">
            AI call history
          </h2>
        </div>

        <p className="text-xs text-[var(--aegis-text-secondary)]">
          Saved calls from connection tests, analysis runs and Ask AI. Entries remain visible after the connection goes offline.
        </p>
        {usage.length === 0 ? (
          <div className="text-xs text-[var(--aegis-text-secondary)]">
            No AI calls recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--aegis-border)] text-[var(--aegis-text-secondary)]">
                  <th className="py-2 pr-3 font-medium">Responsibility</th>
                  <th className="py-2 pr-3 font-medium">Model</th>
                  <th className="py-2 pr-3 font-medium">Latency</th>
                  <th className="py-2 pr-3 font-medium">Tokens (In/Out)</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--aegis-border)] tabular-nums">
                {usage.slice(0, 15).map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 font-mono text-[11px]">{row.responsibility.replaceAll('_', ' ')}</td>
                    <td className="py-2 pr-3">{row.model}</td>
                    <td className="py-2 pr-3">{row.latencyMs} ms</td>
                    <td className="py-2 pr-3">
                      {row.promptTokens ?? '—'} / {row.outputTokens ?? '—'}
                    </td>
                    <td
                      className={`py-2 pr-3 font-medium ${
                        row.success ? 'text-[var(--aegis-accent)]' : 'text-[var(--aegis-critical)]'
                      }`}
                    >
                      {row.success ? 'Success' : row.errorMessage || 'Failed'}
                    </td>
                    <td className="py-2 text-[var(--aegis-text-secondary)]">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function DiagBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3">
      <div className="text-[11px] text-[var(--aegis-text-secondary)]">{label}</div>
      <div className="mt-1 font-medium text-[var(--aegis-text)]">{value}</div>
    </div>
  );
}
