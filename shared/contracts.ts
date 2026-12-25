import { z } from 'zod';

export const ANALYSIS_STATES = [
  'QUEUED',
  'VALIDATING',
  'INDEXING',
  'UNDERSTANDING',
  'MAPPING',
  'INVESTIGATING',
  'ASSESSING',
  'GENERATING_PROMPTS',
  'REVIEWING_ROUTES',
  'GENERATING_DOCUMENTS',
  'VALIDATING_OUTPUT',
  'COMPLETED',
  'PARTIAL',
  'FAILED',
  'CANCELED',
  'INTERRUPTED',
  'BLOCKED',
] as const;

export type AnalysisStatus = (typeof ANALYSIS_STATES)[number];

export const STAGE_IDS = [
  'validate_archive',
  'snapshot_and_index',
  'understand_project',
  'map_architecture',
  'investigate_issues',
  'assess_capabilities',
  'assess_legal',
  'review_routes',
  'generate_prompts',
  'generate_documents',
  'validate_outputs',
] as const;

export type StageId = (typeof STAGE_IDS)[number];

export type StageGroup =
  | 'Intake'
  | 'Understand'
  | 'Investigate'
  | 'Assess'
  | 'Generate'
  | 'Deliver';

export const SEVERITY_VALUES = [
  'Critical',
  'High',
  'Medium',
  'Low',
  'Informational',
] as const;
export type FindingSeverity = (typeof SEVERITY_VALUES)[number];

export const CONFIDENCE_VALUES = [
  'Confirmed',
  'Probable',
  'Suspected',
  'Inconclusive',
] as const;
export type FindingConfidence = (typeof CONFIDENCE_VALUES)[number];

export const CAPABILITY_STATUSES = [
  'PRESENT_EVIDENCED',
  'PRESENT_UNVERIFIED',
  'PARTIAL',
  'MISSING',
  'DEFECTIVE',
  'NOT_APPLICABLE',
  'UNKNOWN',
] as const;
export type CapabilityStatus = (typeof CAPABILITY_STATUSES)[number];

export const FILE_CATEGORIES = [
  'Frontend source',
  'Backend source',
  'Shared source',
  'Configuration',
  'Database',
  'Migration',
  'Test',
  'Documentation',
  'Asset',
  'Build script',
  'Deployment',
  'Generated',
  'Dependency',
  'Unknown',
] as const;
export type FileCategory = (typeof FILE_CATEGORIES)[number];

export type ScreenId =
  | 'ai-setup'
  | 'projects'
  | 'analysis'
  | 'overview'
  | 'issues'
  | 'gaps'
  | 'architecture'
  | 'vibe'
  | 'rescue'
  | 'explorer'
  | 'ask'
  | 'reports'
  | 'settings';

export interface ProjectSummary {
  id: string;
  name: string;
  originalFilename: string;
  archiveSizeBytes: number;
  fingerprintSha256: string;
  latestSnapshotId: string | null;
  latestRunId: string | null;
  latestRunStatus: AnalysisStatus | null;
  detectedStack: string[];
  meaningfulFileCount: number;
  findingCount: number;
  confirmedFindingCount: number;
  reportsReadyCount: number;
  cloudAiAuthorized: boolean;
  createdAt: string;
  updatedAt: string;
  lastAnalyzedAt: string | null;
}

export interface SnapshotRecord {
  id: string;
  projectId: string;
  fingerprintSha256: string;
  totalEntries: number;
  meaningfulFileCount: number;
  excludedFileCount: number;
  totalBytes: number;
  primaryLanguage: string;
  applicationType: string;
  projectPurpose: string;
  intendedUsers: string;
  architectureNarrative?: string;
  summaryLimitations: string[];
  createdAt: string;
}

export interface ImportedFileRecord {
  id: string;
  snapshotId: string;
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
}

export interface FileIntelligenceRecord {
  fileId: string;
  snapshotId: string;
  relativePath: string;
  language: string;
  sizeBytes: number;
  lineCount: number;
  category: FileCategory;
  architecturalLayer: string;
  primaryResponsibility: string;
  imports: string[];
  exports: string[];
  functions: string[];
  classes: string[];
  components: string[];
  dependencies: string[];
  incomingReferences: string[];
  relatedRoutes: string[];
  relatedDatabaseOps: string[];
  relatedTests: string[];
  associatedFindingIds: string[];
  evidenceIds: string[];
  aiEnriched: boolean;
}

export interface DependencyEdgeRecord {
  id: string;
  snapshotId: string;
  sourceFileId: string | null;
  sourcePath: string;
  targetFileId: string | null;
  targetPath: string;
  edgeType:
    | 'import'
    | 'api_call'
    | 'route_handler'
    | 'service_call'
    | 'db_operation'
    | 'auth_guard'
    | 'config_init'
    | 'test_target'
    | 'proposed_integration';
  certainty: 'Confirmed' | 'Inferred' | 'Disconnected' | 'Uncertain' | 'Proposed';
  evidenceRef: string;
  label: string;
}

