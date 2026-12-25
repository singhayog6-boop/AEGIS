import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { Router } from 'express';
import { CreateConversationSchema, SendMessageSchema } from '../../shared/contracts.ts';
import { STORAGE_PATHS } from '../config.ts';
import { getSystemSettings } from '../db/database.ts';
import {
  loadCapabilitiesForRun,
  loadFileIntelList,
  loadFindingsForRun,
  loadImportedFiles,
  loadSnapshotRecord,
} from '../jobs/jobOrchestrator.ts';
import { readVerifiedSource } from '../security/verifiedSource.ts';
import { redactSecrets } from '../security/secretRedactor.ts';
import { mayTransfer } from '../security/consent.ts';
import { streamProjectAskAi } from '../ai/geminiService.ts';
import { isOpenRouterActive, streamProjectAskAiViaOpenRouter } from '../ai/openRouterService.ts';
import { isFreeLlmApiActive, streamProjectAskAiViaFreeLlmApi } from '../ai/freeLlmApiService.ts';
import { ensureLocalModel, streamProjectAskAiViaLocal } from '../ai/localModelService.ts';
import { fallBackFromOpenRouter } from '../ai/providerRouter.ts';
import { logEvent } from '../logger.ts';

// Conversation and Ask AI endpoints. Registered on the main router, so the
// router-wide auth guard and the :projectId/:conversationId ownership checks in
// routes.ts still apply.
export function registerConversationRoutes(router: Router, db: DatabaseSync): void {
  router.get('/projects/:projectId/conversations', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const rows = db
      .prepare('SELECT * FROM conversations WHERE project_id = ? ORDER BY updated_at DESC')
      .all(req.params.projectId) as Array<{
      id: string;
      project_id: string;
      title: string;
      model: string;
      created_at: string;
      updated_at: string;
    }>;

    const list = rows
      .filter((c) => !search || c.title.toLowerCase().includes(search))
      .map((c) => ({
        id: c.id,
        projectId: c.project_id,
        title: c.title,
        model: c.model,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      }));
    res.json({ conversations: list });
  });

  router.post('/projects/:projectId/conversations', (req, res) => {
    const parsed = CreateConversationSchema.safeParse({
      projectId: req.params.projectId,
      title: req.body?.title,
      model: req.body?.model,
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid conversation payload' });
      return;
    }

    const settings = getSystemSettings(db);
    const pinned=db.prepare('SELECT id FROM snapshots WHERE project_id=? ORDER BY created_at DESC LIMIT 1').get(parsed.data.projectId);
    if(!pinned){res.sendStatus(404);return}
    const id = `cnv_${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    const title = parsed.data.title || 'Project Engineering Discussion';
    const model = parsed.data.model || settings.selectedModel;

    db.prepare(
      `INSERT INTO conversations (id, project_id, title, model, created_at, updated_at,snapshot_id) VALUES (?, ?, ?, ?, ?, ?,?)`,
    ).run(id, parsed.data.projectId, title, model, now, now,pinned.id);

    res.status(201).json({
      conversation: {
        id,
        projectId: parsed.data.projectId,
        title,
        model,
        createdAt: now,
        updatedAt: now,
      },
    });
  });

  // Messages cascade with the conversation (foreign keys are enabled on the
  // real database connection).
  router.delete('/conversations/:conversationId', (req, res) => {
    const conversation = db.prepare('SELECT id FROM conversations WHERE id=?').get(req.params.conversationId);
    if (!conversation) { res.status(404).json({ error: 'Conversation not found.' }); return; }
    db.prepare('DELETE FROM conversations WHERE id=?').run(req.params.conversationId);
    res.json({ deleted: true });
  });

  router.get('/conversations/:conversationId/messages', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(req.params.conversationId) as Array<Record<string, unknown>>;

    res.json({
      messages: rows.map((m) => ({
        id: String(m.id),
        conversationId: String(m.conversation_id),
        role: m.role as 'user' | 'assistant',
        content: String(m.content),
        citations: JSON.parse(String(m.citations_json || '[]')),
        attachmentNames: JSON.parse(String(m.attachment_names_json || '[]')),
        modelUsed: m.model_used ? String(m.model_used) : null,
        latencyMs: m.latency_ms !== null ? Number(m.latency_ms) : null,
        tokenCount: m.token_count !== null ? Number(m.token_count) : null,
        error: m.error ? String(m.error) : null,
        createdAt: String(m.created_at),
      })),
    });
  });

  router.post(['/conversations/:conversationId/messages/stream', '/conversations/:conversationId/messages/local'], async (req, res) => {
    const localOnly = req.path.endsWith('/local');
    const conv = db
      .prepare('SELECT * FROM conversations WHERE id = ?')
      .get(req.params.conversationId) as
      | { id: string; project_id: string; snapshot_id:string; model: string; title: string }
      | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    const parsed = SendMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message payload' });
      return;
    }

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(conv.project_id) as
      | { id: string; name: string }
      | undefined;
    const snap = db
      .prepare('SELECT * FROM snapshots WHERE project_id = ? AND id=?')
      .get(conv.project_id,conv.snapshot_id) as
      | { id: string; storage_rel_path: string; detected_stack_json: string }
      | undefined;
    const latestRun = db
      .prepare('SELECT id FROM analysis_runs WHERE project_id = ? AND snapshot_id=? ORDER BY created_at DESC LIMIT 1')
      .get(conv.project_id,conv.snapshot_id) as { id: string } | undefined;

    if (!project || !snap) {
      res.status(400).json({ error: 'Project snapshot context is unavailable.' });
      return;
    }

    if(!localOnly && !mayTransfer(db,project.id,snap.id)){res.status(403).json({error:'Snapshot cloud consent required'});return}
    const attachments = parsed.data.attachments || [];
    if (localOnly && attachments.length) {
      res.status(400).json({error:'Saved project data mode accepts text questions and uses the indexed snapshot.'});
      return;
    }
    const userMsgId = `msg_${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    const redactedQuestion = redactSecrets(parsed.data.content).redactedText;

    db.prepare(
      `INSERT INTO messages (id, conversation_id, role, content, attachment_names_json, created_at)
       VALUES (?, ?, 'user', ?, ?, ?)`,
    ).run(
      userMsgId,
      conv.id,
      redactedQuestion,
      JSON.stringify(attachments.map((a) => a.name)),
      now,
    );

    if (conv.title === 'Project Engineering Discussion') {
      db.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?').run(
        redactedQuestion.slice(0, 64),
        now,
        conv.id,
      );
    }

    if (localOnly) {
      const snapshot = loadSnapshotRecord(db, snap.id);
      const indexed = loadFileIntelList(db, snap.id);
      const question = redactedQuestion.toLowerCase();
      const tokens = [...new Set(question.match(/[a-z0-9_./-]{3,}/g) ?? [])].slice(0, 48);
      const related = indexed.map(file => {
        const pathText = file.relativePath.toLowerCase();
        const symbols = [...file.relatedRoutes, ...file.functions, ...file.classes, ...file.components].join(' ').toLowerCase();
        const score = tokens.reduce((sum, token) => sum + (pathText.includes(token) ? 3 : 0) + (symbols.includes(token) ? 1 : 0), 0);
        return {file, score};
      }).filter(item => item.score > 0).sort((first, second) => second.score - first.score).slice(0, 5);
      const includeOverview = /architect|overview|stack|entry point|project|purpose|workflow|samjh/.test(question);
      const includeFindings = /issue|finding|defect|bug|review|problem/.test(question);
      const findings = includeFindings && latestRun ? loadFindingsForRun(db, latestRun.id).slice(0, 5) : [];
      const evidencePaths = new Set(indexed.map(file => file.relativePath));
      const citationPaths = [...new Set([...related.map(item => item.file.relativePath),
        ...findings.flatMap(finding => finding.affectedFiles)])].filter(file => evidencePaths.has(file)).slice(0, 8);
      const sections = [
        'Saved project evidence (local lookup, no cloud call).',
        ...(includeOverview && snapshot ? [
          `Project: ${project.name}. Indexed files: ${indexed.length}.`,
          `Detected stack: ${(JSON.parse(snap.detected_stack_json || '[]') as string[]).join(', ') || 'Unknown'}.`,
          ...(snapshot.projectPurpose ? [`Saved purpose: ${snapshot.projectPurpose}`] : []),
        ] : []),
        ...related.map(({file}) => `- ${file.relativePath}${file.relatedRoutes.length ? ' - routes: ' + file.relatedRoutes.slice(0, 3).join(', ') : ''}`),
        ...findings.map(finding => `- ${finding.confidence}: ${finding.title} (${finding.affectedFiles.join(', ')})`),
      ];
      if (sections.length === 1) sections.push('No matching saved evidence was found for this question. Ask about the project stack, recorded findings, or a specific file or route.');
      const content = sections.join('\n\n');
      const assistantId = `msg_${crypto.randomBytes(6).toString('hex')}`;
      const citations = citationPaths.map(filePath => ({filePath, label:'Indexed snapshot'}));
      const completedAt = new Date().toISOString();
      db.prepare(`
        INSERT INTO messages (id, conversation_id, role, content, citations_json, model_used, created_at)
        VALUES (?, ?, 'assistant', ?, ?, 'saved-project-data', ?)
      `).run(assistantId, conv.id, content, JSON.stringify(citations), completedAt);
      db.prepare('UPDATE conversations SET updated_at=? WHERE id=?').run(completedAt, conv.id);
      res.json({messageId:assistantId});
      return;
    }

    // Build evidence-grounded snippets matching keywords in user question
    const meaningfulFiles = loadImportedFiles(db, snap.id).filter((f) => !f.excluded);
    const findings = latestRun ? loadFindingsForRun(db, latestRun.id) : [];
    const capabilities = latestRun ? loadCapabilitiesForRun(db, latestRun.id) : [];
    const tokens = redactedQuestion
      .toLowerCase()
      .split(/[^a-z0-9_./-]+/)
      .filter((t) => t.length >= 3).slice(0,64);

    const index=new Map(loadFileIntelList(db,snap.id).map(f=>[f.relativePath,[...f.functions,...f.classes,...f.components,...f.imports,...f.relatedRoutes].join(' ').toLowerCase()]));
    const scoredFiles = meaningfulFiles
      .map((f) => {
        const lower = f.relativePath.toLowerCase();
        let score = 0;
        for (const tok of tokens) {
          if(index.get(f.relativePath)?.includes(tok)) score+=2;
          if (lower.includes(tok)) score += 3;
        }
        if (findings.some((fn) => fn.affectedFiles.includes(f.relativePath))) score += 1;
        return { file: f, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const sourceRoot = path.resolve(STORAGE_PATHS.root, snap.storage_rel_path, 'source');
    const relevantSnippets: Array<{ path: string; content: string }> = [];
    for (const item of scoredFiles) {
      const abs = path.resolve(sourceRoot, item.file.relativePath);
      if (abs.startsWith(sourceRoot + path.sep) && fs.existsSync(abs)) {
        try {
          const content=readVerifiedSource(sourceRoot,item.file.relativePath,item.file.sizeBytes,item.file.sha256);
          relevantSnippets.push({path:item.file.relativePath,content:content.redactedText});
        } catch {
          // ignore unreadable
        }
      }
    }

    const historyRows = db
      .prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(conv.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    const chosenModel = parsed.data.model || conv.model;
    const filesSummary = `Stack: ${JSON.parse(snap.detected_stack_json || '[]').join(', ')} | Meaningful files (${meaningfulFiles.length}): ${meaningfulFiles
      .slice(0, 45)
      .map((f) => f.relativePath)
      .join(', ')}`;

    // Explicit UI choice wins; otherwise prefer FreeLLMAPI when active, then OpenRouter.
    const aiProvider = parsed.data.provider === 'freellmapi' || (!parsed.data.provider && isFreeLlmApiActive())
      ? 'freellmapi'
      : (parsed.data.provider === 'openrouter' || (!parsed.data.provider && isOpenRouterActive()) ? 'openrouter' : 'gemini');
    const aiParams = {
      db,
      projectId: project.id,
      projectName: project.name,
      snapshotId: snap.id,
      model: chosenModel,
      userQuestion: redactedQuestion,
      history: historyRows.slice(0, -1),
      attachments,
      filesSummary,
      findings,
      capabilities,
      relevantSnippets,
      abortSignal: abortController.signal,
    };
    const localParams = {
      db: aiParams.db,
      projectId: aiParams.projectId,
      snapshotId: aiParams.snapshotId,
      userQuestion: aiParams.userQuestion,
      filesSummary: aiParams.filesSummary,
      findings: aiParams.findings,
      capabilities: aiParams.capabilities,
      relevantSnippets: aiParams.relevantSnippets,
      abortSignal: aiParams.abortSignal,
    };
    const useLocal = async (auto = false) => {
      if (!(await ensureLocalModel(auto))) return streamProjectAskAi(aiParams);
      return streamProjectAskAiViaLocal(localParams);
    };
    // Never switch providers silently. If the selected OpenRouter model fails,
    // surface that real error instead of falling into the Gemini path.
    async function* withLocalFallback() {
      let emitted = false;
      if (aiProvider === 'freellmapi') {
        if (!isFreeLlmApiActive()) {
          yield { type: 'error' as const, message: 'FreeLLMAPI is not connected. Add your unified key in AI Setup.' };
          return;
        }
        for await (const ev of streamProjectAskAiViaFreeLlmApi({
          db: aiParams.db,
          projectId: aiParams.projectId,
          projectName: aiParams.projectName,
          snapshotId: aiParams.snapshotId,
          userQuestion: aiParams.userQuestion,
          history: aiParams.history.slice(0, -1) as any,
          filesSummary: aiParams.filesSummary,
          findings: aiParams.findings as any,
          capabilities: aiParams.capabilities as any,
          relevantSnippets: aiParams.relevantSnippets,
          abortSignal: aiParams.abortSignal,
        })) {
          if (ev.type === 'chunk') emitted = true;
          if (ev.type === 'error' && !emitted) {
            yield { type: 'error' as const, message: `FreeLLMAPI failed: ${ev.message}` };
            return;
          }
          yield ev;
        }
        return;
      }
      if (aiProvider === 'openrouter') {
        if (!isOpenRouterActive()) {
          yield { type: 'error' as const, message: 'OpenRouter is not connected. Configure it in AI Setup.' };
          return;
        }
        for await (const ev of streamProjectAskAiViaOpenRouter(aiParams)) {
          if (ev.type === 'chunk') emitted = true;
          if (ev.type === 'error' && !emitted) {
            fallBackFromOpenRouter(db, `Ask AI failed: ${ev.message}`);
            yield { type: 'error' as const, message: `OpenRouter failed: ${ev.message}` };
            return;
          }
          yield ev;
        }
        return;
      }
      yield* await useLocal();
    }
    const aiStream = withLocalFallback();

    let accumulated = '';
    try {
      for await (const ev of aiStream) {
        if (ev.type === 'chunk') {
          accumulated += ev.text;
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: ev.text })}\n\n`);
        } else if (ev.type === 'done') {
          const assistantId = `msg_${crypto.randomBytes(6).toString('hex')}`;
          const doneAt = new Date().toISOString();
          db.prepare(
            `INSERT INTO messages (id, conversation_id, role, content, citations_json, model_used, latency_ms, token_count, created_at)
             VALUES (?, ?, 'assistant', ?, ?, ?, ?, ?, ?)`,
          ).run(
            assistantId,
            conv.id,
            accumulated,
            JSON.stringify(ev.citations),
            chosenModel,
            ev.latencyMs,
            ev.tokenCount,
            doneAt,
          );
          db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(doneAt, conv.id);
          res.write(
            `data: ${JSON.stringify({
              type: 'done',
              messageId: assistantId,
              citations: ev.citations,
              latencyMs: ev.latencyMs,
              tokenCount: ev.tokenCount,
            })}\n\n`,
          );
        } else if (ev.type === 'error') {
          const assistantId = `msg_${crypto.randomBytes(6).toString('hex')}`;
          db.prepare(
            `INSERT INTO messages (id, conversation_id, role, content, model_used, error, created_at)
             VALUES (?, ?, 'assistant', ?, ?, ?, ?)`,
          ).run(assistantId, conv.id, '', chosenModel, ev.message, new Date().toISOString());
          res.write(`data: ${JSON.stringify({ type: 'error', message: ev.message })}\n\n`);
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Streaming failed unexpectedly.';
      logEvent({
        level: 'error',
        requestId: req.requestId,
        projectId: project.id,
        event: 'ask_ai.stream_unhandled',
        detail: errMsg,
      });
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: errMsg })}\n\n`);
      }
    } finally {
      // Closing the generator runs its finally block, releasing the provider
      // lock even when the client disconnects mid-stream.
      try { await aiStream.return?.(); } catch { /* best effort cleanup */ }
      if (!res.writableEnded) {
        res.end();
      }
    }
  });
}
