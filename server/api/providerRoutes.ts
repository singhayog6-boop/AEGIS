import type { DatabaseSync } from 'node:sqlite';
import type { Router } from 'express';
import { changeGeminiKey, getProviderStatus, testGeminiConnection } from '../ai/geminiService.ts';
import { changeOpenRouterKey, getOpenRouterStatus, isOpenRouterActive, testOpenRouterConnection } from '../ai/openRouterService.ts';
import { changeFreeLlmApiKey, getFreeLlmApiStatus, isFreeLlmApiActive, testFreeLlmApiConnection } from '../ai/freeLlmApiService.ts';
import { describeActiveAi } from '../ai/providerRouter.ts';
import { consentSummary } from '../security/consent.ts';

// Provider configuration endpoints (Gemini legacy key, OpenRouter free-model
// connector, provider status/test, model usage). Extracted from routes.ts so
// the router composition stays readable; the router-wide auth guard in
// routes.ts still applies because these are registered on the same router.
export function registerProviderRoutes(router: Router, db: DatabaseSync): void {
  router.route('/provider/key').put(async (req,res)=>{
    const key=typeof req.body?.key==='string'? req.body.key.trim() : '';
    if(!req.is('application/json') || !/^[!-~]{20,256}$/.test(key)){
      res.status(400).json({error:'Enter a valid Gemini API key.'});return;
    }
    try { res.json(await changeGeminiKey(db,key)); }
    catch(e){
      const busy=(e as Error).message==='busy';
      res.status(busy?409:400).json({error:busy?'Wait for the current Gemini request to finish.':'Could not list Gemini models. Check the key, permissions and connection. Previous settings are unchanged.'});
    }
  }).delete(async (_req,res)=>{
    try {res.json(await changeGeminiKey(db,null))}
    catch {res.status(409).json({error:'Wait for the current Gemini request to finish.'})}
  });

  // Provider Status & Connection Test
  router.get('/provider/status', async (_req, res) => {
    res.json(await getProviderStatus(db));
  });

  router.post('/provider/test', async (req, res) => {
    const model = typeof req.body?.model === 'string' ? req.body.model : undefined;
    const current=await getProviderStatus(db);
    if(current.sessionKey && (req.body?.confirmed!==true || !current.availableModels.some(m=>m.id===model))){
      res.status(400).json({error:'Select a listed model and confirm free access first.'});return;
    }
    const status = await testGeminiConnection(db, model);
    res.json(status);
  });

  // OpenRouter connector (free models only) — key is entered manually in the UI.
  router.route('/provider/openrouter/key').put(async (req, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    if (!req.is('application/json') || !/^sk-or-[!-~]{16,256}$/.test(key)) {
      res.status(400).json({ error: 'Enter a valid OpenRouter API key (sk-or-...).' });
      return;
    }
    try {
      res.json(await changeOpenRouterKey(db, key));
    } catch (e) {
      const busy = (e as Error).message === 'busy';
      const detail = (e as Error).message || '';
      res.status(busy ? 409 : 400).json({
        error: busy
          ? 'Wait for the current OpenRouter request to finish.'
          : /HTTP|rate limit|free/i.test(detail)
            ? detail
            : 'Could not list free models on OpenRouter. Check the key and connection. Previous settings are unchanged.',
      });
    }
  }).delete(async (_req, res) => {
    try {
      res.json(await changeOpenRouterKey(db, null));
    } catch {
      res.status(409).json({ error: 'Wait for the current OpenRouter request to finish.' });
    }
  });

  router.get('/provider/openrouter/status', async (_req, res) => {
    res.json(await getOpenRouterStatus(db));
  });

  // Which AI is actually in use right now (OpenRouter model, local Ollama model,
  // Gemini, or deterministic-only) — shown live in the Analysis header.
  router.get('/provider/active', async (_req, res) => {
    res.json(await describeActiveAi(db));
  });

  router.post('/provider/openrouter/test', async (req, res) => {
    const model = typeof req.body?.model === 'string' ? req.body.model : undefined;
    const current = await getOpenRouterStatus(db);
    if (current.sessionKey && (req.body?.confirmed !== true || !current.availableModels.some((m) => m.id === model))) {
      res.status(400).json({ error: 'Select a listed free model and confirm access first.' });
      return;
    }
    res.json(await testOpenRouterConnection(db, model));
  });

  // FreeLLMAPI connector (unified key, auto model, provider rotation handled by FreeLLMAPI).
  router.route('/provider/freellmapi/key').put(async (req, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    const baseUrl = typeof req.body?.baseUrl === 'string' ? req.body.baseUrl.trim() : undefined;
    if (!req.is('application/json') || key.length < 8 || key.length > 512) {
      res.status(400).json({ error: 'Enter a valid FreeLLMAPI unified key.' });
      return;
    }
    try {
      res.json(await changeFreeLlmApiKey(db, key, baseUrl || null));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Could not save FreeLLMAPI key.' });
    }
  }).delete(async (_req, res) => {
    res.json(await changeFreeLlmApiKey(db, null));
  });

  router.get('/provider/freellmapi/status', async (_req, res) => {
    res.json(await getFreeLlmApiStatus(db));
  });

  router.post('/provider/freellmapi/test', async (_req, res) => {
    res.json(await testFreeLlmApiConnection(db));
  });

  // Exactly what can leave this machine, from real state (never marketing text).
  router.get('/privacy/transfer-summary', async (_req, res) => {
    const [gemini, openRouter, freeLlm] = await Promise.all([getProviderStatus(db), getOpenRouterStatus(db), getFreeLlmApiStatus(db)]);
    res.json({
      providers: {
        openrouter: { configured: Boolean(openRouter.configured), active: isOpenRouterActive() },
        gemini: { configured: Boolean(gemini.configured) },
        freellmapi: { configured: Boolean(freeLlm.configured), active: isFreeLlmApiActive(), baseUrl: freeLlm.baseUrl, model: freeLlm.selectedModel },
        local: { optIn: Boolean(process.env.AEGIS_LOCAL_REVIEW_MODEL?.trim()) },
      },
      projects: consentSummary(db),
      policy: {
        requiresPerProjectConsent: true,
        sendsSourceToProvider: true,
        sendsTelemetry: false,
        keepsLogsLocal: true,
      },
    });
  });

  router.get('/provider/usage', (req, res) => {
    const runId=typeof req.query.runId==='string'?req.query.runId:undefined;
    const rows=(runId
      ? db.prepare('SELECT * FROM model_usage WHERE run_id=? ORDER BY created_at DESC,id DESC LIMIT 10').all(runId)
      : db.prepare('SELECT * FROM model_usage ORDER BY created_at DESC,id DESC LIMIT 50').all()
    ) as Array<Record<string, unknown>>;
    res.json({
      usage: rows.map((r) => ({
        id: String(r.id),
        runId: r.run_id ? String(r.run_id) : null,
        projectId: r.project_id ? String(r.project_id) : null,
        responsibility: String(r.responsibility),
        model: String(r.model),
        latencyMs: Number(r.latency_ms),
        ttftMs: r.ttft_ms !== null ? Number(r.ttft_ms) : null,
        promptTokens: r.prompt_tokens !== null ? Number(r.prompt_tokens) : null,
        outputTokens: r.output_tokens !== null ? Number(r.output_tokens) : null,
        success: Number(r.success) === 1,
        errorMessage: r.error_message ? String(r.error_message) : null,
        createdAt: String(r.created_at),
      })),
    });
  });
}
