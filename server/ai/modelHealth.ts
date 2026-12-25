import type { DatabaseSync } from 'node:sqlite';
import type { OpenRouterModelHealth } from '../../shared/contracts.ts';

// Per-model failure history for OpenRouter free models. Kept in memory for the
// current process and persisted in the settings table so a restart does not
// repeat the same rate-limited model first.
interface ModelHealthEntry {
  model: string;
  failureCount: number;
  lastFailureAt: string | null;
  lastFailureReason: string | null;
  lastSuccessAt: string | null;
  cooldownUntilMs: number;
  blockedForProcess: boolean;
}

const SETTINGS_KEY = 'openrouter_model_health';
const MAX_MODELS = 40;
const TRANSIENT_COOLDOWN_MS = 60_000;
const MAX_HISTORY_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export class ModelHealthStore {
  private entries = new Map<string, ModelHealthEntry>();

  markFailure(model: string, reason: string, fatal: boolean): void {
    if (!model) return;
    const entry = this.entries.get(model) ?? this.empty(model);
    entry.failureCount += 1;
    entry.lastFailureAt = new Date().toISOString();
    entry.lastFailureReason = reason.slice(0, 200);
    entry.cooldownUntilMs = fatal ? 0 : Date.now() + TRANSIENT_COOLDOWN_MS;
    // A fatal error (bad model id, no longer free) blocks only this process.
    // It is never persisted as a permanent block: the model may return later.
    entry.blockedForProcess = fatal;
    this.entries.set(model, entry);
    this.trim();
  }

  markSuccess(model: string): void {
    if (!model) return;
    const entry = this.entries.get(model) ?? this.empty(model);
    entry.failureCount = 0;
    entry.lastSuccessAt = new Date().toISOString();
    entry.cooldownUntilMs = 0;
    entry.blockedForProcess = false;
    this.entries.set(model, entry);
  }

  isAvailable(model: string, now = Date.now()): boolean {
    const entry = this.entries.get(model);
    if (!entry) return true;
    if (entry.blockedForProcess) return false;
    return entry.cooldownUntilMs <= now;
  }

  failureCount(model: string): number {
    return this.entries.get(model)?.failureCount ?? 0;
  }

  snapshot(now = Date.now()): OpenRouterModelHealth[] {
    return [...this.entries.values()]
      .map(({ model, failureCount, lastFailureAt, lastFailureReason, lastSuccessAt, cooldownUntilMs }) => ({
        model,
        failureCount,
        lastFailureAt,
        lastFailureReason,
        lastSuccessAt,
        coolingDownUntil: cooldownUntilMs > now ? new Date(cooldownUntilMs).toISOString() : null,
      }))
      .sort((a, b) => (b.lastFailureAt ?? '').localeCompare(a.lastFailureAt ?? ''));
  }

  // Rotation order: available models first, then fewer failures, then the
  // caller's preference order.
  orderCandidates<T extends { id: string }>(models: T[], preference: (model: T) => number, now = Date.now()): T[] {
    return [...models].sort((a, b) =>
      Number(!this.isAvailable(a.id, now)) - Number(!this.isAvailable(b.id, now)) ||
      this.failureCount(a.id) - this.failureCount(b.id) ||
      preference(a) - preference(b));
  }

  clearCooldowns(): void {
    for (const entry of this.entries.values()) {
      entry.cooldownUntilMs = 0;
      entry.blockedForProcess = false;
    }
  }

  persist(db: DatabaseSync): void {
    const models = [...this.entries.values()].map((entry) => ({
      model: entry.model,
      failureCount: entry.failureCount,
      lastFailureAt: entry.lastFailureAt,
      lastFailureReason: entry.lastFailureReason,
      lastSuccessAt: entry.lastSuccessAt,
      cooldownUntilMs: entry.cooldownUntilMs,
    }));
    db.prepare('INSERT OR REPLACE INTO settings (key,value_json) VALUES (?,?)')
      .run(SETTINGS_KEY, JSON.stringify({ version: 1, models }));
  }

  load(db: DatabaseSync): void {
    this.entries.clear();
    const row = db.prepare('SELECT value_json FROM settings WHERE key=?').get(SETTINGS_KEY) as
      | { value_json: string }
      | undefined;
    if (!row) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value_json);
    } catch {
      return;
    }
    const models = (parsed as { models?: unknown } | null)?.models;
    if (!Array.isArray(models)) return;
    const now = Date.now();
    const oldest = now - MAX_HISTORY_AGE_MS;
    for (const raw of models.slice(0, MAX_MODELS)) {
      if (!raw || typeof raw !== 'object') continue;
      const record = raw as Record<string, unknown>;
      const model = typeof record.model === 'string' ? record.model : '';
      if (!model) continue;
      const lastFailure = typeof record.lastFailureAt === 'string' ? Date.parse(record.lastFailureAt) : NaN;
      if (Number.isFinite(lastFailure) && lastFailure < oldest) continue;
      const cooldown = typeof record.cooldownUntilMs === 'number' && Number.isFinite(record.cooldownUntilMs)
        ? record.cooldownUntilMs
        : 0;
      this.entries.set(model, {
        model,
        failureCount: typeof record.failureCount === 'number' ? Math.max(0, Math.trunc(record.failureCount)) : 0,
        lastFailureAt: typeof record.lastFailureAt === 'string' ? record.lastFailureAt : null,
        lastFailureReason: typeof record.lastFailureReason === 'string' ? record.lastFailureReason.slice(0, 200) : null,
        lastSuccessAt: typeof record.lastSuccessAt === 'string' ? record.lastSuccessAt : null,
        cooldownUntilMs: cooldown > now ? cooldown : 0,
        blockedForProcess: false,
      });
    }
  }

  private empty(model: string): ModelHealthEntry {
    return {
      model,
      failureCount: 0,
      lastFailureAt: null,
      lastFailureReason: null,
      lastSuccessAt: null,
      cooldownUntilMs: 0,
      blockedForProcess: false,
    };
  }

  private trim(): void {
    if (this.entries.size <= MAX_MODELS) return;
    const oldest = [...this.entries.values()].sort((a, b) => (a.lastFailureAt ?? '').localeCompare(b.lastFailureAt ?? ''));
    for (const entry of oldest.slice(0, this.entries.size - MAX_MODELS)) this.entries.delete(entry.model);
  }
}
