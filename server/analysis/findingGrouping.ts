import crypto from 'node:crypto';

// Findings stay individual rows; grouping is metadata on top. A group is one
// root cause: the same rule family (category + detection method) or, for taint
// findings, the same sink reached from different sources.
function digest(input: string): string {
  return 'grp_' + crypto.createHash('sha1').update(input).digest('hex').slice(0, 12);
}

function normalize(part: string): string {
  return part.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function groupKeyFor(category: string, detectionMethod: string): string {
  return digest(`${normalize(category)}|${normalize(detectionMethod)}`);
}

export function taintGroupKey(sinkFile: string, sinkLine: number, sinkKind: string): string {
  return digest(`taint|${sinkFile}|${sinkLine}|${sinkKind}`);
}
