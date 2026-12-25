// Shared project-understanding contract used by every AI provider
// (Gemini direct, OpenRouter gateway, local Ollama).
import { z } from 'zod';
import { AI_LIMITS } from '../config.ts';
import { wrapUntrustedSource } from '../security/secretRedactor.ts';
import type { ParsedFileAnalysis } from '../analysis/fileIntelligence.ts';

export const UnderstandingSchema = z.object({
  projectPurpose: z.string().min(8),
  intendedUsers: z.string().optional().default(''),
  architectureNarrative: z.string().optional().default(''),
  fileSummaries: z
    .array(z.object({ relativePath: z.string(), responsibility: z.string().min(2) }))
    .optional()
    .default([]),
});

export interface AiUnderstandingResult {
  usedAi: boolean;
  projectPurpose: string;
  intendedUsers: string;
  architectureNarrative: string;
  fileResponsibilities: Map<string, string>;
  limitationNote: string | null;
}

export interface UnderstandingContext {
  validPathSet: Set<string>;
  representativeFiles: ParsedFileAnalysis[];
  excerpts: string[];
  inventorySummary: string;
}

// Bounded context budget: inventory (top 120) plus representative excerpts.
export function buildUnderstandingContext(
  meaningfulFiles: ParsedFileAnalysis[],
  maxChars = AI_LIMITS.maxContextCharsPerBatch,
  maxFiles = AI_LIMITS.maxFilesPerBatch,
): UnderstandingContext {
  const validPathSet = new Set<string>();
  const representativeFiles = meaningfulFiles
    .filter((f) => !f.excluded && f.category !== 'Asset' && f.category !== 'Documentation')
    .slice(0, maxFiles);

  let budget = maxChars;
  const excerpts: string[] = [];
  for (const f of representativeFiles) {
    if (budget <= 0) break;
    const wrapped = wrapUntrustedSource(f.relativePath, (f.rawRedactedContent || '').slice(0, 1800));
    if (wrapped.length <= budget) {
      validPathSet.add(f.relativePath);
      excerpts.push(wrapped);
      budget -= wrapped.length;
    }
  }

  const inventorySummary = meaningfulFiles
    .slice(0, 120)
    .map((f) => `- ${f.relativePath} [${f.category}, ${f.language}, ${f.lineCount}L]`)
    .join('\n');

  return { validPathSet, representativeFiles, excerpts, inventorySummary };
}
