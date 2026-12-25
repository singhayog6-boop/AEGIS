import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import yauzl from 'yauzl';
import { assertPublicGitUrl, cloneRepository, parseBranch, parseGitUrl, removeSymlinks } from '../server/git/gitImport.ts';
import { zipDirectory } from '../server/cli/headless.ts';

function tempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function zipEntries(zipPath: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) { reject(err); return; }
      const entries: string[] = [];
      zipfile.on('entry', (entry) => { entries.push(entry.fileName); zipfile.readEntry(); });
      zipfile.on('end', () => resolve(entries));
      zipfile.on('error', reject);
      zipfile.readEntry();
    });
  });
}

describe('git import', () => {
  it('accepts only plain http(s) remotes without credentials or private hosts', () => {
    expect(parseGitUrl('https://github.com/owner/repo.git')).toBe('https://github.com/owner/repo.git');
    for (const bad of [
      'ssh://git@github.com/owner/repo.git',
      'git@github.com:owner/repo.git',
      'file:///C:/repo',
      'C:\\repo',
      'https://user:pass@github.com/owner/repo.git',
      'http://127.0.0.1/repo.git',
      'http://localhost:3000/repo.git',
      'http://10.1.2.3/repo.git',
      'http://192.168.1.10/repo.git',
      'http://[::1]/repo.git',
      // IPv4-mapped, unspecified, CGNAT and deceptive suffixes.
      'http://[::ffff:127.0.0.1]/repo.git',
      'http://[::ffff:10.0.0.5]/repo.git',
      'http://[::]/repo.git',
      'http://100.64.0.1/repo.git',
      'http://localtest.me/repo.git',
      'http://foo.localhost/repo.git',
      'http://printer.local/repo.git',
      'http://metadata.google.internal/repo.git',
    ]) {
      expect(() => parseGitUrl(bad), bad).toThrow();
    }
    expect(() => parseGitUrl('')).toThrow(/required/);
    expect(() => parseGitUrl(42)).toThrow(/required/);
  });

  it('rejects a hostname that resolves to a private address', async () => {
    const lookupWith = (result: Array<{ address: string }> | Error) =>
      (async () => { if (result instanceof Error) throw result; return result; }) as unknown as Parameters<typeof assertPublicGitUrl>[1];
    await expect(assertPublicGitUrl('https://example.com/repo.git', lookupWith([{ address: '93.184.216.34' }]))).resolves.toBeUndefined();
    await expect(assertPublicGitUrl('https://example.com/repo.git', lookupWith([{ address: '10.0.0.5' }]))).rejects.toThrow(/private/);
    await expect(assertPublicGitUrl('https://example.com/repo.git', lookupWith([{ address: '127.0.0.1' }]))).rejects.toThrow(/private/);
    await expect(assertPublicGitUrl('https://example.com/repo.git', lookupWith(new Error('ENOTFOUND')))).rejects.toThrow(/Could not resolve/);
  });

  it('validates branch names', () => {
    expect(parseBranch('main')).toBe('main');
    expect(parseBranch('feature/x-1')).toBe('feature/x-1');
    expect(parseBranch('')).toBeNull();
    expect(parseBranch(null)).toBeNull();
    expect(() => parseBranch('-evil')).toThrow();
    expect(() => parseBranch('a..b')).toThrow();
    expect(() => parseBranch('a b')).toThrow();
  });

  it('builds a shallow, single-branch, non-recursive clone command', async () => {
    const calls: Array<{ command: string; args: string[] }> = [];
    await cloneRepository(
      { url: 'https://github.com/owner/repo.git', branch: 'dev', targetDir: 'C:/tmp/target' },
      async (command, args) => { calls.push({ command, args }); },
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].command).toBe('git');
    expect(calls[0].args).toEqual([
      '-c', 'http.followRedirects=false', 'clone', '--depth', '1', '--single-branch', '--no-tags',
      '--branch', 'dev', '--', 'https://github.com/owner/repo.git', 'C:/tmp/target',
    ]);
    expect(calls[0].args.join(' ')).not.toContain('recurse-submodules');
  });

  it('removes symlinks from a cloned tree but keeps real files', () => {
    const dir = tempDir('aegis-git-symlink-');
    try {
      fs.writeFileSync(path.join(dir, 'a.ts'), 'x');
      fs.mkdirSync(path.join(dir, 'sub'));
      fs.writeFileSync(path.join(dir, 'sub', 'b.ts'), 'y');
      let linkCreated = false;
      try {
        fs.symlinkSync(path.join(dir, 'a.ts'), path.join(dir, 'link.ts'), 'file');
        linkCreated = true;
      } catch {
        // Windows without developer mode cannot create symlinks.
      }
      const removed = removeSymlinks(dir);
      expect(fs.existsSync(path.join(dir, 'a.ts'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'sub', 'b.ts'))).toBe(true);
      if (linkCreated) {
        expect(removed).toBe(1);
        expect(fs.existsSync(path.join(dir, 'link.ts'))).toBe(false);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('archives the tree without version control data', async () => {
    const source = tempDir('aegis-git-zip-src-');
    const out = tempDir('aegis-git-zip-out-');
    try {
      fs.mkdirSync(path.join(source, '.git'));
      fs.writeFileSync(path.join(source, '.git', 'config'), 'x');
      fs.writeFileSync(path.join(source, 'a.ts'), 'export const a = 1;');
      const zipPath = path.join(out, 'repo.zip');
      await zipDirectory(source, zipPath);
      const names = await zipEntries(zipPath);
      expect(names).toContain('a.ts');
      expect(names.some((name) => name.startsWith('.git/'))).toBe(false);
    } finally {
      fs.rmSync(source, { recursive: true, force: true });
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});
