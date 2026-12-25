import type {ProductAssessment} from '../../../server/analysis/productIntelligence.ts';
import type {AnalysisRunRecord,ReportRecord} from '../../../shared/contracts.ts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Copy,
  FileText,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  ConversationRecord,
  MessageRecord,
  FreeLlmApiStatusRecord,
  OpenRouterStatusRecord,
  ProviderStatusRecord,
} from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

interface Props {
  workspace:{product:ProductAssessment|null;run:AnalysisRunRecord;reports:ReportRecord[];
    indexed:number;meaningful:number;findings:number;capabilities:number}|null;
  projectId: string;
  projectName: string;
  cloudAiAuthorized: boolean;
  onRevoke:()=>Promise<void>;
  onInspectSource: (filePath: string, lineNumber?: number) => void;
}

const SAVED_PROJECT_DATA = 'saved-project-data';

export function AskAiScreen({
  projectId,
  projectName,
  workspace,
  cloudAiAuthorized,onRevoke,
  onInspectSource,
}: Props) {
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [confirmConvId, setConfirmConvId] = useState<string | null>(null);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [convSearch, setConvSearch] = useState('');
  const [providerStatus, setProviderStatus] = useState<ProviderStatusRecord | null>(null);
  const [openRouterStatus, setOpenRouterStatus] = useState<OpenRouterStatusRecord | null>(null);
  const [freeLlmStatus, setFreeLlmStatus] = useState<FreeLlmApiStatusRecord | null>(null);
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openrouter' | 'freellmapi'>('gemini');
  const [selectedModel, setSelectedModel] = useState(SAVED_PROJECT_DATA);

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<Array<{ name: string; content: string }>>([]);
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const skipFetchConvIdRef = useRef<string | null>(null);
  const convFetchProjectRef = useRef<string | null>(null);
  const providerChoiceRef = useRef<'gemini' | 'openrouter' | 'freellmapi' | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function refreshProviderStatus() {
    try {
      const [st, orSt, flSt] = await Promise.all([api.getProviderStatus(), api.getOpenRouterStatus(), api.getFreeLlmApiStatus()]);
      setProviderStatus(st);
      setOpenRouterStatus(orSt);
      setFreeLlmStatus(flSt);

      const preferred = providerChoiceRef.current ||
        (flSt.operational ? 'freellmapi'
          : (orSt.operational && orSt.selectedModel ? 'openrouter'
          : (st.operational ? 'gemini'
          : (flSt.configured ? 'freellmapi'
          : (orSt.configured ? 'openrouter' : 'gemini')))));
      if (!providerChoiceRef.current) {
        setAiProvider(preferred);
      }

      const chosen = providerChoiceRef.current || preferred;
      if (chosen === 'freellmapi') {
        setSelectedModel((prev) => prev === SAVED_PROJECT_DATA ? prev : (flSt.selectedModel || 'auto'));
      } else {
        const active = chosen === 'openrouter' ? orSt : st;
        const available = (active as any)?.availableModels ?? [];
        const preferredModel = (active as any)?.selectedModel && available.some((m: any) => m.id === (active as any).selectedModel)
          ? (active as any).selectedModel
          : available[0]?.id || '';
        setSelectedModel((prev) => {
          if (prev === SAVED_PROJECT_DATA) return prev;
          if (preferredModel) return preferredModel;
          return st.localProjectAnswers ? SAVED_PROJECT_DATA : '';
        });
      }
    } catch {
      // Keep existing state; user can retry.
    }
  }

  useEffect(() => {
    void refreshProviderStatus();
  }, []);

  async function refreshConversations(selectNewest = false) {
    try {
      const res = await api.listConversations(projectId, convSearch);
      setConversations(res.conversations);
      if (selectNewest && res.conversations[0]) {
        setSelectedConvId(res.conversations[0].id);
      } else if (!selectedConvId && res.conversations[0]) {
        setSelectedConvId(res.conversations[0].id);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    convFetchProjectRef.current = projectId;
    setSelectedConvId(null);
    setMessages([]);
    void refreshConversations(true);
  }, [projectId]);

  useEffect(() => {
    if (convFetchProjectRef.current === projectId && !convSearch) {
      convFetchProjectRef.current = null;
      return;
    }
    void refreshConversations(false);
  }, [convSearch]);

  useEffect(() => {
    if (!selectedConvId) {
      setMessages([]);
      return;
    }
    if (skipFetchConvIdRef.current === selectedConvId) {
      skipFetchConvIdRef.current = null;
      return;
    }
    let active = true;
    api
      .getMessages(selectedConvId)
      .then((res) => {
        if (active) setMessages(res.messages);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [messages, streamingText]);

  const activeStatus = aiProvider === 'freellmapi' ? freeLlmStatus : (aiProvider === 'openrouter' ? openRouterStatus : providerStatus);
  const freeModels = useMemo(() => {
    if (!activeStatus) return [];
    return (activeStatus as any).availableModels ?? [];
  }, [activeStatus]);

  const localAvailable = (activeStatus as any)?.localProjectAnswers === true || providerStatus?.localProjectAnswers === true;
  const localMode = selectedModel === SAVED_PROJECT_DATA;
  const canSend = localMode
    ? Boolean(localAvailable)
    : (aiProvider === 'freellmapi'
      ? Boolean(cloudAiAuthorized && freeLlmStatus?.configured)
      : Boolean(selectedModel && cloudAiAuthorized && (activeStatus as any)?.operational));

  async function handleNewConversation(skipInitialMessageFetch = false): Promise<string | null> {
    try {
      const res = await api.createConversation(projectId, undefined, localMode ? undefined : selectedModel);
      if (skipInitialMessageFetch) {
        skipFetchConvIdRef.current = res.conversation.id;
      }
      setConversations((prev) => [res.conversation, ...prev]);
      setSelectedConvId(res.conversation.id);
      setMessages([]);
      return res.conversation.id;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create conversation');
      return null;
    }
  }

  async function handleDeleteConversation(id: string) {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((conversation) => conversation.id !== id));
      if (selectedConvId === id) setSelectedConvId(null);
      setConfirmConvId(null);
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the conversation.');
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    const next: Array<{ name: string; content: string }> = [...attachments];
    for (const file of fileList) {
      if (next.length >= 5) {
        toast.error('Maximum 5 text attachments per message.');
        break;
      }
      if (file.size > 90 * 1024) {
        toast.error(`${file.name} exceeds the 90 KB attachment limit.`);
        continue;
      }
      const text = await file.text();
      next.push({ name: file.name, content: text.slice(0, 90000) });
    }
    setAttachments(next);
  }

  async function submitPrompt(promptContent: string, attachList = attachments, model = selectedModel) {
    const trimmed = promptContent.trim();
    if (!trimmed || isStreaming) return;
    const useSavedData = model === SAVED_PROJECT_DATA;
    if (useSavedData && !localAvailable) return;
    if (aiProvider !== 'freellmapi' && !useSavedData && (!selectedModel || !cloudAiAuthorized || !(activeStatus as any)?.operational)) {
      toast.error(`Cloud permission and a qualified ${aiProvider === 'openrouter' ? 'OpenRouter' : 'Gemini'} model are required.`);
      return;
    }
    if (aiProvider === 'freellmapi' && (!cloudAiAuthorized || !freeLlmStatus?.configured)) {
      toast.error('Cloud permission and a connected FreeLLMAPI unified key are required.');
      return;
    }
    const sentAttachments = useSavedData ? [] : attachList;

    let convId = selectedConvId;
    if (!convId) {
      convId = await handleNewConversation(true);
      if (!convId) return;
    }

    setStreamError(null);
    setStreamingText('');
    setIsStreaming(true);

    const optimisticUser: MessageRecord = {
      id: `local_${Date.now()}`,
      conversationId: convId,
      role: 'user',
      content: trimmed,
      citations: [],
      attachmentNames: sentAttachments.map((a) => a.name),
      modelUsed: null,
      latencyMs: null,
      tokenCount: null,
      error: null,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setInputText('');
    setAttachments([]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`/api/conversations/${encodeURIComponent(convId)}/messages/${useSavedData ? 'local' : 'stream'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: trimmed,
          model: useSavedData ? undefined : model,
          provider: useSavedData ? undefined : aiProvider,
          attachments: sentAttachments,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const errText = await response.text();
        throw new Error(errText || `HTTP ${response.status}`);
      }

      if (useSavedData) {
        const refreshed = await api.getMessages(convId);
        setMessages(refreshed.messages);
        await refreshConversations(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const block of events) {
          const line = block
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;
          const rawJson = line.replace(/^data:\s*/, '').trim();
          if (!rawJson || rawJson === '[DONE]') continue;
          let payload: { type: 'chunk' | 'done' | 'error'; text?: string; message?: string };
          try {
            payload = JSON.parse(rawJson) as {
              type: 'chunk' | 'done' | 'error';
              text?: string;
              message?: string;
            };
          } catch {
            continue;
          }
          if (payload.type === 'chunk' && payload.text) {
            setStreamingText((prev) => prev + payload.text);
          } else if (payload.type === 'error') {
            setStreamError(payload.message || 'AI streaming failed.');
          }
        }
      }

      const refreshed = await api.getMessages(convId);
      setMessages(refreshed.messages);
      await refreshConversations(false);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setStreamError('Streaming stopped by user.');
      } else {
        setStreamError(err instanceof Error ? err.message : 'Unable to stream response.');
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  async function handleRetryLast() {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      await submitPrompt(lastUser.content, []);
    }
  }

  async function handleCopyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied response to clipboard.');
    } catch {
      toast.error('Clipboard copy failed.');
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <details className="border-b border-[var(--aegis-border)] px-4 py-2 text-xs">
        <summary>Inspect saved project data</summary>
        {workspace?<div className="mt-2 space-y-1">
          <p>Run {workspace.run.id} · {workspace.run.status}</p>
          <p>Meaningful file share · {workspace.meaningful}/{workspace.indexed} inventory entries. This measures file composition.</p>
          <p>{workspace.findings} recorded findings and {workspace.capabilities} capability records.</p>
          <p>Product · {workspace.product?.category||'Assessment unavailable'}</p>
          {workspace.product&&<p>{workspace.product.purpose}</p>}
          {workspace.product?.expectations&&
            <p>{workspace.product.expectations.length} workflow-specific expectations. See Overview for evidence and verification checks.</p>}
          <ul>{workspace.reports.map(report=><li key={report.id}>{report.title} · {report.status}</li>)}</ul>
          {workspace.run.errorMessage&&<p>{workspace.run.errorMessage}</p>}
        </div>:<p>Saved run records are unavailable.</p>}
      </details>
      <div className="min-h-0 flex-1">
    <div className="flex h-full w-full overflow-hidden">
      {/* Left Conversation History */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-[var(--aegis-border)] bg-[var(--aegis-panel)]">
        <div className="space-y-2 border-b border-[var(--aegis-border)] p-3">
          <button
            type="button"
            onClick={() => void handleNewConversation()}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-3 py-2 text-xs font-semibold text-[#101216] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Conversation</span>
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aegis-text-secondary)]" />
            <input
              type="text"
              value={convSearch}
              onChange={(e) => setConvSearch(e.target.value)}
              placeholder="Search threads..."
              className="h-8 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] pl-8 pr-2.5 text-xs text-[var(--aegis-text)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {conversations.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--aegis-text-secondary)]">
              No saved threads for this project yet.
            </div>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`flex items-center gap-1 rounded-md ${
                  selectedConvId === c.id ? 'bg-[var(--aegis-elevated)]' : 'hover:bg-[var(--aegis-elevated)]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedConvId(c.id)}
                  className={`min-w-0 flex-1 rounded-md px-2.5 py-2 text-left transition-colors ${
                    selectedConvId === c.id
                      ? 'text-[var(--aegis-text)]'
                      : 'text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]'
                  }`}
                >
                  <div className="truncate text-xs font-medium">{c.title}</div>
                  <div className="mt-0.5 text-[10px] opacity-75">
                    {new Date(c.updatedAt).toLocaleString()}
                  </div>
                </button>
                {confirmConvId === c.id ? (
                  <button
                    type="button"
                    onClick={() => void handleDeleteConversation(c.id)}
                    className="mr-1.5 rounded px-1.5 py-1 text-[10px] font-medium text-[var(--aegis-critical)] hover:bg-[var(--aegis-critical)]/10"
                  >
                    Delete?
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete conversation ${c.title}`}
                    onClick={() => setConfirmConvId(c.id)}
                    className="mr-1.5 rounded p-1 text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-critical)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Q&A Thread */}
      <div className="flex flex-1 min-w-0 flex-col bg-[var(--aegis-bg)] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-5 py-3">
          <div>
            <h1 className="text-sm font-semibold text-[var(--aegis-text)]">
              Ask AI Assistant
            </h1>
            <p className="text-[11px] text-[var(--aegis-text-secondary)]">
              Project context: <span className="font-medium text-[var(--aegis-text)]">{projectName}</span> ·{' '}
              {cloudAiAuthorized
                ? 'Authorized for cloud AI reasoning'
                : 'Cloud transfer is disabled for this snapshot.'}
            </p>
            {cloudAiAuthorized && <button className="underline text-xs" onClick={async()=>{
              abortRef.current?.abort();
              try{await onRevoke()}catch{toast.error('Revocation failed. Check the server.')}
            }}>Revoke cloud permission</button>}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="ask-provider" className="text-xs text-[var(--aegis-text-secondary)]">
              Provider:
            </label>
            <select
              id="ask-provider"
              value={aiProvider}
              onChange={(e) => {
                const next = e.target.value as 'gemini' | 'openrouter' | 'freellmapi';
                providerChoiceRef.current = next;
                setAiProvider(next);
                if (next === 'freellmapi') {
                  setSelectedModel(freeLlmStatus?.selectedModel || 'auto');
                } else {
                  const active = next === 'openrouter' ? openRouterStatus : providerStatus;
                  const available = (active as any)?.availableModels ?? [];
                  const preferredModel = (active as any)?.selectedModel && available.some((m: any) => m.id === (active as any).selectedModel)
                    ? (active as any).selectedModel
                    : available[0]?.id || '';
                  setSelectedModel(preferredModel || (providerStatus?.localProjectAnswers ? SAVED_PROJECT_DATA : ''));
                }
              }}
              disabled={isStreaming}
              className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 text-xs text-[var(--aegis-text)]"
            >
              <option value="freellmapi">FreeLLMAPI (unified key)</option>
              <option value="openrouter">OpenRouter (free models)</option>
              <option value="gemini">Gemini</option>
            </select>
            <label htmlFor="ask-model" className="text-xs text-[var(--aegis-text-secondary)]">
              Model:
            </label>
            <select
              id="ask-model"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              disabled={isStreaming}
              className="h-8 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 text-xs text-[var(--aegis-text)]"
            >
              {localAvailable ? <option value={SAVED_PROJECT_DATA}>Saved project data</option> : <option value="" disabled>Select a model</option>}
              {aiProvider === 'freellmapi'
                ? <option value={freeLlmStatus?.selectedModel || 'auto'}>{freeLlmStatus?.selectedModel || 'auto'} (FreeLLMAPI auto)</option>
                : freeModels.map((m: any) => (
                <option key={m.id} value={m.id} disabled={!cloudAiAuthorized || !(activeStatus as any)?.operational}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>        </div>

        {(() => {
          if (localMode) return null;
          if (!cloudAiAuthorized) {
            return (
              <div className="flex items-center gap-2 border-b border-[var(--aegis-warning)]/30 bg-[var(--aegis-warning)]/10 px-5 py-2 text-xs text-[var(--aegis-warning)]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Cloud AI permission is off for this project. Turn it on to use {aiProvider === 'freellmapi' ? 'FreeLLMAPI' : aiProvider === 'openrouter' ? 'OpenRouter' : 'Gemini'}, or choose “Saved project data”.</span>
              </div>
            );
          }
          const notReady = aiProvider === 'freellmapi'
            ? !freeLlmStatus?.configured
            : !(activeStatus as any)?.operational;
          if (!notReady) return null;
          return (
            <div className="flex items-center gap-2 border-b border-[var(--aegis-warning)]/30 bg-[var(--aegis-warning)]/10 px-5 py-2 text-xs text-[var(--aegis-warning)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {`${aiProvider === 'freellmapi' ? 'FreeLLMAPI' : aiProvider === 'openrouter' ? 'OpenRouter' : 'Gemini'} is not connected. Go to AI Setup to connect it, or choose “Saved project data”.`}
              </span>
            </div>
          );
        })()}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && !isStreaming && (
            <div className="mx-auto max-w-xl rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-6 text-xs text-[var(--aegis-text-secondary)]">
              <div className="font-semibold text-[var(--aegis-text)]">
                Evidence-Grounded Codebase Q&amp;A
              </div>
              <p className="mt-1.5 leading-relaxed">
                Ask questions about routes, state flows, defects, engineering gaps, or deployment steps. Answers cite actual snapshot file paths and line numbers when evidenced.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  'Explain the overall architecture and entry points.',
                  'Which confirmed defects should we fix first and why?',
                  'What engineering capabilities are missing for production readiness?',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitPrompt(prompt, [])}
                    className="rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-1.5 text-left text-[11px] text-[var(--aegis-text)] hover:border-[var(--aegis-accent)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, msgIdx) => {
            const isLastAssistant =
              msg.role === 'assistant' &&
              msgIdx === messages.length - 1 &&
              !isStreaming;
            return (
            <div
              key={msg.id}
              className={`rounded-lg border p-4 text-xs ${
                msg.role === 'user'
                  ? 'ml-12 border-[var(--aegis-border)] bg-[var(--aegis-elevated)]'
                  : 'mr-12 border-[var(--aegis-border)] bg-[var(--aegis-panel)]'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--aegis-text-secondary)]">
                <span className="font-semibold text-[var(--aegis-text)]">
                  {msg.role === 'user' ? 'Engineer' : `AEGIS AI (${msg.modelUsed === SAVED_PROJECT_DATA ? 'Saved project data' : msg.modelUsed || selectedModel})`}
                </span>
                <div className="flex items-center gap-2">
                  {msg.latencyMs !== null && (
                    <span className="tabular-nums">{msg.latencyMs} ms</span>
                  )}
                  {isLastAssistant && (
                    <button
                      type="button"
                      onClick={() => void handleRetryLast()}
                      aria-label="Regenerate response"
                      title="Regenerate answer"
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-text)]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                  )}
                  {msg.role === 'assistant' && msg.content && (
                    <button
                      type="button"
                      onClick={() => void handleCopyText(msg.content)}
                      aria-label="Copy response"
                      className="rounded p-1 hover:bg-[var(--aegis-elevated)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {msg.attachmentNames.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {msg.attachmentNames.map((name, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-0.5 font-mono text-[10px]"
                    >
                      <FileText className="h-3 w-3" />
                      {name}
                    </span>
                  ))}
                </div>
              )}

              {msg.error ? (
                <div className="text-[var(--aegis-critical)]">{msg.error}</div>
              ) : msg.role === 'assistant' ? (
                <FormattedAssistantText content={msg.content} onCopyCode={handleCopyText} />
              ) : (
                <div className="break-words whitespace-pre-wrap leading-relaxed text-[var(--aegis-text)]">
                  {msg.content}
                </div>
              )}

              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-3 border-t border-[var(--aegis-border)] pt-2">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--aegis-text-secondary)]">
                    Cited Snapshot Files
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.citations.map((cit, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onInspectSource(cit.filePath, cit.startLine || 1)}
                        className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--aegis-accent)] hover:border-[var(--aegis-accent)]"
                      >
                        {cit.filePath}
                        {cit.startLine ? `:${cit.startLine}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            );
          })}

          {isStreaming && (
            <div className="mr-12 rounded-lg border border-[var(--aegis-accent)]/40 bg-[var(--aegis-panel)] p-4 text-xs">
              <div className="mb-1.5 text-[11px] font-semibold text-[var(--aegis-accent)]">
                AEGIS AI ({localMode ? 'Saved project data' : selectedModel})
              </div>
              <FormattedAssistantText
                content={streamingText || (localMode ? 'Looking up saved project evidence...' : 'Synthesizing project evidence...')}
                onCopyCode={handleCopyText}
              />
            </div>
          )}

          {streamError && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--aegis-critical)]/40 bg-[var(--aegis-critical)]/10 px-4 py-2.5 text-xs text-[var(--aegis-critical)]">
              <span>{streamError}</span>
              {localAvailable && !localMode && (
                <button type="button" className="shrink-0 underline" onClick={() => {
                  const lastQuestion = [...messages].reverse().find(message => message.role === 'user');
                  if (lastQuestion) {
                    setSelectedModel(SAVED_PROJECT_DATA);
                    void submitPrompt(lastQuestion.content, [], SAVED_PROJECT_DATA);
                  }
                }}>Use saved project data</button>
              )}
              <button
                type="button"
                onClick={() => void handleRetryLast()}
                className="inline-flex items-center gap-1 rounded border border-[var(--aegis-critical)]/40 px-2.5 py-1 text-[11px] hover:bg-[var(--aegis-critical)]/20"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <div className="border-t border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4">
          {!localMode && attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {attachments.map((att, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-1 font-mono text-[11px] text-[var(--aegis-text)]"
                >
                  <span>{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.ts,.tsx,.js,.jsx,.json,.py,.sql,.yml,.yaml"
              multiple
              className="hidden"
              onChange={(e) => void handleFileSelect(e)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={localMode}
              title={localMode ? 'Saved data mode uses the indexed snapshot' : 'Attach text/code reference'}
              aria-label="Attach text file"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] text-[var(--aegis-text-secondary)] hover:text-[var(--aegis-text)]"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <textarea
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitPrompt(inputText);
                }
              }}
              placeholder="Ask about architecture, defects, routes, compliance, or remediation..."
              className="flex-1 resize-none rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 py-2 text-xs text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--aegis-critical)] px-3.5 text-xs font-semibold text-[var(--aegis-critical)] hover:bg-[var(--aegis-critical)]/10"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!inputText.trim() || !canSend}
                onClick={() => void submitPrompt(inputText)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-4 text-xs font-semibold text-[#101216] hover:opacity-90 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
      </div>
    </div>
  );
}

function FormattedAssistantText({
  content,
  onCopyCode,
}: {
  content: string;
  onCopyCode: (text: string) => Promise<void>;
}) {
  const segments = useMemo(() => {
    const out: Array<{ kind: 'text' | 'code'; lang?: string; body: string }> = [];
    const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = fenceRegex.exec(content)) !== null) {
      if (match.index > lastIdx) {
        out.push({ kind: 'text', body: content.slice(lastIdx, match.index) });
      }
      out.push({ kind: 'code', lang: match[1] || 'text', body: match[2].replace(/\n$/, '') });
      lastIdx = match.index + match[0].length;
    }
    if (lastIdx < content.length) {
      out.push({ kind: 'text', body: content.slice(lastIdx) });
    }
    return out;
  }, [content]);

  return (
    <div className="space-y-2 leading-relaxed text-[var(--aegis-text)]">
      {segments.map((seg, idx) =>
        seg.kind === 'code' ? (
          <div
            key={idx}
            className="overflow-hidden rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--aegis-border)] bg-[var(--aegis-elevated)] px-3 py-1 text-[10px] font-mono text-[var(--aegis-text-secondary)]">
              <span>{seg.lang}</span>
              <button
                type="button"
                onClick={() => void onCopyCode(seg.body)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:text-[var(--aegis-text)]"
              >
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </button>
            </div>
            <pre tabIndex={0} aria-label="Code excerpt" className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed">
              <code>{seg.body}</code>
            </pre>
          </div>
        ) : (
          <div key={idx} className="break-words whitespace-pre-wrap">
            {renderInlineCodeSegments(seg.body)}
          </div>
        ),
      )}
    </div>
  );
}

function renderInlineCodeSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`\n]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 3) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-1 py-0.5 font-mono text-[11px] text-[var(--aegis-accent)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
