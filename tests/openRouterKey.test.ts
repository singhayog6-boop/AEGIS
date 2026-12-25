import { describe, expect, it, vi } from 'vitest';
import { OpenRouterKeyRejectedError, verifyOpenRouterKey } from '../server/ai/openRouterService.ts';

const KEY = 'sk-or-v1-' + 'a'.repeat(24);

describe('OpenRouter key validation', () => {
  it('accepts a key that the authenticated endpoint accepts', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"data":{}}', { status: 200 }));
    await expect(verifyOpenRouterKey(KEY, fetchMock as unknown as typeof fetch)).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://openrouter.ai/api/v1/key');
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${KEY}`);
  });

  it('rejects a 401 without echoing the key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('unauthorized', { status: 401 }));
    const error = await verifyOpenRouterKey(KEY, fetchMock as unknown as typeof fetch).catch((err: Error) => err);
    expect(error).toBeInstanceOf(OpenRouterKeyRejectedError);
    expect((error as Error).message).toContain('HTTP 401');
    expect((error as Error).message).not.toContain(KEY);
  });

  it('keeps a network/upstream failure distinct from a rejection', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('oops', { status: 503 }));
    const error = await verifyOpenRouterKey(KEY, fetchMock as unknown as typeof fetch).catch((err: Error) => err);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(OpenRouterKeyRejectedError);
    expect((error as Error).message).toContain('HTTP 503');
  });
});
