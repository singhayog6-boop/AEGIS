import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { STORAGE_PATHS } from '../config.ts';
import type { FindingSeverity } from '../../shared/contracts.ts';
import type { ParsedFileAnalysis } from './fileTypes.ts';

// Project-local detector rules as declarative data. Only regular expressions
// are supported today; the schema has room for an AST matcher later. Rule text
// is never executed as code.
export const RULE_PACK_LIMITS = {
  maxRules: 200,
  maxPatternLength: 500,
  maxFileBytes: 256 * 1024,
  maxMatchesPerRulePerFile: 20,
};

const RuleSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9._-]{2,63}$/, 'id must be 3-64 chars: lowercase letters, digits, dot, dash, underscore'),
  // File extensions without the dot (ts, tsx, py). Empty means every text file.
  languages: z.array(z.string().regex(/^[a-z0-9]{1,8}$/)).max(12).default([]),
  severity: z.enum(['Critical', 'High', 'Medium', 'Low', 'Informational']),
  precision: z.enum(['high', 'medium', 'low']),
  message: z.string().min(3).max(300),
  remediation: z.string().min(3).max(1000),
  match: z.object({
    kind: z.literal('regex'),
    pattern: z.string().min(1).max(RULE_PACK_LIMITS.maxPatternLength),
    flags: z.string().regex(/^[gimsu]*$/).default(''),
  }),
});

const PackSchema = z.object({
  version: z.literal(1),
  rules: z.array(RuleSchema).max(RULE_PACK_LIMITS.maxRules),
});

export type RuleDefinition = z.infer<typeof RuleSchema>;

export interface RulePackMatch {
  ruleId: string;
  severity: FindingSeverity;
  precision: RuleDefinition['precision'];
  message: string;
  remediation: string;
  filePath: string;
  line: number;
  excerpt: string;
}

export function parseRulePack(input: unknown): RuleDefinition[] {
  const parsed = PackSchema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues.slice(0, 3).map((issue) => `${issue.path.join('.') || 'pack'}: ${issue.message}`).join('; ');
    throw new Error(`Invalid rule pack: ${detail}`);
  }
  const seen = new Set<string>();
  for (const rule of parsed.data.rules) {
    if (seen.has(rule.id)) throw new Error(`Invalid rule pack: duplicate rule id ${rule.id}.`);
    seen.add(rule.id);
    try {
      new RegExp(rule.match.pattern, rule.match.flags.replace(/g/g, ''));
    } catch {
      throw new Error(`Invalid rule pack: rule ${rule.id} has an invalid regular expression.`);
    }
  }
  return parsed.data.rules;
}

function packFile(projectId: string): string {
  // The project id comes from a route parameter; keep it out of the filesystem.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(projectId)) throw new Error('Invalid project id for a rule pack.');
  return path.join(STORAGE_PATHS.rulePacksDir, `${projectId}.json`);
}

export function saveProjectRulePack(projectId: string, input: unknown): RuleDefinition[] {
  const rules = parseRulePack(input);
  fs.mkdirSync(STORAGE_PATHS.rulePacksDir, { recursive: true });
  fs.writeFileSync(packFile(projectId), JSON.stringify({ version: 1, rules }, null, 2), 'utf8');
  return rules;
}

export function readProjectRulePack(projectId: string): { rules: RuleDefinition[]; error: string | null } {
  const file = packFile(projectId);
  if (!fs.existsSync(file)) return { rules: [], error: null };
  const size = fs.statSync(file).size;
  if (size > RULE_PACK_LIMITS.maxFileBytes) return { rules: [], error: `Rule pack file is ${size} bytes, over the ${RULE_PACK_LIMITS.maxFileBytes} byte limit.` };
  try {
    return { rules: parseRulePack(JSON.parse(fs.readFileSync(file, 'utf8'))), error: null };
  } catch (err) {
    return { rules: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export function deleteProjectRulePack(projectId: string): boolean {
  const file = packFile(projectId);
  if (!fs.existsSync(file)) return false;
  fs.rmSync(file, { force: true });
  return true;
}

export function matchRulePack(files: ParsedFileAnalysis[], rules: RuleDefinition[]): RulePackMatch[] {
  if (!rules.length) return [];
  const matches: RulePackMatch[] = [];
  for (const file of files) {
    if (file.excluded || !file.rawRedactedContent) continue;
    const extension = file.extension.replace(/^\./, '');
    for (const rule of rules) {
      if (rule.languages.length && !rule.languages.includes(extension)) continue;
      const flags = rule.match.flags.includes('g') ? rule.match.flags : `${rule.match.flags}g`;
      const regex = new RegExp(rule.match.pattern, flags);
      let hit: RegExpExecArray | null;
      let hits = 0;
      while ((hit = regex.exec(file.rawRedactedContent)) !== null && hits < RULE_PACK_LIMITS.maxMatchesPerRulePerFile) {
        if (hit[0].length === 0) { regex.lastIndex += 1; continue; }
        hits += 1;
        matches.push({
          ruleId: rule.id,
          severity: rule.severity,
          precision: rule.precision,
          message: rule.message,
          remediation: rule.remediation,
          filePath: file.relativePath,
          line: file.rawRedactedContent.slice(0, hit.index).split('\n').length,
          excerpt: hit[0].slice(0, 200),
        });
      }
    }
  }
  return matches;
}
