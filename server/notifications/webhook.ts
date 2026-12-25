import type { DatabaseSync } from 'node:sqlite';
import { logEvent } from '../logger.ts';
import { isLoopbackHostname, isPrivateHostname } from '../security/networkTarget.ts';

// Optional run-completion webhook (Slack/Teams-compatible JSON). Delivery is
// best effort: a broken webhook is logged and never fails an analysis.
const SETTINGS_KEY = 'notification_webhook';

export interface RunNotification {
  runId: string;
  projectId: string;
  projectName: string;
  status: string;
  findings: number;
  durationMs: number | null;
}

export function parseWebhookUrl(input: unknown): string | null {
  if (input === null || input === undefined || input === '') return null;
  if (typeof input !== 'string') throw new Error('Webhook URL must be a string.');
  const value = input.trim();
  if (!value) return null;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Webhook URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Webhook URL must use http or https.');
  if (parsed.username || parsed.password) throw new Error('Webhook URL must not contain credentials.');
  const loopback = isLoopbackHostname(parsed.hostname);
  // Plain http is only acceptable for a local receiver; anything remote must be https.
  if (parsed.protocol === 'http:' && !loopback) throw new Error('Use https for a non-local webhook.');
  // A local receiver is fine; metadata and private network services are not.
  if (!loopback && isPrivateHostname(parsed.hostname)) throw new Error('Webhook URL must not target a private or metadata address.');
  return parsed.toString();
}

export function getWebhook(db: DatabaseSync): string | null {
  const row = db.prepare('SELECT value_json FROM settings WHERE key=?').get(SETTINGS_KEY) as { value_json: string } | undefined;
  if (!row) return null;
  try {
    return parseWebhookUrl(JSON.parse(row.value_json));
  } catch {
    return null;
  }
}

export function setWebhook(db: DatabaseSync, input: unknown): string | null {
  const url = parseWebhookUrl(input);
  if (url) {
    db.prepare('INSERT OR REPLACE INTO settings (key,value_json) VALUES (?,?)').run(SETTINGS_KEY, JSON.stringify(url));
  } else {
    db.prepare('DELETE FROM settings WHERE key=?').run(SETTINGS_KEY);
  }
  return url;
}

export function buildRunNotification(input: RunNotification): Record<string, unknown> {
  const label =
    input.status === 'COMPLETED' ? 'completed'
      : input.status === 'PARTIAL' ? 'finished with partial coverage'
        : input.status === 'BLOCKED' ? 'was blocked'
          : input.status === 'FAILED' ? 'failed' : input.status.toLowerCase();
  const duration = input.durationMs !== null ? ` in ${Math.round(input.durationMs / 1000)}s` : '';
  return {
    text: `AEGIS analysis ${label}: ${input.projectName} (${input.runId}) — ${input.findings} finding(s)${duration}.`,
    ...input,
  };
}

export async function sendWebhook(
  db: DatabaseSync,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const url = getWebhook(db);
  if (!url) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
      // A redirect must not move the delivery to a different host.
      redirect: 'error',
    });
    if (!response.ok) logEvent({ level: 'warn', event: 'webhook_delivery_failed', detail: `HTTP ${response.status}` });
    return response.ok;
  } catch (err) {
    logEvent({ level: 'warn', event: 'webhook_delivery_failed', detail: err instanceof Error ? err.message : String(err) });
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function sendRunNotification(db: DatabaseSync, input: RunNotification): Promise<boolean> {
  return sendWebhook(db, buildRunNotification(input));
}
