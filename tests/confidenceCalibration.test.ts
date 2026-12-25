import { describe, expect, it } from 'vitest';
import { CALIBRATION_FACTOR_IDS, calibrateConfidence, confidenceBand } from '../server/analysis/confidenceCalibration.ts';

describe('confidence calibration', () => {
  it('orders confirmed > cross-file > AST > single regex', () => {
    const confirmed = calibrateConfidence({
      confidence: 'Confirmed', detectionMethod: 'Babel AST and esbuild',
      evidenceCount: 3, affectedFileCount: 2, isStaticEvidence: true, aiAccepted: true,
    });
    const crossFile = calibrateConfidence({
      confidence: 'Suspected', detectionMethod: 'Deterministic Cross-File Taint-Lite Pass',
      evidenceCount: 2, affectedFileCount: 2, isStaticEvidence: true,
    });
    const ast = calibrateConfidence({
      confidence: 'Suspected', detectionMethod: 'Babel AST and esbuild',
      evidenceCount: 1, affectedFileCount: 1, isStaticEvidence: true,
    });
    const regex = calibrateConfidence({
      confidence: 'Suspected', detectionMethod: 'Regex pattern scan',
      evidenceCount: 1, affectedFileCount: 1, isStaticEvidence: true,
    });
    expect(confirmed.score).toBeGreaterThan(crossFile.score);
    expect(crossFile.score).toBeGreaterThan(ast.score);
    expect(ast.score).toBeGreaterThan(regex.score);
  });

  it('always records every factor, including the ones not observed', () => {
    const { factors } = calibrateConfidence({
      confidence: 'Suspected', detectionMethod: 'Regex', evidenceCount: 0,
      affectedFileCount: 1, isStaticEvidence: true,
    });
    expect(factors.map((factor) => factor.id)).toEqual([...CALIBRATION_FACTOR_IDS]);
    const ai = factors.find((factor) => factor.id === 'ai_review')!;
    expect(ai.weight).toBe(0);
    expect(ai.observed).toContain('Not observed');
  });

  it('lowers the score when a real AI verdict rejected the evidence', () => {
    const base = {
      confidence: 'Probable' as const, detectionMethod: 'Babel AST',
      evidenceCount: 2, affectedFileCount: 1, isStaticEvidence: true,
    };
    const accepted = calibrateConfidence({ ...base, aiAccepted: true });
    const unknown = calibrateConfidence(base);
    const rejected = calibrateConfidence({ ...base, aiAccepted: false });
    expect(accepted.score).toBeGreaterThan(unknown.score);
    expect(unknown.score).toBeGreaterThan(rejected.score);
  });

  it('stays within 0..1 and maps to deterministic bands', () => {
    const max = calibrateConfidence({
      confidence: 'Confirmed', detectionMethod: 'Babel AST', evidenceCount: 9,
      affectedFileCount: 3, isStaticEvidence: true, aiAccepted: true,
    });
    const min = calibrateConfidence({
      confidence: 'Inconclusive', detectionMethod: 'Regex', evidenceCount: 0,
      affectedFileCount: 1, isStaticEvidence: false, aiAccepted: false,
    });
    expect(max.score).toBeLessThanOrEqual(1);
    expect(min.score).toBeGreaterThanOrEqual(0);
    expect(confidenceBand(max.score)).toBe('High');
    expect(confidenceBand(min.score)).toBe('Low');
  });
});
