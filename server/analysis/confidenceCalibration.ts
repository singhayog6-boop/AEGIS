import type { ConfidenceFactor, FindingConfidence } from '../../shared/contracts.ts';

// Turns the investigator's label into an explainable 0..1 score. Every factor
// is recorded, including the ones that were not observed, so the UI can show
// exactly what contributed instead of inventing a reason.
export interface CalibrationInput {
  confidence: FindingConfidence;
  detectionMethod: string;
  evidenceCount: number;
  affectedFileCount: number;
  isStaticEvidence: boolean;
  // Only pass this when a real AI verdict exists. At finding creation it does
  // not: the AI evidence review runs after investigation.
  aiAccepted?: boolean;
}

const BASE_BY_CONFIDENCE: Record<FindingConfidence, number> = {
  Confirmed: 0.45,
  Probable: 0.34,
  Suspected: 0.22,
  Inconclusive: 0.08,
};

export const CALIBRATION_FACTOR_IDS = [
  'base_label',
  'evidence_count',
  'ast_match',
  'cross_file',
  'static_evidence',
  'ai_review',
] as const;

export function calibrateConfidence(input: CalibrationInput): { score: number; factors: ConfidenceFactor[] } {
  const factors: ConfidenceFactor[] = [];
  const add = (id: string, label: string, weight: number, observed: string): void => {
    factors.push({ id, label, weight: Number(weight.toFixed(2)), observed });
  };

  add('base_label', `Deterministic label (${input.confidence})`, BASE_BY_CONFIDENCE[input.confidence],
    `The investigator assigned ${input.confidence}.`);

  add('evidence_count', 'Independent evidence items', Math.min(Math.max(input.evidenceCount, 0), 3) * 0.06,
    `${input.evidenceCount} valid evidence item(s) (capped at 3).`);

  const parserBacked = /\bAST\b|Babel|Parser|Syntax|grammar|Compiler|JSON Parser/i.test(input.detectionMethod);
  add('ast_match', 'Parser-backed match', parserBacked ? 0.12 : 0.02,
    parserBacked ? `Parser-backed detector: ${input.detectionMethod}.` : `Pattern/heuristic detector: ${input.detectionMethod}.`);

  const crossFile = input.affectedFileCount > 1 || /cross-file|taint/i.test(input.detectionMethod);
  add('cross_file', 'Cross-file confirmation', crossFile ? 0.12 : 0,
    crossFile ? `Evidence spans ${input.affectedFileCount} file(s) or comes from a cross-file pass.` : 'Single-file evidence only.');

  add('static_evidence', 'Static evidence on disk', input.isStaticEvidence ? 0.05 : 0,
    input.isStaticEvidence ? 'Every item is reproducible from stored source.' : 'Not all items are static evidence.');

  add('ai_review', 'AI reviewer verdict',
    input.aiAccepted === true ? 0.12 : input.aiAccepted === false ? -0.15 : 0,
    input.aiAccepted === true
      ? 'The AI evidence review accepted this evidence.'
      : input.aiAccepted === false
        ? 'The AI evidence review rejected this evidence.'
        : 'Not observed: AI review runs after investigation and only the deterministic investigator assigns confidence.');

  const score = Math.max(0, Math.min(1, Number(factors.reduce((sum, factor) => sum + factor.weight, 0).toFixed(2))));
  return { score, factors };
}

export function confidenceBand(score: number): 'High' | 'Medium' | 'Low' {
  return score >= 0.75 ? 'High' : score >= 0.45 ? 'Medium' : 'Low';
}
