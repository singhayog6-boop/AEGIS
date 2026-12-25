// Single decision point for the active AI provider.
// Priority when configured: FreeLLMAPI (unified key, auto model/rotation) -> OpenRouter -> local (explicit opt-in) -> Gemini -> deterministic.
import type { DatabaseSync } from 'node:sqlite';
import { AI_LIMITS } from '../config.ts';
import { logEvent } from '../logger.ts';
import { deactivateOpenRouter, getQualifiedOpenRouterModel, isOpenRouterActive, restoreOpenRouterSession } from './openRouterService.ts';
import { isFreeLlmApiActive, getFreeLlmApiModel, restoreFreeLlmApiSession } from './freeLlmApiService.ts';
import { ensureLocalModel, hasExplicitLocalModel } from './localModelService.ts';
import { getLastAiExecution, noteAiExecution } from './aiExecutionState.ts';

export type AiProvider = 'freellmapi' | 'openrouter' | 'local' | 'gemini' | 'deterministic';

export interface ActiveAiDescription {
  provider: AiProvider;
  model: string | null;
  stage?: string;
  runId?: string;
  live?: boolean;
  // Provider/model the user configured (e.g. connected OpenRouter). Shown
  // alongside a live stage so a deliberate local stage (route review) is
  // never mistaken for a silent provider switch.
  configuredProvider?: AiProvider;
  configuredModel?: string | null;
}

async function resolveConfiguredAi(db?: DatabaseSync): Promise<ActiveAiDescription> {
  // Restore persisted keys first -- otherwise a fresh server would wrongly report deterministic until someone opens AI Setup.
  if (db) {
    await restoreOpenRouterSession(db);
    restoreFreeLlmApiSession(db);
  }
  if (isFreeLlmApiActive()) return { provider: 'freellmapi', model: getFreeLlmApiModel() || 'auto' };
  if (isOpenRouterActive()) return { provider: 'openrouter', model: getQualifiedOpenRouterModel() || null };
  const local = await ensureLocalModel(true);
  if (local) return { provider: 'local', model: local };
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { provider: 'gemini', model: AI_LIMITS.defaultFreeModel || 'configured' };
  }
  return { provider: 'deterministic', model: null };
}

export async function describeActiveAi(db?: DatabaseSync): Promise<ActiveAiDescription> {
  const live = getLastAiExecution();
  if (live) {
    let configured: ActiveAiDescription | undefined;
    try {
      configured = await resolveConfiguredAi(db);
    } catch {
      configured = undefined;
    }
    return {
      provider: live.provider as AiProvider,
      model: live.model,
      stage: live.stage,
      runId: live.runId,
      live: true,
      configuredProvider: configured?.provider,
      configuredModel: configured?.model ?? null,
    };
  }
  return resolveConfiguredAi(db);
}

export function isFatalProviderError(reason: string): boolean {
  return /HTTP 40[123]\b|no credits|key rejected|not qualified|invalid api key/i.test(reason);
}

// Transient failures (429 rate limit, 502/503 upstream, timeouts, shape
// errors) are worth ONE retry against OpenRouter itself — free-tier limits
// reset within seconds — and never justify a silent switch to local.
export function isTransientProviderError(reason: string): boolean {
  if (isFatalProviderError(reason)) return false;
  return /HTTP 429\b|rate.?limit|HTTP 502\b|HTTP 503\b|upstream|temporarily unavailable|did not respond|request deadline|timed?\s?out|ECONNRESET|ETIMEDOUT|fetch failed|network/i.test(reason);
}

// Local fallback is only worth its (large) latency when the owner explicitly
// configured a local model (AEGIS_LOCAL_REVIEW_MODEL), or the cloud failure
// is fatal (auth/quota). An auto-detected Ollama model cached during route
// review does NOT count as explicit — that was the silent OpenRouter->local
// redirect. Transient errors degrade to deterministic output for that stage
// instead of burning ~90s on a slow local call.
export async function shouldUseLocalFallback(_reason: string): Promise<boolean> {
  // A local model is NEVER an implicit fallback. Only an owner who explicitly
  // sets AEGIS_LOCAL_REVIEW_MODEL opts in; everyone else degrades to
  // deterministic output with a coverage note when OpenRouter is unavailable.
  return hasExplicitLocalModel();
}

export async function chooseAiProvider(
  db: DatabaseSync,
  context?: { projectId?: string; runId?: string; stage?: string },
): Promise<AiProvider> {
  const { provider, model } = await resolveConfiguredAi(db);
  noteAiExecution({ provider, model, stage: context?.stage, runId: context?.runId });
  logEvent({
    level: 'info',
    ...context,
    event: 'ai_provider_selected',
    detail: `${provider}${model ? ` · ${model}` : ''}${provider === 'deterministic' ? ' | no model configured' : ''}`,
  });
  return provider;
}

export function fallBackFromOpenRouter(db: DatabaseSync, reason: string): void {
  // Only auth/quota failures deactivate the connector. Rate limits (429),
  // upstream outages (502/503), timeouts and output-shape errors are transient:
  // this stage falls back to local, but the next stage retries OpenRouter.
  const fatal = isFatalProviderError(reason);
  if (fatal) deactivateOpenRouter(db, reason);
  logEvent({
    level: 'warn',
    event: 'ai_provider_fallback',
    detail: fatal
      ? `openrouter fatal failure, connector deactivated | ${reason.slice(0, 300)}`
      : `openrouter transient failure, connector stays active; next stage retries OpenRouter (local only if explicitly configured) | ${reason.slice(0, 300)}`,
  });
}
