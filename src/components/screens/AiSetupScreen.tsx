import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Server, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { FreeLlmApiStatusRecord, OpenRouterStatusRecord, ProviderStatusRecord } from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

export function AiSetupScreen() {
  const [gemini, setGemini] = useState<ProviderStatusRecord | null>(null);
  const [openRouter, setOpenRouter] = useState<OpenRouterStatusRecord | null>(null);
  const [freeLlm, setFreeLlm] = useState<FreeLlmApiStatusRecord | null>(null);
  const [orKey, setOrKey] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [freeKey, setFreeKey] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const [transfer, setTransfer] = useState<Awaited<ReturnType<typeof api.getTransferSummary>> | null>(null);

  async function load() {
    const [g, o, f, t] = await Promise.all([api.getProviderStatus(), api.getOpenRouterStatus(), api.getFreeLlmApiStatus(), api.getTransferSummary()]);
    setGemini(g);
    setOpenRouter(o);
    setFreeLlm(f);
    setTransfer(t);
    setModel((current) => current || o.selectedModel || o.availableModels[0]?.id || '');
  }

  useEffect(() => { void load().catch(() => {}); }, []);

  async function connectOpenRouter() {
    setBusy(true);
    try {
      await api.changeOpenRouterKey(orKey.trim() || null);
      setOrKey('');
      await load();
      toast.success('OpenRouter key connected. Free models are active.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not connect OpenRouter.');
    } finally { setBusy(false); }
  }

  async function testOpenRouter() {
    setBusy(true);
    try {
      const next = await api.testOpenRouterConnection(model, true);
      setOpenRouter(next);
      toast.success(next.operational ? `OpenRouter verified (${next.lastLatencyMs ?? 0} ms).` : next.lastError || 'Verification failed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed.');
    } finally { setBusy(false); }
  }

  async function connectGemini() {
    setBusy(true);
    try {
      await api.changeGeminiKey(geminiKey.trim() || null);
      setGeminiKey('');
      await load();
      toast.success('Gemini key connected.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not connect Gemini.');
    } finally { setBusy(false); }
  }

  async function connectFreeLlm() {
    setBusy(true);
    try {
      await api.changeFreeLlmApiKey(freeKey.trim() || null);
      setFreeKey('');
      await load();
      toast.success('FreeLLMAPI unified key connected. Model is auto.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not connect FreeLLMAPI.');
    } finally { setBusy(false); }
  }

  async function testFreeLlm() {
    setBusy(true);
    try {
      const next = await api.testFreeLlmApiConnection();
      setFreeLlm(next);
      toast.success(next.operational ? `FreeLLMAPI verified (${next.lastLatencyMs ?? 0} ms).` : next.lastError || 'Verification failed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed.');
    } finally { setBusy(false); }
  }

  const connected = Boolean(freeLlm?.configured || openRouter?.configured || gemini?.configured);

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl space-y-4 p-6">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-semibold text-[var(--aegis-text)]">
            <ShieldCheck className="h-5 w-5 text-[var(--aegis-accent)]" />
            AI Setup
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
            Connect an AI provider here. Provider keys and connections are managed in AI Setup (not in Settings). FreeLLMAPI is the recommended unified option: one key, model auto, provider rotation handled by FreeLLMAPI.
          </p>
        </div>

        <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 text-xs">
          <div className="flex items-center gap-2">
            {connected ? <CheckCircle2 className="h-4 w-4 text-[var(--aegis-accent)]" /> : <XCircle className="h-4 w-4 text-[var(--aegis-warning)]" />}
            <span className="font-semibold text-[var(--aegis-text)]">
              {connected ? 'An AI provider is connected' : 'No AI provider connected'}
            </span>
          </div>
          <div className="mt-2 text-[var(--aegis-text-secondary)]">
            FreeLLMAPI: {freeLlm?.configured ? `${freeLlm.operational ? 'connected' : 'connected (test failed)'} (model ${freeLlm.selectedModel || 'auto'})${freeLlm.lastLatencyMs != null ? `, last test ${freeLlm.lastLatencyMs} ms` : ''}${freeLlm.lastError ? ` - ${freeLlm.lastError}` : ''}` : 'not connected'}
            {' | '}OpenRouter: {openRouter?.configured ? `connected - ${openRouter.operational ? 'operational' : 'not verified'} - ${openRouter.selectedModel || 'no model'}` : 'not connected'}
            {' | '}Gemini: {gemini?.configured ? 'connected' : 'not connected'}
          </div>
        </div>

        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">FreeLLMAPI - unified key (recommended)</h2>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
            Paste your FreeLLMAPI unified key. Model is fixed to <span className="font-mono">auto</span> so FreeLLMAPI routes/rotates across available free models. The key is stored locally in AEGIS data (same protected local storage as other provider keys).
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={freeKey}
              onChange={(e) => setFreeKey(e.target.value)}
              placeholder={freeLlm?.configured ? 'Paste a replacement unified key' : 'Paste your FreeLLMAPI unified key'}
              className="min-w-[260px] flex-1 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs"
            />
            <button type="button" disabled={busy} onClick={connectFreeLlm} className={primaryButton}>Connect key</button>
            {freeLlm?.configured && (
              <button type="button" disabled={busy} onClick={async () => { await api.changeFreeLlmApiKey(null); setFreeLlm(null); toast.info('FreeLLMAPI disconnected.'); }} className={secondaryButton}>Disconnect</button>
            )}
            <button type="button" disabled={busy || !freeLlm?.configured} onClick={testFreeLlm} className={secondaryButton}>Test connection</button>
          </div>
          <div className="text-[11px] text-[var(--aegis-text-secondary)]">
            Base URL: <span className="font-mono">{freeLlm?.baseUrl || 'https://api.freellmapi.ai/v1'}</span> (override with <span className="font-mono">FREELLMAPI_BASE_URL</span> before start)
          </div>
          {freeLlm?.lastError && <div className="text-[11px] text-[var(--aegis-warning)]">{freeLlm.lastError}</div>}
        </section>

        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">OpenRouter - free models only</h2>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
            Paste an <span className="font-mono">sk-or-...</span> key. Only models priced $0 for input and output are listed.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={orKey}
              onChange={(e) => setOrKey(e.target.value)}
              placeholder={openRouter?.configured ? 'Paste a replacement key' : 'Paste your OpenRouter API key'}
              className="min-w-[260px] flex-1 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs"
            />
            <button type="button" disabled={busy} onClick={connectOpenRouter} className={primaryButton}>Connect key</button>
            {openRouter?.configured && (
              <button type="button" disabled={busy} onClick={async () => { await api.changeOpenRouterKey(null); setOpenRouter(null); toast.info('OpenRouter disconnected.'); }} className={secondaryButton}>Disconnect</button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={model} onChange={(e) => setModel(e.target.value)} className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs">
              {(openRouter?.availableModels ?? []).map((m) => <option key={m.id} value={m.id}>{m.displayName}</option>)}
            </select>
            <button type="button" disabled={busy || !openRouter?.configured || !model} onClick={testOpenRouter} className={secondaryButton}>Test connection</button>
          </div>
          {openRouter?.lastError && <div className="text-[11px] text-[var(--aegis-warning)]">{openRouter.lastError}</div>}
        </section>

        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">Gemini - direct connector</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder={gemini?.configured ? 'Paste a replacement key' : 'Paste your Gemini API key'}
              className="min-w-[260px] flex-1 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-xs"
            />
            <button type="button" disabled={busy} onClick={connectGemini} className={primaryButton}>Connect key</button>
          </div>
        </section>

        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">Local Ollama - explicit option only</h2>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
            A local model is never used automatically. To opt in, set <span className="font-mono">AEGIS_LOCAL_REVIEW_MODEL</span> before starting the server.
          </p>
        </section>

        <section className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--aegis-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">What leaves this machine</h2>
          </div>
          {transfer ? (
            <ul className="space-y-1 text-[11px] leading-relaxed text-[var(--aegis-text-secondary)]">
              <li>Cloud transfer happens only for projects you explicitly authorize: {transfer.projects.cloudAuthorized} of {transfer.projects.total} project(s) authorized.</li>
              <li>When authorized, redacted source excerpts and prompts go to the selected provider (FreeLLMAPI {transfer.providers.freellmapi?.active ? 'active' : transfer.providers.freellmapi?.configured ? 'configured' : 'not connected'}; OpenRouter {transfer.providers.openrouter.active ? 'active' : transfer.providers.openrouter.configured ? 'configured, not qualified' : 'not connected'}; Gemini {transfer.providers.gemini.configured ? 'configured' : 'not connected'}).</li>
              <li>Local Ollama is {transfer.providers.local.optIn ? 'opted in' : 'not enabled'}; when used, nothing leaves this machine.</li>
              <li>No telemetry or analytics is sent. Logs, usage records and reports stay in <span className="font-mono">aegis-data</span> on this machine.</li>
            </ul>
          ) : (
            <p className="text-[11px] text-[var(--aegis-text-secondary)]">Loading transfer summary...</p>
          )}
        </section>
      </div>
    </div>
  );
}

const primaryButton = 'rounded-md bg-[var(--aegis-accent)] px-3 py-2 text-xs font-semibold text-[#101216] disabled:opacity-50';
const secondaryButton = 'rounded-md border border-[var(--aegis-border)] px-3 py-2 text-xs text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)] disabled:opacity-50';
