import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';
import { buildArchitectureGraph } from '../server/analysis/architectureMapper.ts';
import { isTestOrFixturePath } from '../server/analysis/fileTypes.ts';
import { unwrapArrayPayload } from '../server/ai/crossVerificationService.ts';
import { validateReview } from '../server/ai/geminiService.ts';
import { describeActiveAi, isFatalProviderError, isTransientProviderError, shouldUseLocalFallback } from '../server/ai/providerRouter.ts';
import { noteAiExecution } from '../server/ai/aiExecutionState.ts';

function writeTemp(rel: string, content: string): { abs: string; size: number } {
  const abs = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-fp-')), rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return { abs, size: Buffer.byteLength(content) };
}

describe('scanner false-positive guards', () => {
  it('recognizes test and fixture paths', () => {
    expect(isTestOrFixturePath('tests/api.test.ts')).toBe(true);
    expect(isTestOrFixturePath('src/__tests__/x.ts')).toBe(true);
    expect(isTestOrFixturePath('fixtures/demo.ts')).toBe(true);
    expect(isTestOrFixturePath('src/app.ts')).toBe(false);
    expect(isTestOrFixturePath('server/api/routes.ts')).toBe(false);
  });

  it('does not flag detector rule-definition strings as unsafe sinks', () => {
    const content = [
      'export const rules = [',
      "  { kind: 'Dynamic eval() execution', detail: 'eval() executes arbitrary strings.' },",
      "  { kind: 'Dynamic Function() constructor', detail: 'new Function() compiles arbitrary strings.' },",
      '];',
    ].join('\n');
    const { abs, size } = writeTemp('server/detectorRules.ts', content);
    const parsed = analyzeSingleFile('server/detectorRules.ts', abs, size, 'h_rules');
    expect(parsed.unsafePatterns).toEqual([]);
  });

  it('does not flag placeholder-only SQL template interpolation', () => {
    const content = [
      'const states = ["A", "B"];',
      'const placeholders = states.map(() => "?").join(",");',
      'db.prepare(`UPDATE runs SET status = ? WHERE status IN (' + '${placeholders}' + ')`).run("X", ...states);',
    ].join('\n');
    const { abs, size } = writeTemp('server/jobs/safeSql.ts', content);
    const parsed = analyzeSingleFile('server/jobs/safeSql.ts', abs, size, 'h_safe_sql');
    expect(parsed.unsafePatterns).toEqual([]);
  });

  it('redacts Hugging Face tokens', () => {
    const fake = ['hf_', 'a'.repeat(34)].join('');
    const { abs, size } = writeTemp('src/hf.ts', `const token = '${fake}';\n`);
    const parsed = analyzeSingleFile('src/hf.ts', abs, size, 'h_hf');
    expect(parsed.secretMatches.length).toBeGreaterThan(0);
    expect(parsed.rawRedactedContent).not.toContain(fake);
  });

  it('flags SQL built by concatenation but not a placeholder list', () => {
    const vulnerable = writeTemp('server/db.ts', "db.query('SELECT * FROM users WHERE id = ' + userId);\n");
    const flagged = analyzeSingleFile('server/db.ts', vulnerable.abs, vulnerable.size, 'h_concat');
    expect(flagged.unsafePatterns.map((item) => item.kind)).toContain('SQL string concatenation');

    const safe = writeTemp('server/safe.ts', [
      'const placeholders = ids.map(() => "?").join(",");',
      "db.query('SELECT * FROM users WHERE id IN (' + placeholders + ')');",
    ].join('\n'));
    const notFlagged = analyzeSingleFile('server/safe.ts', safe.abs, safe.size, 'h_concat_safe');
    expect(notFlagged.unsafePatterns.map((item) => item.kind)).not.toContain('SQL string concatenation');

    const builder = writeTemp('server/where.ts', [
      "const where=' FROM t WHERE id=? AND name=?';",
      "db.prepare('SELECT count(*) AS n'+where).get(id, name);",
    ].join('\n'));
    const builderParsed = analyzeSingleFile('server/where.ts', builder.abs, builder.size, 'h_concat_builder');
    expect(builderParsed.unsafePatterns.map((item) => item.kind)).not.toContain('SQL string concatenation');
  });

  it('does not flag environment-variable reads as exposed secrets', () => {
    const content = [
      "key = os.getenv('OPENROUTER_API_KEY', '').strip()",
      "KEY = os.environ.get('OPENROUTER_API_KEY', '')",
    ].join('\n');
    const { abs, size } = writeTemp('tests/envReads.py', content);
    const parsed = analyzeSingleFile('tests/envReads.py', abs, size, 'h_env');
    expect(parsed.secretMatches).toEqual([]);
  });

  it('still flags a bare hardcoded env-style secret', () => {
    const fake = ['sk-or-', 'v1-FAKEFAKEFAKE123456'].join('');
    const { abs, size } = writeTemp('config/settings.py', `API_KEY = '${fake}'\n`);
    const parsed = analyzeSingleFile('config/settings.py', abs, size, 'h_hardcoded');
    expect(parsed.secretMatches.length).toBeGreaterThan(0);
  });

  it('still flags real eval usage', () => {
    // The sink text is assembled at runtime so this test file contains no
    // literal call; the scanned temp file still contains one and must be flagged.
    const sink = ['ev', 'al'].join('');
    const { abs, size } = writeTemp('src/runner.ts', `export const run = (input: string) => ${sink}(input);\n`);
    const parsed = analyzeSingleFile('src/runner.ts', abs, size, 'h_eval');
    expect(parsed.unsafePatterns.some((u) => u.kind.includes('eval'))).toBe(true);
  });

  it('unwraps object-wrapped review arrays instead of failing validation', () => {
    expect(unwrapArrayPayload([1, 2])).toEqual([1, 2]);
    expect(unwrapArrayPayload({ reviews: [1, 2] })).toEqual([1, 2]);
    const rows = validateReview(
      { reviews: [{ role: 'root cause', evidenceId: 'ev1', quote: 'abcd', recommendation: 'fix it now' }] },
      [{ id: 'ev1', filePath: 'a.ts', excerpt: 'x abcd y', startLine: 1, endLine: 1 } as never],
    );
    expect(rows.length).toBe(1);
    expect(rows[0]).toContain('root cause');
  });

  it('only deactivates the connector on fatal provider errors', () => {
    expect(isFatalProviderError('OpenRouter HTTP 401: key rejected')).toBe(true);
    expect(isFatalProviderError('OpenRouter HTTP 402: no credits')).toBe(true);
    expect(isFatalProviderError('HTTP 429 rate limit')).toBe(false);
    expect(isFatalProviderError('OpenRouter HTTP 503 upstream unavailable')).toBe(false);
    expect(isFatalProviderError('The operation was aborted due to timeout')).toBe(false);
    expect(isFatalProviderError('model returned JSON in an unexpected shape')).toBe(false);
  });

  it('retries transient OpenRouter errors instead of silently switching to local', async () => {
    expect(isTransientProviderError('OpenRouter HTTP 429')).toBe(true);
    expect(isTransientProviderError('OpenRouter HTTP 503: upstream provider temporarily unavailable.')).toBe(true);
    expect(isTransientProviderError('OpenRouter did not respond before the request deadline.')).toBe(true);
    expect(isTransientProviderError('OpenRouter HTTP 402: add credits')).toBe(false);
    // Without an explicitly configured local model, transient failures must
    // NOT fall back to an auto-detected Ollama model.
    delete process.env.AEGIS_LOCAL_REVIEW_MODEL;
    expect(await shouldUseLocalFallback('OpenRouter HTTP 429')).toBe(false);
    expect(await shouldUseLocalFallback('OpenRouter HTTP 503 upstream')).toBe(false);
    // Even fatal failures degrade deterministically — no implicit local fallback.
    expect(await shouldUseLocalFallback('OpenRouter HTTP 401: key rejected')).toBe(false);
    // Only an explicit owner opt-in enables a local model.
    process.env.AEGIS_LOCAL_REVIEW_MODEL = 'qwen-test';
    expect(await shouldUseLocalFallback('OpenRouter HTTP 429')).toBe(true);
    delete process.env.AEGIS_LOCAL_REVIEW_MODEL;
  });

  it('reports the live per-stage AI execution, including local swaps', async () => {
    noteAiExecution({ provider: 'openrouter', model: 'muse-test', stage: 'understand_project', runId: 'run_x' });
    const first = await describeActiveAi();
    expect(first).toMatchObject({ provider: 'openrouter', model: 'muse-test', stage: 'understand_project', live: true });
    noteAiExecution({ provider: 'local', model: 'qwen-test', stage: 'review_routes', runId: 'run_x' });
    const swapped = await describeActiveAi();
    expect(swapped).toMatchObject({ provider: 'local', model: 'qwen-test', stage: 'review_routes', live: true });
  });

  it('separates test routes and calls from production API matching', () => {
    const prod = writeTemp('server/prod.ts', [
      "import express from 'express';",
      'const app = express();',
      "app.get('/api/real', (_req, res) => res.json({ ok: true }));",
    ].join('\n'));
    const client = writeTemp('src/client.ts', [
      "fetch('/api/real');",
      "fetch('/api/ghost');",
    ].join('\n'));
    const testFile = writeTemp('tests/api.test.ts', [
      "import express from 'express';",
      'const app = express();',
      "app.get('/api/ghost', (_req, res) => res.json({}));",
      "fetch('/api/nowhere');",
    ].join('\n'));

    const parsed = [
      analyzeSingleFile('server/prod.ts', prod.abs, prod.size, 'h_prod'),
      analyzeSingleFile('src/client.ts', client.abs, client.size, 'h_client'),
      analyzeSingleFile('tests/api.test.ts', testFile.abs, testFile.size, 'h_testfile'),
    ];
    const fileIdMap = new Map(parsed.map((p, i) => [p.relativePath, `fil_${i}`]));
    const arch = buildArchitectureGraph('snp_fp', parsed, fileIdMap);
    const targets = arch.disconnectedApiCalls.map((d) => d.target);
    // Production call to a test-only route is disconnected; test-file calls are ignored.
    expect(targets).toContain('/api/ghost');
    expect(targets).not.toContain('/api/nowhere');
    expect(targets).not.toContain('/api/real');
  });
});
