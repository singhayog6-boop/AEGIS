import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

import { assertPublicHost, isPrivateHostname } from '../security/networkTarget.ts';

// Repository import is limited to plain http(s) remotes without credentials.
// Loopback and private addresses are rejected: the server runs on the user's
// machine and must not be usable as a probe into their network.
export function parseGitUrl(input: unknown): string {
  if (typeof input !== 'string' || !input.trim()) throw new Error('A repository URL is required.');
  let parsed: URL;
  try {
    parsed = new URL(input.trim());
  } catch {
    throw new Error('Repository URL is not a valid URL. Use an http(s) clone URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http(s) repository URLs are supported (no ssh, git:// or local paths).');
  }
  if (parsed.username || parsed.password) throw new Error('Repository URL must not contain credentials.');
  if (isPrivateHostname(parsed.hostname)) throw new Error('Repository URL must not target a local or private address.');
  return parsed.toString();
}

// DNS is checked separately (async) so a hostname that resolves to a private
// address is rejected before git is started.
export async function assertPublicGitUrl(url: string, lookup?: Parameters<typeof assertPublicHost>[1]): Promise<void> {
  await assertPublicHost(new URL(url).hostname, lookup);
}

export function parseBranch(input: unknown): string | null {
  if (input === null || input === undefined || input === '') return null;
  if (typeof input !== 'string') throw new Error('Branch must be a string.');
  const branch = input.trim();
  if (!branch) return null;
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch) || branch.startsWith('-') || branch.includes('..')) {
    throw new Error('Branch name contains unsupported characters.');
  }
  return branch;
}

export type GitRunner = (command: string, args: string[], options: { timeoutMs: number }) => Promise<void>;

async function defaultRunner(command: string, args: string[], options: { timeoutMs: number }): Promise<void> {
  await execFileAsync(command, args, {
    timeout: options.timeoutMs,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: 'echo' },
  });
}

export async function cloneRepository(
  options: { url: string; branch: string | null; targetDir: string },
  runner: GitRunner = defaultRunner,
): Promise<void> {
  // followRedirects=false: a redirect must not move the clone to a private host.
  const args = ['-c', 'http.followRedirects=false', 'clone', '--depth', '1', '--single-branch', '--no-tags'];
  if (options.branch) args.push('--branch', options.branch);
  args.push('--', options.url, options.targetDir);
  await runner('git', args, { timeoutMs: 120_000 });
}

// A hostile repository can contain symlinks pointing outside the clone. They
// are removed before the tree is archived.
export function removeSymlinks(root: string): number {
  let removed = 0;
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        fs.rmSync(full, { force: true });
        removed += 1;
      } else if (entry.isDirectory()) {
        walk(full);
      }
    }
  };
  walk(root);
  return removed;
}
