import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/lib/api.ts';

const storage = new Map<string, string>();
const fetchMock = vi.fn();

beforeEach(() => {
  storage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('api client', () => {
  it('sends the session token and parses JSON', async () => {
    storage.set('aegis_token', 'token-1');
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ settings: { theme: 'dark' }, diagnostics: {} }), { status: 200 }));
    await api.getSettings();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get('x-aegis-token')).toBe('token-1');
  });

  it('clears the token and signals the app on 401', async () => {
    storage.set('aegis_token', 'token-1');
    let fired = 0;
    window.addEventListener('aegis:unauthorized', () => { fired += 1; });
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'Sign in required.' }), { status: 401 }));
    await expect(api.getSettings()).rejects.toThrow('Sign in required.');
    expect(storage.has('aegis_token')).toBe(false);
    expect(fired).toBe(1);
  });

  it('does not treat a failed login as an expired session', async () => {
    let fired = 0;
    window.addEventListener('aegis:unauthorized', () => { fired += 1; });
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'Invalid username or password.' }), { status: 401 }));
    await expect(api.login('user', 'wrong')).rejects.toThrow('Invalid username or password.');
    expect(fired).toBe(0);
  });

  it('surfaces Retry-After on 429', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'Local request limit exceeded' }), {
      status: 429,
      headers: { 'Retry-After': '42' },
    }));
    await expect(api.listProjects()).rejects.toThrow(/Try again in 42s/);
  });

  it('aborts a request after the timeout', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    const assertion = expect(api.getSettings()).rejects.toThrow(/timed out/i);
    await vi.advanceTimersByTimeAsync(30_000);
    await assertion;
  });
});
