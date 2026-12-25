import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';
import { detectProjectTechnologies } from '../server/analysis/frameworkDetector.ts';
import { assessEngineeringCapabilities } from '../server/analysis/capabilityAssessor.ts';

function tempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function parseFile(dir: string, rel: string, content: string) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return analyzeSingleFile(rel, abs, Buffer.byteLength(content), 'h_db');
}

describe('database layer detection', () => {
  it('recognizes common database drivers, not only prisma or pg', () => {
    const dir = tempDir('aegis-db-detect-');
    try {
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { mysql: '2.18.1' } }));
      expect(detectProjectTechnologies(dir, ['package.json']).hasDatabase).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('marks the database capability applicable when code queries a database', () => {
    const dir = tempDir('aegis-db-code-');
    const source = tempDir('aegis-db-code-src-');
    try {
      const detection = detectProjectTechnologies(dir, []);
      expect(detection.hasDatabase).toBe(false);

      const withDb = parseFile(source, 'db.ts', "export const rows = db.query('SELECT * FROM users');\n");
      const capsWithDb = assessEngineeringCapabilities('run_1', 'snp_1', detection, [withDb]);
      const migrationsWithDb = capsWithDb.find((capability) => capability.capabilityId === 'CAP-DB-MIGRATIONS');
      expect(migrationsWithDb?.applicable).toBe(true);

      const plain = parseFile(source, 'utils.ts', 'export const sum = (a: number, b: number) => a + b;\n');
      const capsPlain = assessEngineeringCapabilities('run_2', 'snp_1', detection, [plain]);
      const migrationsPlain = capsPlain.find((capability) => capability.capabilityId === 'CAP-DB-MIGRATIONS');
      expect(migrationsPlain?.applicable).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(source, { recursive: true, force: true });
    }
  });
});
