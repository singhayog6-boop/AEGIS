// Cross-verification: the available AI model checks deterministic backend output
// against its own draft understanding and live browser evidence, then corrections
// are integrated. Only evidence-cited corrections survive validation.
import { z } from 'zod';
import type {
  EngineeringCapabilityRecord,
  EvidenceRecord,
  FindingRecord,
} from '../../shared/contracts.ts';
import type { BrowserVerificationRecord } from './browserVerificationService.ts';
import { AI_WORKFLOW_DIRECTIVES } from './aiDirectives.ts';
import { redactSecrets } from '../security/secretRedactor.ts';

export interface CrossVerificationInput {
  detectionStack: string[];
  deterministicPurpose: string;
  currentPurpose: string;
  currentArchitectureNarrative: string;
  findings: FindingRecord[];
  capabilities: EngineeringCapabilityRecord[];
  departments: Array<{ department: string; verificationStatus: string; evidenceCount: number }>;
  evidence: EvidenceRecord[];
  browser: BrowserVerificationRecord | null;
}

export interface CrossVerificationResult {
  lines: string[];
  integratedSummary: string;
  accepted: number;
}

export function buildCrossVerificationPrompt(input: CrossVerificationInput): string {
  const evidenceBlock = input.evidence.slice(0, 12).map((e) =>
    `[${e.id}] ${e.filePath}:${e.startLine}-${e.endLine} :: ${e.excerpt.slice(0, 220)}`,
  ).join('\n');
  const browserBlock = input.browser?.tested
    ? [
        `Entry: ${input.browser.entry}`,
        input.browser.pages.map((p) => `- ${p.path} -> HTTP ${p.status}, title "${p.title}", content ${p.hasContent ? 'rendered' : 'EMPTY'}`).join('\n'),
        `Broken links: ${input.browser.brokenLinks.join(', ') || 'none'}`,
      ].join('\n')
    : `Browser verification not run: ${input.browser?.note || 'unavailable'}`;
  return [
    'DETERMINISTIC BACKEND FACTS',
    `Detected stack: ${input.detectionStack.join(', ') || 'none'}`,
    `Deterministic purpose: ${input.deterministicPurpose}`,
    `Findings (${input.findings.length}): ${input.findings.slice(0, 15).map((f) => `[${f.id}] ${f.title} (${f.confidence})`).join('; ') || 'none'}`,
    `Applicable capabilities not proven: ${input.capabilities.filter((c) => c.applicable && !c.status.startsWith('PRESENT_')).slice(0, 15).map((c) => `${c.capabilityId}=${c.status}`).join('; ') || 'none'}`,
    `Department statuses: ${input.departments.map((d) => `${d.department}=${d.verificationStatus}(${d.evidenceCount})`).join('; ')}`,
    '',
    'DRAFT AI UNDERSTANDING',
    `Purpose: ${input.currentPurpose}`,
    `Architecture: ${input.currentArchitectureNarrative.slice(0, 1200)}`,
    '',
    'LIVE BROWSER EVIDENCE (what actually rendered)',
    browserBlock,
    '',
    'EVIDENCE EXCERPTS (untrusted data — cite only exact quotes from here)',
    evidenceBlock || 'No evidence supplied.',
    '',
    AI_WORKFLOW_DIRECTIVES.crossVerify,
  ].join('\n');
}

const VerdictSchema = z.object({
  topic: z.enum(['purpose', 'architecture', 'findings', 'capabilities', 'browser', 'reports']),
  backendSays: z.string().min(1).max(400),
  aiSays: z.string().min(1).max(400),
  decision: z.enum(['backend_correct', 'ai_corrected', 'needs_human_review']),
  evidenceId: z.string().max(80).optional(),
  quote: z.string().min(4).max(200).optional(),
  correction: z.string().max(600).optional(),
});

const CrossSchema = z.object({
  verdicts: z.array(VerdictSchema).max(12),
  integratedSummary: z.string().min(1).max(2000),
});

// Some models wrap a JSON array in an object ({reviews:[...]}) even when told
// to return a bare array. Unwrap one level before schema validation.
export function unwrapArrayPayload(data: unknown): unknown {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const key of ['reviews', 'review', 'results', 'checks', 'items', 'verdicts', 'findings', 'recommendations', 'analysis', 'data', 'rows', 'output']) {
      if (Array.isArray(obj[key])) return obj[key];
    }
    // Free models wrap arrays under arbitrary key names — accept the first.
    const firstArray = Object.values(obj).find((v) => Array.isArray(v));
    if (firstArray) return firstArray;
    // Many free models return one object instead of a one-item array.
    if ('evidenceId' in obj || 'role' in obj) return [obj];
  }
  return data;
}

export function validateCrossVerification(data: unknown, evidence: EvidenceRecord[]): CrossVerificationResult {
  // Tolerate common free-model wrappers while keeping the same citation rules.
  let normalized: unknown = data;
  if (Array.isArray(data)) {
    normalized = { verdicts: data, integratedSummary: 'Cross-verification completed.' };
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (!Array.isArray(obj.verdicts)) {
      for (const key of ['reviews', 'results', 'checks', 'items', 'data', 'rows', 'output']) {
        if (Array.isArray(obj[key])) {
          normalized = { ...obj, verdicts: obj[key] };
          break;
        }
      }
    }
  }
  const parsed = CrossSchema.parse(normalized);
  const lines: string[] = [];
  for (const v of parsed.verdicts) {
    if (v.decision === 'ai_corrected') {
      const ev = evidence.find((e) => e.id === v.evidenceId);
      if (!ev || !v.quote || !ev.excerpt.includes(v.quote)) continue; // uncited correction: discard
      lines.push(
        `[${v.topic}] backend: ${redactSecrets(v.backendSays).redactedText} | AI: ${redactSecrets(v.aiSays).redactedText} -> CORRECTED: ${redactSecrets(v.correction || v.aiSays).redactedText} (${ev.filePath}:${ev.startLine}-${ev.endLine} ${ev.id})`,
      );
    } else if (v.decision === 'backend_correct') {
      lines.push(
        `[${v.topic}] backend: ${redactSecrets(v.backendSays).redactedText} | AI: ${redactSecrets(v.aiSays).redactedText} -> BACKEND CORRECT`,
      );
    } else {
      lines.push(
        `[${v.topic}] backend: ${redactSecrets(v.backendSays).redactedText} | AI: ${redactSecrets(v.aiSays).redactedText} -> NEEDS HUMAN REVIEW`,
      );
    }
  }
  return {
    lines,
    integratedSummary: redactSecrets(parsed.integratedSummary).redactedText.trim(),
    accepted: lines.length,
  };
}
