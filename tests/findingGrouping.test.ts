import { describe, expect, it } from 'vitest';
import { groupKeyFor, taintGroupKey } from '../server/analysis/findingGrouping.ts';

describe('finding grouping', () => {
  it('groups the same rule family regardless of file or casing', () => {
    expect(groupKeyFor('Syntax & Build Integrity', 'esbuild Syntax Parser'))
      .toBe(groupKeyFor('syntax & build integrity', '  esbuild   Syntax Parser '));
  });

  it('never groups different rules or categories', () => {
    expect(groupKeyFor('Security', 'Rule A')).not.toBe(groupKeyFor('Security', 'Rule B'));
    expect(groupKeyFor('Security', 'Rule A')).not.toBe(groupKeyFor('Privacy', 'Rule A'));
  });

  it('groups taint findings by sink, not by source', () => {
    expect(taintGroupKey('src/app.ts', 10, 'SQL execution'))
      .toBe(taintGroupKey('src/app.ts', 10, 'SQL execution'));
    expect(taintGroupKey('src/app.ts', 10, 'SQL execution'))
      .not.toBe(taintGroupKey('src/app.ts', 11, 'SQL execution'));
    expect(taintGroupKey('src/app.ts', 10, 'SQL execution'))
      .not.toBe(taintGroupKey('src/app.ts', 10, 'Shell execution'));
  });
});
