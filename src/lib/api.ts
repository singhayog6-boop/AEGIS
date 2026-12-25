import type {ProductAssessment} from '../../server/analysis/productIntelligence.ts';
import type { EngineeringBoard } from '../../shared/engineeringBoard.ts';
import type {
  AnalysisRunRecord,
  BaselineEntry,
  ConversationRecord,
  DependencyEdgeRecord,
  EngineeringCapabilityRecord,
  EvidenceRecord,
  FileIntelligenceRecord,
  FindingRecord,
  GeneratedPromptRecord,
  ImportedFileRecord,
  LegalAssessmentRecord,
  MessageRecord,
  OpenRouterStatusRecord,
  FreeLlmApiStatusRecord,
  ProjectSummary,
  ProviderStatusRecord,
  ReportRecord,
  SnapshotRecord,
  SystemSettingsRecord,
  TechDetectionRecord,
} from '../../shared/contracts.ts';

const REQUEST_TIMEOUT_MS = 30_000;

// One request path for every screen: token header, timeout, uniform error
// parsing, session-expiry signal and Retry-After for rate limits.
async function requestJson<T>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const { timeoutMs, signal: callerSignal, ...rest } = init ?? {};
  const token = localStorage.getItem('aegis_token');
  const headers = new Headers(rest.headers);
  if (token) headers.set('x-aegis-token', token);

  const controller = new AbortController();
  // A caller that brings its own signal (long AI calls) keeps control of the
  // deadline unless it asks for an explicit timeout.
  const timer = !callerSignal || timeoutMs !== undefined
    ? setTimeout(() => controller.abort(), timeoutMs ?? REQUEST_TIMEOUT_MS)
    : undefined;
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const res = await fetch(url, { ...rest, headers, signal: controller.signal });
    const text = await res.text();
    let data!: unknown;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Unexpected non-JSON response from ${url}`);
    }
    if (!res.ok) {
      if (res.status === 401) {
        const hadToken = Boolean(localStorage.getItem('aegis_token'));
        localStorage.removeItem('aegis_token');
        if (hadToken) window.dispatchEvent(new Event('aegis:unauthorized'));
      }
      const errObj = data as { error?: string };
      const retryAfter = res.headers.get('retry-after');
      const suffix = res.status === 429 && retryAfter ? ` Try again in ${retryAfter}s.` : '';
      throw new Error((errObj.error || `Request failed with status ${res.status}`) + suffix);
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. Check that the local AEGIS server is running, then retry.', { cause: err });
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const api = {
  getAuthStatus(): Promise<{
    enabled: boolean;
    hasUsers: boolean;
    user: { id: string; username: string; role: 'admin' | 'operator' | 'viewer' | 'analyst' } | null;
    rolePanels?: Record<string, { name: string; description: string }>;
    users: Array<{ id: string; username: string; role: 'admin' | 'operator' | 'viewer' | 'analyst' }>;
  }> {
    return requestJson('/api/auth/status');
  },

  setupAuth(username: string, password: string): Promise<{ created: boolean; username: string }> {
    return requestJson('/api/auth/setup', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  },

  login(username: string, password: string): Promise<{
    token: string;
    user: { id: string; username: string; role: 'admin' | 'operator' | 'viewer' | 'analyst' };
  }> {
    return requestJson('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson('/api/auth/logout', { method: 'POST' });
  },

  createUser(username: string, password: string, role: 'admin' | 'operator' | 'viewer' | 'analyst'): Promise<{ user: { id: string; username: string; role: string } }> {
    return requestJson('/api/auth/users', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, role }),
    });
  },

  deleteUser(userId: string): Promise<void> {
    return requestJson(`/api/auth/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
  },

  setAuthEnabled(enabled: boolean): Promise<{ enabled: boolean }> {
    return requestJson(enabled ? '/api/auth/enable' : '/api/auth/disable', { method: 'POST' });
  },

  listProjects(search = '', sort = 'updated_desc'): Promise<{ projects: ProjectSummary[] }> {
    const q = new URLSearchParams({ search, sort });
    return requestJson(`/api/projects?${q.toString()}`);
  },

  importProjectZip(
    formData: FormData,
    onProgress: (percent: number) => void,
  ): Promise<{ projectId: string; snapshotId: string; run: AnalysisRunRecord }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/projects/import');
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.error || `Import failed (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Import failed with status ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during archive upload.'));
      xhr.send(formData);
    });
  },

  getProjectDetail(projectId: string): Promise<{
    project: {
      id: string;
      name: string;
      originalFilename: string;
      archiveSizeBytes: number;
      fingerprintSha256: string;
      cloudAiAuthorized: boolean;
      createdAt: string;
      updatedAt: string;
    };
    snapshots: Array<SnapshotRecord & { detectedStack: string[]; technologies: TechDetectionRecord[] }>;
    runs: AnalysisRunRecord[];
  }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}`);
  },

  deleteProject(projectId: string): Promise<{ deleted: boolean }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
  },

  startAnalysis(projectId: string, cloudAiAuthorized?: boolean): Promise<{ run: AnalysisRunRecord }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/analyses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cloudAiAuthorized }),
    });
  },

  getAnalysisRun(runId: string): Promise<{ run: AnalysisRunRecord }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}`);
  },

  cancelAnalysisRun(runId: string): Promise<{ run: AnalysisRunRecord }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/cancel`, { method: 'POST' });
  },

  retryAnalysisRun(runId: string): Promise<{ run: AnalysisRunRecord }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/retry`, { method: 'POST' });
  },

  getSnapshotFiles(
    snapshotId: string,
    opts?: { page?: number; pageSize?: number; includeExcluded?: boolean; category?: string; search?: string },
  ): Promise<{
    items: ImportedFileRecord[];
    total: number;
    page: number;
    pageSize: number;
    excludedCount: number;
    meaningfulCount: number;
    fileIntel: FileIntelligenceRecord[];
  }> {
    const q = new URLSearchParams({
      page: String(opts?.page ?? 1),
      pageSize: String(opts?.pageSize ?? 500),
      includeExcluded: String(opts?.includeExcluded ?? true),
      category: opts?.category ?? 'ALL',
      search: opts?.search ?? '',
    });
    return requestJson(`/api/snapshots/${encodeURIComponent(snapshotId)}/files?${q.toString()}`);
  },

  getSourceFile(
    snapshotId: string,
    filePath: string,
  ): Promise<{
    relativePath: string;
    language: string;
    lineCount?: number;
    sizeBytes?: number;
    excluded: boolean;
    exclusionReason?: string;
    content: string;
    hasSecretsRedacted: boolean;
    intel?: FileIntelligenceRecord | null;
  }> {
    const q = new URLSearchParams({ path: filePath });
    return requestJson(`/api/snapshots/${encodeURIComponent(snapshotId)}/source?${q.toString()}`);
  },

  getArchitecture(snapshotId: string, runId?: string): Promise<{
    files: ImportedFileRecord[];
    fileIntel: FileIntelligenceRecord[];
    edges: DependencyEdgeRecord[];
    snapshot?: SnapshotRecord & {technologies: TechDetectionRecord[]};
  }> {
    return requestJson(`/api/snapshots/${encodeURIComponent(snapshotId)}/architecture${runId?'?runId='+encodeURIComponent(runId):''}`);
  },

  getProduct(runId:string):Promise<{product:ProductAssessment|null}>{
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/product`);
  },

  getRescuePlaybook(runId: string): Promise<{ report: import('../../shared/rescuePlaybook.ts').RescueReport }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 95_000);
    return requestJson<{ report: import('../../shared/rescuePlaybook.ts').RescueReport }>(`/api/analyses/${encodeURIComponent(runId)}/rescue`, { signal: controller.signal })
      .finally(() => clearTimeout(timer));
  },

  getEngineeringBoard(runId: string): Promise<{ board: EngineeringBoard }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 95_000);
    return requestJson<{ board: EngineeringBoard }>(`/api/analyses/${encodeURIComponent(runId)}/board`, { signal: controller.signal })
      .finally(() => clearTimeout(timer));
  },

  getVibeGuide(runId: string): Promise<{
    browser: { tested: boolean; entry: string | null; pages: Array<{ path: string; status: number; title: string; hasContent: boolean }>; brokenLinks: string[]; note: string } | null;
    routeReview: {
      state: string;
      modelDiagnostic: string | null;
      coverage: Record<string, number | string[] | undefined> | null;
      routes: Array<{ label: string; outcome: string; checks: string[] }>;
      ruleCount: number;
    } | null;
    purpose: string | null;
    intendedUsers: string | null;
    coverageNotes: string[];
  }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/vibe`);
  },

  getFindings(runId: string): Promise<{ findings: FindingRecord[]; evidence: EvidenceRecord[] }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/findings`);
  },

  getCapabilities(runId: string): Promise<{ capabilities: EngineeringCapabilityRecord[] }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/capabilities`);
  },

  getLegalAssessments(runId: string): Promise<{ legalAssessments: LegalAssessmentRecord[] }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/legal`);
  },

  getPrompts(runId: string): Promise<{ prompts: GeneratedPromptRecord[] }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/prompts`);
  },

  getReports(runId: string): Promise<{ reports: ReportRecord[] }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/reports`);
  },

  regenerateReports(runId: string): Promise<{ reports: ReportRecord[] }> {
    return requestJson(`/api/analyses/${encodeURIComponent(runId)}/reports/regenerate`, { method: 'POST' });
  },

  listConversations(projectId: string, search = ''): Promise<{ conversations: ConversationRecord[] }> {
    const q = new URLSearchParams({ search });
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/conversations?${q.toString()}`);
  },

  createConversation(projectId: string, title?: string, model?: string): Promise<{ conversation: ConversationRecord }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, title, model }),
    });
  },

  deleteConversation(conversationId: string): Promise<{ deleted: boolean }> {
    return requestJson(`/api/conversations/${encodeURIComponent(conversationId)}`, { method: 'DELETE' });
  },

  getMessages(conversationId: string): Promise<{ messages: MessageRecord[] }> {
    return requestJson(`/api/conversations/${encodeURIComponent(conversationId)}/messages`);
  },

  getProviderStatus(): Promise<ProviderStatusRecord> {
    return requestJson('/api/provider/status');
  },

  changeGeminiKey(key:string|null): Promise<ProviderStatusRecord>{
    return requestJson('/api/provider/key',key===null?{method:'DELETE'}:{
      method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({key})
    });
  },

  testProviderConnection(model?: string,confirmed=false): Promise<ProviderStatusRecord> {
    return requestJson('/api/provider/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model,confirmed }),
    });
  },

  getOpenRouterStatus(): Promise<OpenRouterStatusRecord> {
    return requestJson('/api/provider/openrouter/status');
  },

  getFreeLlmApiStatus(): Promise<FreeLlmApiStatusRecord> {
    return requestJson('/api/provider/freellmapi/status');
  },

  changeFreeLlmApiKey(key: string | null, baseUrl?: string): Promise<FreeLlmApiStatusRecord> {
    return requestJson('/api/provider/freellmapi/key', key === null ? { method: 'DELETE' } : {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, baseUrl }),
    });
  },

  testFreeLlmApiConnection(): Promise<FreeLlmApiStatusRecord> {
    return requestJson('/api/provider/freellmapi/test', { method: 'POST' });
  },

  getActiveProvider(): Promise<{ provider: 'freellmapi' | 'openrouter' | 'local' | 'gemini' | 'deterministic'; model: string | null; stage?: string; runId?: string; live?: boolean; configuredProvider?: 'freellmapi' | 'openrouter' | 'local' | 'gemini' | 'deterministic'; configuredModel?: string | null }> {
    return requestJson('/api/provider/active');
  },

  changeOpenRouterKey(key: string | null): Promise<OpenRouterStatusRecord> {
    return requestJson('/api/provider/openrouter/key', key === null ? { method: 'DELETE' } : {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key }),
    });
  },

  testOpenRouterConnection(model?: string, confirmed = false): Promise<OpenRouterStatusRecord> {
    return requestJson('/api/provider/openrouter/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, confirmed }),
    });
  },

  getProviderUsage(runId?: string): Promise<{
    usage: Array<{
      id: string;
      runId: string | null;
      projectId: string | null;
      responsibility: string;
      model: string;
      latencyMs: number;
      ttftMs: number | null;
      promptTokens: number | null;
      outputTokens: number | null;
      success: boolean;
      errorMessage: string | null;
      createdAt: string;
    }>;
  }> {
    return requestJson('/api/provider/usage'+(runId?'?runId='+encodeURIComponent(runId):''));
  },

  getSettings(): Promise<{
    settings: SystemSettingsRecord;
    diagnostics: {
      storageMode: string;
      dbFileSizeBytes: number;
      projectsCount: number;
      snapshotsCount: number;
      reportsCount: number;
      nodeVersion: string;
      uptimeSeconds: number;
      memoryRssMb: number;
    };
  }> {
    return requestJson('/api/settings');
  },

  updateSettings(patch: Partial<SystemSettingsRecord>): Promise<{ settings: SystemSettingsRecord }> {
    return requestJson('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  },

  getStorageReport(): Promise<{
    root: string;
    directories: Array<{ name: string; path: string; bytes: number; files: number }>;
    uploadsTempStale: { count: number; bytes: number; files: string[] };
    orphanSnapshots: string[];
    orphanReports: string[];
    missingEntries: string[];
  }> {
    return requestJson('/api/settings/storage');
  },

  cleanUploadsTemp(): Promise<{ deleted: string[]; bytes: number }> {
    return requestJson('/api/settings/storage/clean', { method: 'POST' });
  },

  getAuditLog(limit = 30): Promise<{
    entries: Array<{
      id: string;
      actorId: string | null;
      actorName: string | null;
      action: string;
      target: string;
      detail: Record<string, unknown>;
      createdAt: string;
    }>;
  }> {
    return requestJson(`/api/audit-log?limit=${encodeURIComponent(String(limit))}`);
  },

  getWebhook(): Promise<{ webhook: { configured: boolean; url: string | null } }> {
    return requestJson('/api/settings/webhook');
  },

  setWebhook(url: string | null): Promise<{ webhook: { configured: boolean; url: string | null } }> {
    return url === null
      ? requestJson('/api/settings/webhook', { method: 'DELETE' })
      : requestJson('/api/settings/webhook', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
  },

  getTransferSummary(): Promise<{
    providers: {
      openrouter: { configured: boolean; active: boolean };
      gemini: { configured: boolean };
      freellmapi?: { configured: boolean; active: boolean; baseUrl: string; model: string };
      local: { optIn: boolean };
    };
    projects: { total: number; cloudAuthorized: number; activeAuthorizations: number; revokedAuthorizations: number };
    policy: { requiresPerProjectConsent: boolean; sendsSourceToProvider: boolean; sendsTelemetry: boolean; keepsLogsLocal: boolean };
  }> {
    return requestJson('/api/privacy/transfer-summary');
  },

  getSystemStatus(): Promise<{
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
  }> {
    return requestJson('/api/system/status');
  },

  getBaseline(projectId: string): Promise<{ version: number; entries: BaselineEntry[] }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/baseline`);
  },

  putBaseline(projectId: string, entries: BaselineEntry[]): Promise<{ version: number; entries: BaselineEntry[] }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/baseline`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, entries }),
    });
  },

  saveBaselineEntry(projectId: string, entry: BaselineEntry): Promise<{ version: number; entries: BaselineEntry[] }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/baseline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
  },

  deleteBaselineEntry(projectId: string, fingerprint: string): Promise<{ version: number; entries: BaselineEntry[] }> {
    return requestJson(`/api/projects/${encodeURIComponent(projectId)}/baseline/${encodeURIComponent(fingerprint)}`, { method: 'DELETE' });
  },
};
