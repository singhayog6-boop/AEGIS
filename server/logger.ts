import { redactSecrets } from './security/secretRedactor.ts';

export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  requestId?: string;
  projectId?: string;
  runId?: string;
  stage?: string;
  event: string;
  durationMs?: number;
  errorCategory?: string;
  detail?: string;
}

export function logEvent(entry: Omit<LogEntry, 'timestamp'>): void {
  const sanitizedDetail = entry.detail
    ? redactSecrets(entry.detail).redactedText.slice(0, 500)
    : undefined;

  const payload: LogEntry = {
    timestamp: new Date().toISOString(),
    ...entry,
    detail: sanitizedDetail,
  };

  const line = JSON.stringify(payload);
  if (entry.level === 'error') {
    console.error(line);
  } else if (entry.level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
