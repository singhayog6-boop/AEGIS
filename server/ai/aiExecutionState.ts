// Last AI execution snapshot, shown live in the Analysis header.
// Written when a stage actually dispatches to a model (including fallbacks),
// so the UI can show what is in use right now, not just what is configured.
export interface AiExecutionInfo {
  provider: string;
  model: string | null;
  stage?: string;
  runId?: string;
  at: number;
}

let last: AiExecutionInfo | null = null;

export function noteAiExecution(info: Omit<AiExecutionInfo, 'at'>): void {
  last = { ...info, at: Date.now() };
}

export function getLastAiExecution(maxAgeMs = 10 * 60 * 1000): AiExecutionInfo | null {
  return last && Date.now() - last.at < maxAgeMs ? last : null;
}

// Called when a run finishes/fails so the header badge returns to the
// configured provider instead of sticking on the last stage's model.
export function clearAiExecution(runId?: string): void {
  if (!last) return;
  if (runId && last.runId && last.runId !== runId) return;
  last = null;
}
