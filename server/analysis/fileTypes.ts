import type { FileCategory } from '../../shared/contracts.ts';

// Test/fixture sources must not define production routes or emit production
// API-call findings: their routes and calls are test scaffolding, not product.
export function isTestOrFixturePath(p: string): boolean {
  const n = p.replace(/\\/g, '/');
  return /(^|\/)(tests?|fixtures?|__tests__|spec)(\/|$)/i.test(n) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(n);
}

// Neutral home for the per-file analysis record. structure.ts needs this type
// and fileIntelligence.ts produces it; keeping it here avoids a type cycle.
export interface ParsedFileAnalysis {
  relativePath: string;
  extension: string;
  language: string;
  sizeBytes: number;
  lineCount: number;
  sha256: string;
  category: FileCategory;
  classificationConfidence: 'High' | 'Medium' | 'Low';
  classificationEvidence: string;
  architecturalLayer: string;
  excluded: boolean;
  exclusionReason: string | null;
  hasSecretsRedacted: boolean;
  secretMatches: Array<{ type: string; line: number; previewRedacted: string }>;
  primaryResponsibility: string;
  imports: string[];
  exports: string[];
  functions: string[];
  classes: string[];
  components: string[];
  routes: Array<{ method: string; path: string; line: number }>;
  apiCalls: Array<{ target: string; line: number; method?: string }>;
  databaseOps: Array<{ operation: string; line: number }>;
  syntaxErrors: Array<{ message: string; line: number; column: number }>;
  todoMarkers: Array<{ marker: string; text: string; line: number }>;
  emptyCatches: Array<{ line: number }>;
  stubFunctions: Array<{ name: string; line: number }>;
  unsafePatterns: Array<{ kind: string; detail: string; line: number }>;
  dynamicImports: string[];
  secretFallbacks?: Array<{ name: string; line: number; operator: string; from: number; to: number }>;
  namedImports?: Array<{ specifier: string; name: string; line: number }>;
  reexportsAll?: boolean;
  parserNote?: string;
  symbolLines?: Record<string, number>;
  rawRedactedContent?: string;
}
