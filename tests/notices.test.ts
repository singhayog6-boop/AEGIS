import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectInstalledLicenses, renderNotices } from '../server/storage/notices.ts';

function fixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-notices-'));
  const write = (rel: string, data: unknown) => {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, JSON.stringify(data));
  };
  write('node_modules/alpha/package.json', { name: 'alpha', version: '1.0.0', license: 'MIT' });
  write('node_modules/@scope/beta/package.json', { name: '@scope/beta', version: '2.0.0', license: { type: 'Apache-2.0' } });
  write('node_modules/gamma/package.json', { name: 'gamma', version: '0.1.0' });
  write('node_modules/.bin/ignored', {});
  return dir;
}

describe('third-party notices', () => {
  it('collects scoped and unscoped packages, sorted and deduplicated', () => {
    const dir = fixture();
    try {
      const licenses = collectInstalledLicenses(path.join(dir, 'node_modules'));
      expect(licenses.map((pkg) => pkg.name)).toEqual(['@scope/beta', 'alpha', 'gamma']);
      expect(licenses.find((pkg) => pkg.name === '@scope/beta')?.license).toBe('Apache-2.0');
      expect(licenses.find((pkg) => pkg.name === 'gamma')?.license).toBe('UNKNOWN');
      expect(collectInstalledLicenses(path.join(dir, 'missing'))).toEqual([]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('renders a deterministic table with the unknown count', () => {
    const text = renderNotices(
      [{ name: 'a|b', version: '1.0.0', license: 'MIT' }, { name: 'c', version: '2.0.0', license: 'UNKNOWN' }],
      new Date('2026-12-19T10:00:00Z'),
    );
    expect(text).toContain('2 packages, 1 without a declared license');
    expect(text).toContain('| a\\|b | 1.0.0 | MIT |');
    expect(text).toContain('| c | 2.0.0 | UNKNOWN |');
  });
});
