import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';

// The scanner must never throw on hostile input: truncations, binary bytes,
// huge lines, deep nesting, unicode and seeded random mutations. Deterministic
// seeds keep failures reproducible.

const BASE = [
  "import x from './y';",
  'export function f(a: string) {',
  '  if (a) { return eval(a); }',
  '  const sql = `SELECT * FROM t WHERE id=${a}`;',
  '  return db.prepare(sql).all();',
  '}',
  '',
].join('\n');

function scan(rel: string, content: string, dir: string) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return analyzeSingleFile(rel, abs, Buffer.byteLength(content), 'h_robust');
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function mutate(input: string, random: () => number): string {
  const at = Math.floor(random() * (input.length + 1));
  const kind = Math.floor(random() * 3);
  const slice = input.slice(at, at + Math.floor(random() * 24));
  if (kind === 0) return input.slice(0, at) + '{}()[]`\'"${//' + input.slice(at);
  if (kind === 1) return input.slice(0, at) + slice + input.slice(at);
  return input.slice(0, at) + input.slice(at + Math.max(1, Math.floor(random() * 24)));
}

describe('scanner robustness', () => {
  it('never throws on truncations at any length', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-robust-'));
    try {
      for (let length = 0; length <= BASE.length; length += 7) {
        const parsed = scan('src/truncated.ts', BASE.slice(0, length), dir);
        expect(parsed.relativePath).toBe('src/truncated.ts');
        expect(parsed.lineCount).toBeGreaterThanOrEqual(1);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('survives binary bytes, huge lines, deep nesting and unicode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-robust-'));
    try {
      const binary = Buffer.from(Array.from({ length: 4096 }, (_, i) => i % 256)).toString('utf8');
      expect(() => scan('src/blob.ts', binary, dir)).not.toThrow();
      expect(() => scan('src/long.ts', `const x = '${'a'.repeat(500_000)}';\n`, dir)).not.toThrow();
      expect(() => scan('src/nested.ts', `function f() { ${'{'.repeat(10_000)}${'}'.repeat(10_000)} }\n`, dir)).not.toThrow();
      expect(() => scan('src/unicode.ts', "const s = 'नमस्ते 🛡️ مرحبا ü̈';\n// ğüşî\n", dir)).not.toThrow();
      const empty = scan('src/empty.ts', '', dir);
      expect(empty.lineCount).toBeGreaterThanOrEqual(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('never throws on seeded random mutations', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-robust-'));
    try {
      for (const seed of [1, 42, 1234]) {
        const random = seeded(seed);
        let current = BASE;
        for (let step = 0; step < 50; step += 1) {
          current = mutate(current, random);
          const parsed = scan('src/mutated.ts', current, dir);
          expect(parsed.lineCount).toBeGreaterThanOrEqual(1);
        }
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