export interface AnalysisStageRecord {
  id: string;
  runId: string;
  stageId: StageId;
  stageName: string;
  stageGroup: StageGroup;
  status: AnalysisStatus;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  processedUnits: number;
  totalUnits: number | null;
  evidenceCount: number;
  errorMessage: string | null;
  limitations: string[];
  retryEligible: boolean;
}

export interface AnalysisRunRecord {
  id: string;
  projectId: string;
  snapshotId: string;
  status: AnalysisStatus;
  cloudAiEnabled: boolean;
  selectedModel: string;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  retryCount: number;
  maxRetries: number;
  coverageNotes: string[];
  metrics: {
    uploadDurationMs?: number;
    extractionDurationMs?: number;
    indexingDurationMs?: number;
    analysisDurationMs?: number;
    promptGenerationDurationMs?: number;
    documentGenerationDurationMs?: number;
    routeReview?: {discovered:number; reviewed:number; suspected:number};
    aiComplete?: boolean;
  };
  modelActivity?: {
    understanding: { attempts: number; accepted: number };
    evidenceReview: { attempts: number; accepted: number };
    crossVerification?: { attempts: number; accepted: number };
  };
  stages: AnalysisStageRecord[];
  createdAt: string;
}

export interface EvidenceRecord {
  id: string;
  snapshotId: string;
  filePath: string;
  startLine: number;
  endLine: number;
  excerpt: string;
  evidenceType: 'static_ast' | 'config_manifest' | 'pattern_match' | 'dependency_graph' | 'ai_synthesis';
  hash: string;
}

export interface ConfidenceFactor {
  id: string;
  label: string;
  weight: number;
  observed: string;
}

export type BaselineKind = 'accepted_risk' | 'false_positive' | 'will_fix';

export interface BaselineEntry {
  fingerprint: string;
  kind: BaselineKind;
  reason: string;
  author: string;
  expiresAt: string | null;
}

export interface FindingRecord {
  id: string;
  runId: string;
  snapshotId: string;
  title: string;
  category: string;
  severity: FindingSeverity;
  confidence: FindingConfidence;
  // 0..1 score with the observable factors behind it, so the UI can explain
  // why a finding sits where it does without inventing reasons.
  confidenceScore: number;
  confidenceFactors: ConfidenceFactor[];
  // Findings with the same groupKey share one root cause. Every row is kept.
  groupKey: string;
  // Stable identity across runs, used by baselines.
  fingerprint: string;
  // Attached at read/report time; the database row is never hidden.
  baseline?: BaselineEntry | null;
  detectionMethod: string;
  affectedFiles: string[];
  sourceRanges: Array<{ filePath: string; startLine: number; endLine: number }>;
  evidenceIds: string[];
  currentImplementation: string;
  expectedBehavior: string;
  rootCause: string;
  technicalImpact: string;
  userImpact: string;
  dependencies: string[];
  recommendedCorrection: string;
  implementationSequence: number;
  regressionRisks: string;
  acceptanceCriteria: string[];
  verificationInstructions: string;
  isStaticEvidence: boolean;
}

export interface EngineeringCapabilityRecord {
  id: string;
  runId: string;
  snapshotId: string;
  capabilityId: string;
  category: string;
  name: string;
  status: CapabilityStatus;
  applicable: boolean;
  applicabilityExplanation: string;
  supportingEvidence: string[];
  technicalImportance: string;
  businessImpact: string;
  recommendedImplementation: string;
  existingFilesToExtend: string[];
  necessaryNewFiles: string[];
  recommendedRelativePaths: string[];
  fileResponsibilities: Record<string, string>;
  integrationFlow: string;
  dependencies: string[];
  configurationRequirements: string;
  dataModelChanges: string;
  securityConsiderations: string;
  testStrategy: string;
  acceptanceCriteria: string[];
  priority: 'P0' | 'P1' | 'P2' | 'P3' | 'N/A';
  complexity: 'Low' | 'Medium' | 'High';
  risks: string;
}

export interface LegalAssessmentRecord {
  id: string;
  runId: string;
  snapshotId: string;
  requirementKey: string;
  title: string;
  jurisdiction: string;
  applicabilityStatus: 'Applicable' | 'Potentially Applicable' | 'Not Applicable' | 'Uncertain';
  applicabilityRationale: string;
  uncertainty: string;
  sourceTitle: string;
  officialSourceUrl: string;
  verificationDate: string;
  verificationStatus: 'Verified Reference' | 'Requires Legal Verification';
  applicableProvision: string;
  requiredPolicyOrDocs: string;
  requiredAppBehavior: string;
  relevantFrontendScreens: string[];
  relevantBackendModules: string[];
  dataStorageRequirements: string;
  consentRecordsRequired: string;
  dataHandlingFlow: string;
  verificationChecklist: string[];
  professionalLegalReviewRequired: boolean;
  informationRequirements: string[];
}

