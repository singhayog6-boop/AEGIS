import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api.ts';

interface Props {
  needsSetup: boolean;
  onAuthenticated: (user: { id: string; username: string; role: string }) => void;
}

export function LoginScreen({ needsSetup, onAuthenticated }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (needsSetup && password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      if (needsSetup) {
        await api.setupAuth(username, password);
      }
      const result = await api.login(username, password);
      localStorage.setItem('aegis_token', result.token);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-[var(--aegis-bg)] p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--aegis-accent)]" />
          <h1 className="text-lg font-semibold text-[var(--aegis-text)]">
            {needsSetup ? 'Create local administrator' : 'Sign in to AEGIS'}
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
          {needsSetup
            ? 'Local login is being enabled. Choose a username and a password of at least 10 characters.'
            : 'Enter the credentials created by your administrator.'}
        </p>
        <label className="block text-xs text-[var(--aegis-text-secondary)]">
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            className="mt-1 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-sm text-[var(--aegis-text)]"
            required
          />
        </label>
        <label className="block text-xs text-[var(--aegis-text-secondary)]">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={needsSetup ? 'new-password' : 'current-password'}
            className="mt-1 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-sm text-[var(--aegis-text)]"
            required
          />
        </label>
        {needsSetup && (
          <label className="block text-xs text-[var(--aegis-text-secondary)]">
            Confirm password
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              className="mt-1 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2.5 py-2 text-sm text-[var(--aegis-text)]"
              required
            />
          </label>
        )}
        {error && <div className="text-xs text-[var(--aegis-critical)]">{error}</div>}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--aegis-accent)] px-3 py-2 text-xs font-semibold text-[#101216] disabled:opacity-50"
        >
          <KeyRound className="h-3.5 w-3.5" />
          {busy ? 'Please wait…' : needsSetup ? 'Create account and sign in' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
