import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../server/db/migrations.ts';
import { ModelHealthStore } from '../server/ai/modelHealth.ts';

function freshDb(): { db: DatabaseSync; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-health-'));
  const db = new DatabaseSync(path.join(dir, 'health.db'));
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  return { db, dir };
}

const preference = (model: { id: string }) => ['model-a', 'model-b', 'model-c'].indexOf(model.id);

describe('model health persistence', () => {
  it('restores failure history after a restart and rotates away from failing models', () => {
    const { db, dir } = freshDb();
    try {
      const store = new ModelHealthStore();
      store.markSuccess('model-c');
      store.markFailure('model-b', 'HTTP 503 upstream unavailable', false);
      store.markFailure('model-a', 'HTTP 429 rate limit', false);
      store.markFailure('model-a', 'HTTP 429 rate limit', false);
      store.persist(db);

      const restarted = new ModelHealthStore();
      restarted.load(db);
      expect(restarted.isAvailable('model-c')).toBe(true);
      expect(restarted.isAvailable('model-a')).toBe(false);
      const order = restarted.orderCandidates(
        [{ id: 'model-a' }, { id: 'model-b' }, { id: 'model-c' }],
        preference,
      );
      expect(order.map((m) => m.id)).toEqual(['model-c', 'model-b', 'model-a']);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('does not keep a fatal block across a restart, only the history', () => {
    const { db, dir } = freshDb();
    try {
      const store = new ModelHealthStore();
      store.markFailure('model-d', 'HTTP 404 model not found', true);
      expect(store.isAvailable('model-d')).toBe(false);
      store.persist(db);

      const restarted = new ModelHealthStore();
      restarted.load(db);
      // The model may be back after a restart, so it is retryable again.
      expect(restarted.isAvailable('model-d')).toBe(true);
      const snapshot = restarted.snapshot();
      expect(snapshot[0]).toMatchObject({
        model: 'model-d',
        failureCount: 1,
        lastFailureReason: 'HTTP 404 model not found',
        coolingDownUntil: null,
      });
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('drops an expired cooldown on load', () => {
    const { db, dir } = freshDb();
    try {
      const store = new ModelHealthStore();
      store.markFailure('model-b', 'HTTP 429', false);
      store.persist(db);
      const row = db.prepare("SELECT value_json FROM settings WHERE key='openrouter_model_health'").get() as { value_json: string };
      const saved = JSON.parse(row.value_json);
      saved.models[0].cooldownUntilMs = Date.now() - 1000;
      db.prepare("UPDATE settings SET value_json=? WHERE key='openrouter_model_health'").run(JSON.stringify(saved));

      const restarted = new ModelHealthStore();
      restarted.load(db);
      expect(restarted.isAvailable('model-b')).toBe(true);
      expect(restarted.snapshot()[0].coolingDownUntil).toBeNull();
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ignores corrupt persisted state instead of crashing', () => {
    const { db, dir } = freshDb();
    try {
      db.prepare("INSERT INTO settings (key,value_json) VALUES ('openrouter_model_health','{not json')").run();
      const store = new ModelHealthStore();
      expect(() => store.load(db)).not.toThrow();
      expect(store.isAvailable('model-a')).toBe(true);
      expect(store.snapshot()).toEqual([]);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('clears failures and cooldown after a success', () => {
    const store = new ModelHealthStore();
    store.markFailure('model-a', 'HTTP 429', false);
    expect(store.isAvailable('model-a')).toBe(false);
    store.markSuccess('model-a');
    expect(store.isAvailable('model-a')).toBe(true);
    expect(store.failureCount('model-a')).toBe(0);
    expect(store.snapshot()[0].lastSuccessAt).not.toBeNull();
  });
});
