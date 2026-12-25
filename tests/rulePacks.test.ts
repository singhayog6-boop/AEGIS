import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STORAGE_PATHS } from '../server/config.ts';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';
import {
  deleteProjectRulePack,
  matchRulePack,
  parseRulePack,
  readProjectRulePack,
  saveProjectRulePack,
} from '../server/analysis/rulePacks.ts';

function writeTemp(rel: string, content: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-rules-'));
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return { abs, size: Buffer.byteLength(content), dir };
}

const pack = (rules: unknown[]) => ({ version: 1, rules });
const evalRule = {
  id: 'no-eval',
  severity: 'High',
  precision: 'high',
  message: 'Avoid eval',
  remediation: 'Rewrite without eval',
  match: { kind: 'regex', pattern: '\\beval\\s*\\(' },
};

describe('rule packs', () => {
  it('applies schema defaults', () => {
    const [rule] = parseRulePack(pack([evalRule]));
    expect(rule.languages).toEqual([]);
    expect(rule.match.flags).toBe('');
  });

  it('rejects invalid packs instead of half-loading them', () => {
    expect(() => parseRulePack({ version: 2, rules: [] })).toThrow(/version/);
    expect(() => parseRulePack(pack([evalRule, evalRule]))).toThrow(/duplicate rule id/);
    expect(() => parseRulePack(pack([{ ...evalRule, id: 'bad-regex', match: { kind: 'regex', pattern: '[' } }]))).toThrow(/invalid regular expression/);
    expect(() => parseRulePack(pack([{ ...evalRule, id: 'bad-flag', match: { kind: 'regex', pattern: 'x', flags: 'e' } }]))).toThrow(/flags/);
    expect(() => parseRulePack(pack([{ ...evalRule, severity: 'Urgent' }]))).toThrow(/severity/);
    expect(() => parseRulePack(pack([{ ...evalRule, match: { kind: 'ast', pattern: 'x' } }]))).toThrow(/kind/);
    expect(() => parseRulePack(pack(Array.from({ length: 201 }, (_, i) => ({ ...evalRule, id: `rule-${i}` }))))).toThrow(/rules/);
  });

  it('matches per language with real line numbers', () => {
    const ts = writeTemp('src/a.ts', 'const x = 1;\nconsole.log(x);\n');
    const py = writeTemp('app.py', 'print("x")\n');
    const files = [
      analyzeSingleFile('src/a.ts', ts.abs, ts.size, 'h_ts'),
      analyzeSingleFile('app.py', py.abs, py.size, 'h_py'),
    ];
    try {
      const [rule] = parseRulePack(pack([{ ...evalRule, id: 'no-console', languages: ['ts'], match: { kind: 'regex', pattern: 'console\\.log\\(' } }]));
      const matches = matchRulePack(files, [rule]);
      expect(matches).toHaveLength(1);
      expect(matches[0]).toMatchObject({ ruleId: 'no-console', filePath: 'src/a.ts', line: 2 });
    } finally {
      fs.rmSync(ts.dir, { recursive: true, force: true });
      fs.rmSync(py.dir, { recursive: true, force: true });
    }
  });

  it('reproduces the built-in unsafe-pattern lines exactly', () => {
    const fixture = writeTemp('src/sinks.tsx', [
      'export function run(input: string) { return eval(input); }',
      "const made = new Function('return 1');",
      "export const Html = (x: string) => <div dangerouslySetInnerHTML={{ __html: x }} />;",
    ].join('\n'));
    try {
      const parsed = analyzeSingleFile('src/sinks.tsx', fixture.abs, fixture.size, 'h_sinks');
      const rules = parseRulePack(pack([
        { ...evalRule, id: 'builtin-eval', match: { kind: 'regex', pattern: '\\beval\\s*\\(' } },
        { ...evalRule, id: 'builtin-function', match: { kind: 'regex', pattern: '\\bnew\\s+Function\\s*\\(' } },
        { ...evalRule, id: 'builtin-dsi', match: { kind: 'regex', pattern: '\\bdangerouslySetInnerHTML\\b' } },
      ]));
      const builtInLines = parsed.unsafePatterns.map((item) => item.line).sort((a, b) => a - b);
      const packLines = matchRulePack([parsed], rules).map((item) => item.line).sort((a, b) => a - b);
      expect(packLines).toEqual(builtInLines);
      expect(packLines.length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });

  it('stores, reads and removes a pack, and reports a corrupt file', () => {
    saveProjectRulePack('prj_test', pack([evalRule]));
    const loaded = readProjectRulePack('prj_test');
    expect(loaded.error).toBeNull();
    expect(loaded.rules.map((rule) => rule.id)).toEqual(['no-eval']);

    fs.mkdirSync(STORAGE_PATHS.rulePacksDir, { recursive: true });
    fs.writeFileSync(path.join(STORAGE_PATHS.rulePacksDir, 'prj_bad.json'), '{not json', 'utf8');
    const corrupt = readProjectRulePack('prj_bad');
    expect(corrupt.rules).toEqual([]);
    expect(corrupt.error).toBeTruthy();
    fs.rmSync(path.join(STORAGE_PATHS.rulePacksDir, 'prj_bad.json'), { force: true });

    expect(deleteProjectRulePack('prj_test')).toBe(true);
    expect(deleteProjectRulePack('prj_test')).toBe(false);
    expect(() => saveProjectRulePack('../evil', pack([evalRule]))).toThrow(/Invalid project id/);
  });
});
