import crypto from 'node:crypto';

// Stable identity of a finding across runs: same rule, same normalized paths
// and the same normalized evidence excerpts produce the same fingerprint.
// Nothing else (IDs, timestamps, sequence) is part of it, so a baseline entry
// keeps matching after a re-analysis.
export function findingFingerprint(input: { rule: string; files: string[]; excerpts: string[] }): string {
  const normalize = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();
  const normalizePath = (value: string) => value.replace(/\\/g, '/').replace(/^\.\//, '').trim().toLowerCase();
  const payload = [
    normalize(input.rule),
    [...input.files].map(normalizePath).sort().join(','),
    [...input.excerpts].map((excerpt) => normalize(excerpt).slice(0, 400)).sort().join('|'),
  ].join('\n');
  return crypto.createHash('sha256').update(payload).digest('hex');
}
