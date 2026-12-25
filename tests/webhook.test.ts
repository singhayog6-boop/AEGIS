import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { buildRunNotification, getWebhook, parseWebhookUrl, sendWebhook, setWebhook } from '../server/notifications/webhook.ts';

function freshDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-webhook-'));
  const db = new DatabaseSync(path.join(dir, 'webhook.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  return { db, dir };
}

describe('completion webhook', () => {
  it('accepts only real http(s) URLs and allows plain http only locally', () => {
    expect(parseWebhookUrl(null)).toBeNull();
    expect(parseWebhookUrl('')).toBeNull();
    expect(parseWebhookUrl('https://hooks.example.com/services/abc')).toBe('https://hooks.example.com/services/abc');
    expect(parseWebhookUrl('http://127.0.0.1:9000/hook')).toBe('http://127.0.0.1:9000/hook');
    expect(() => parseWebhookUrl('not a url')).toThrow(/valid URL/);
    expect(() => parseWebhookUrl('ftp://example.com/x')).toThrow(/http or https/);
    expect(() => parseWebhookUrl('https://user:pass@example.com/x')).toThrow(/credentials/);
    expect(() => parseWebhookUrl('http://example.com/x')).toThrow(/https/);
    expect(() => parseWebhookUrl(42)).toThrow(/string/);
    // Private and metadata targets are rejected; a loopback receiver is allowed.
    expect(() => parseWebhookUrl('https://10.0.0.5/x')).toThrow(/private/);
    expect(() => parseWebhookUrl('https://metadata.google.internal/x')).toThrow(/private/);
    expect(() => parseWebhookUrl('https://[::ffff:10.0.0.5]/x')).toThrow(/private/);
    expect(parseWebhookUrl('http://127.0.0.1:9000/hook')).toBe('http://127.0.0.1:9000/hook');
  });

  it('stores and removes the URL', () => {
    const { db, dir } = freshDb();
    try {
      expect(getWebhook(db)).toBeNull();
      setWebhook(db, 'https://hooks.example.com/services/abc');
      expect(getWebhook(db)).toBe('https://hooks.example.com/services/abc');
      setWebhook(db, null);
      expect(getWebhook(db)).toBeNull();
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('builds one compact message per run', () => {
    const notification = buildRunNotification({
      runId: 'run_1', projectId: 'prj_1', projectName: 'Demo',
      status: 'PARTIAL', findings: 4, durationMs: 12_300,
    });
    expect(notification.text).toContain('partial coverage');
    expect(notification.text).toContain('Demo');
    expect(notification.text).toContain('run_1');
    expect(notification.text).toContain('4 finding');
    expect(notification).toMatchObject({ status: 'PARTIAL', findings: 4 });
  });

  it('delivers over the network and reports failures without throwing', async () => {
    const { db, dir } = freshDb();
    const received: string[] = [];
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        received.push(body);
        res.writeHead(received.length === 1 ? 200 : 500);
        res.end('ok');
      });
    });
    try {
      // The real fetch must never follow a redirect to a different host.
      const capturing = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }));
      setWebhook(db, 'https://hooks.example.com/services/abc');
      expect(await sendWebhook(db, { test: true }, capturing as unknown as typeof fetch)).toBe(true);
      expect((capturing.mock.calls[0] as [string, RequestInit])[1].redirect).toBe('error');

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = (server.address() as AddressInfo).port;
      setWebhook(db, `http://127.0.0.1:${port}/hook`);

      expect(await sendWebhook(db, { hello: 'world' })).toBe(true);
      expect(JSON.parse(received[0])).toEqual({ hello: 'world' });
      expect(await sendWebhook(db, { second: true })).toBe(false);

      await new Promise<void>((resolve) => server.close(() => resolve()));
      expect(await sendWebhook(db, { third: true })).toBe(false);

      setWebhook(db, null);
      expect(await sendWebhook(db, { fourth: true })).toBe(false);

      setWebhook(db, 'https://hooks.example.com/services/abc');
      const rejecting = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
      expect(await sendWebhook(db, { fifth: true }, rejecting)).toBe(false);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
