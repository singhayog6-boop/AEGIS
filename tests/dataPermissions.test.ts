import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { hardenDataRootPermissions } from '../server/config.ts';

describe('data root permissions', () => {
  it('restricts the data root to the current user', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-perms-'));
    try {
      hardenDataRootPermissions(dir);
      if (process.platform === 'win32') {
        const acl = execFileSync('icacls', [dir], { encoding: 'utf8', windowsHide: true });
        expect(acl).toContain(process.env.USERNAME ?? '');
        expect(acl).not.toMatch(/Everyone|BUILTIN\\Users/);
      } else {
        expect(fs.statSync(dir).mode & 0o777).toBe(0o700);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
