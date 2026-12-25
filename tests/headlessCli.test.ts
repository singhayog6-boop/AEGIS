import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runHeadlessAnalysis } from '../server/cli/headless.ts';

describe('headless analysis', () => {
  it('runs the real offline pipeline and writes a SARIF file', async () => {
    const source = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-headless-src-'));
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-headless-out-'));
    try {
      fs.writeFileSync(path.join(source, 'package.json'), '{"name":"fixture","dependencies":{"express":"4"}}');
      fs.writeFileSync(path.join(source, 'server.ts'), [
        "import express from 'express';",
        'const app = express();',
        "app.get('/hello', (req, res) => res.json({ ok: true }));",
        '',
      ].join('\n'));
      fs.writeFileSync(path.join(source, 'broken.ts'), 'export const broken = ;\n');

      const outPath = path.join(outDir, 'aegis.sarif');
      const result = await runHeadlessAnalysis({ sourceDir: source, outPath, format: 'sarif' });
      expect(['COMPLETED', 'PARTIAL']).toContain(result.status);
      expect(result.findings).toBeGreaterThan(0);
      expect(fs.existsSync(outPath)).toBe(true);

      const sarif = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      expect(sarif.version).toBe('2.1.0');
      expect(sarif.runs[0].results).toHaveLength(result.findings);
      expect(sarif.runs[0].tool.driver.name).toBe('AEGIS');
    } finally {
      fs.rmSync(source, { recursive: true, force: true });
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  }, 120_000);

  it('rejects a missing directory', async () => {
    await expect(runHeadlessAnalysis({ sourceDir: path.join(os.tmpdir(), 'aegis-not-here'), outPath: 'x.sarif', format: 'sarif' }))
      .rejects.toThrow(/Not a directory/);
  });
});
