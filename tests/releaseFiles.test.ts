import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectReleaseFiles } from '../server/storage/releaseFiles.ts';

describe('release file collection', () => {
  it('includes source and docs but never local data, builds, releases or caches', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-release-'));
    try {
      const write = (rel: string) => {
        const full = path.join(dir, rel);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, 'x');
      };
      write('README.md');
      write('server/a.ts');
      write('docs/plan.md');
      write('node_modules/pkg/index.js');
      write('dist/app.js');
      write('aegis-data/aegis.sqlite');
      write('release/old.zip');
      write('.git/config');
      write('tests/__pycache__/x.pyc');

      expect(collectReleaseFiles(dir)).toEqual([
        'README.md',
        'docs/plan.md',
        'server/a.ts',
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