export interface GeneratedPromptRecord {
  id: string;
  runId: string;
  snapshotId: string;
  promptType: 'REMEDIATION_DYNAMIC' | 'UNIVERSAL_RESTRUCTURING' | 'UPGRADE_DYNAMIC';
  templateVersion: string;
  title: string;
  content: string;
  charCount: number;
  validationPassed: boolean;
  validationNotes: string[];
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  runId: string;
  snapshotId: string;
  reportNumber: 1 | 2 | 3;
  filename: string;
  title: string;
  status: 'READY' | 'FAILED' | 'GENERATING' | 'UNAVAILABLE';
  fileSizeBytes: number;
  sha256: string;
  summary: string;
  sectionCount: number;
  validationChecks: Array<{ check: string; passed: boolean; detail: string }>;
  visualVerificationNote: string;
  errorMessage: string | null;
  generatedAt: string | null;
}

export interface TechDetectionRecord {
  name: string;
  family: string;
  version: string | null;
  confidence: 'Confirmed' | 'Probable';
  evidence: string;
  parserSupported: boolean;
  supportedChecks: string[];
  unsupportedFeatures: string[];
}

export interface ConversationRecord {
  id: string;
  projectId: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Array<{ filePath: string; startLine?: number; endLine?: number; label?: string }>;
  attachmentNames: string[];
  modelUsed: string | null;
  latencyMs: number | null;
  tokenCount: number | null;
  error: string | null;
  createdAt: string;
}

// Shared shape of a provider_metadata row (used by the Gemini and OpenRouter services).
export interface ProviderMetadataRow {
  provider: string;
  selected_model: string;
  last_tested_at: string | null;
  last_latency_ms: number | null;
  operational: number | null;
  last_error: string | null;
  available_models_json: string;
}

export interface ProviderStatusRecord {
  localProjectAnswers?: boolean;
  sessionKey?: boolean;
  provider: 'gemini';
  configured: boolean;
  operational: boolean | null;
  selectedModel: string;
  availableModels: Array<{ id: string; displayName: string; tier: 'free' | 'paid' | 'unknown' }>;
  paidFallbackEnabled: boolean;
  lastTestedAt: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  quotaNote: string;
}

// OpenRouter connector ($0 free models only; key entered manually in Settings).
export interface OpenRouterModelHealth {
  model: string;
  failureCount: number;
  lastFailureAt: string | null;
  lastFailureReason: string | null;
  lastSuccessAt: string | null;
  coolingDownUntil: string | null;
}

export interface OpenRouterStatusRecord {
  localProjectAnswers?: boolean;
  sessionKey?: boolean;
  provider: 'openrouter';
  configured: boolean;
  operational: boolean | null;
  selectedModel: string;
  availableModels: Array<{ id: string; displayName: string; tier: 'free' | 'paid' | 'unknown' }>;
  paidFallbackEnabled: boolean;
  lastTestedAt: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  modelHealth: OpenRouterModelHealth[];
  quotaNote: string;
}

// FreeLLMAPI connector (unified key, auto model, provider rotation handled by FreeLLMAPI).
export interface FreeLlmApiStatusRecord {
  provider: 'freellmapi';
  configured: boolean;
  operational: boolean | null;
  selectedModel: string;
  baseUrl: string;
  lastTestedAt: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  quotaNote: string;
}

export interface SystemSettingsRecord {
  selectedModel: string;
  cloudAiDefaultConsent: boolean;
  maxFileSizeKb: number;
  maxFilesPerArchive: number;
  theme: 'dark' | 'light';
  redactSecretsInReports: boolean;
}

export const UpdateSettingsSchema = z.object({
  selectedModel: z.string().min(1).max(128).optional(),
  cloudAiDefaultConsent: z.boolean().optional(),
  maxFileSizeKb: z.number().int().min(64).max(2048).optional(),
  maxFilesPerArchive: z.number().int().min(50).max(3000).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  redactSecretsInReports: z.boolean().optional(),
});

export const CreateConversationSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  model: z.string().min(1).max(128).optional(),
});

export const SendMessageSchema = z.object({
  content: z.string().min(1).max(16000),
  model: z.string().min(1).max(128).optional(),
  provider: z.enum(['gemini', 'openrouter', 'freellmapi']).optional(),
  attachments: z
    .array(
      z.object({
        name: z.string().min(1).max(255),
        content: z.string().max(100000),
      }),
    )
    .max(5)
    .optional(),
});
