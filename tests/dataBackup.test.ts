import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { copyDataBackup, planDataBackup, verifyDataBackup } from '../server/storage/dataBackup.ts';

function fixture(): { source: string; target: string; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-databackup-'));
  const source = path.join(dir, 'aegis-data');
  const target = path.join(dir, 'backup-target');
  const write = (rel: string, content: string) => {
    const full = path.join(source, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };
  write('aegis.sqlite', 'database-bytes');
  write(path.join('snapshots', 'snp_1', 'source', 'a.ts'), 'export const a = 1;');
  write(path.join('reports', 'rep_1', 'doc.docx'), 'docx');
  write(path.join('backups', 'old.sqlite'), 'must not be copied into itself');
  fs.mkdirSync(target, { recursive: true });
  return { source, target, dir };
}

describe('data backup', () => {
  it('plans every file except the top-level backups directory', () => {
    const { source, dir } = fixture();
    try {
      const files = planDataBackup(source);
      expect(files).toContain('aegis.sqlite');
      expect(files).toContain('snapshots/snp_1/source/a.ts');
      expect(files.some((file) => file.startsWith('backups/'))).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('copies with a manifest and verifies every hash', () => {
    const { source, target, dir } = fixture();
    try {
      const result = copyDataBackup(source, target, new Date('2026-12-19T10:00:00Z'));
      expect(result.files).toBe(3);
      expect(result.bytes).toBeGreaterThan(0);
      expect(fs.existsSync(path.join(result.targetDir, 'manifest.json'))).toBe(true);
      expect(fs.existsSync(path.join(result.targetDir, 'backups'))).toBe(false);
      expect(verifyDataBackup(result.targetDir)).toMatchObject({ ok: true, checked: 3, problems: [] });

      // Same length, different bytes: only the SHA-256 check can catch this.
      fs.writeFileSync(path.join(result.targetDir, 'aegis.sqlite'), 'x'.repeat('database-bytes'.length));
      const tampered = verifyDataBackup(result.targetDir);
      expect(tampered.ok).toBe(false);
      expect(tampered.problems.join(' ')).toMatch(/hash mismatch: aegis\.sqlite/);
      fs.writeFileSync(path.join(result.targetDir, 'aegis.sqlite'), 'short');
      expect(verifyDataBackup(result.targetDir).problems.join(' ')).toMatch(/size mismatch: aegis\.sqlite/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a target inside the data root and an existing backup', () => {
    const { source, target, dir } = fixture();
    try {
      expect(() => copyDataBackup(source, path.join(source, 'inner'))).toThrow(/outside the data root/);
      const now = new Date('2026-12-19T10:00:00Z');
      copyDataBackup(source, target, now);
      expect(() => copyDataBackup(source, target, now)).toThrow(/already exists/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports a missing manifest instead of throwing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-databackup-empty-'));
    try {
      expect(verifyDataBackup(dir)).toEqual({ ok: false, checked: 0, problems: ['manifest.json is missing'] });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
