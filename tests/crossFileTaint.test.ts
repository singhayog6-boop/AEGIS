import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';
import { analyzeCrossFileTaint } from '../server/analysis/crossFileTaint.ts';

function parseFiles(files: Record<string, string>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-taint-'));
  try {
    return Object.entries(files).map(([rel, content]) => {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
      return analyzeSingleFile(rel, abs, Buffer.byteLength(content), 'h_' + rel.replace(/\W/g, '_'));
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('cross-file taint-lite', () => {
  it('follows request input across an import into an SQL sink', () => {
    const chains = analyzeCrossFileTaint(parseFiles({
      'server/api.ts': [
        "import express from 'express';",
        "import { loadUser } from './service';",
        'const app = express();',
        "app.get('/user', (req, res) => {",
        '  const id = req.query.id;',
        '  res.json(loadUser(id));',
        '});',
      ].join('\n'),
      'server/service.ts': [
        'export function loadUser(id: string) {',
        "  return db.prepare('SELECT * FROM users WHERE id=' + id).all();",
        '}',
      ].join('\n'),
    }));
    expect(chains.length).toBeGreaterThan(0);
    const chain = chains[0];
    expect(chain).toMatchObject({
      sourceFile: 'server/api.ts',
      sourceLine: 5,
      sinkFile: 'server/service.ts',
      sinkLine: 2,
      sinkKind: 'SQL execution',
      hop: 1,
    });
    expect(chain.steps.map((step) => step.filePath)).toContain('server/api.ts');
    expect(chain.steps.map((step) => step.filePath)).toContain('server/service.ts');
  });

  it('does not flag a chain where the value is validated first', () => {
    const chains = analyzeCrossFileTaint(parseFiles({
      'server/api.ts': [
        "import { loadUser } from './service';",
        'export function handler(req, res) {',
        '  const id = req.query.id;',
        '  res.json(loadUser(id));',
        '}',
      ].join('\n'),
      'server/service.ts': [
        'export function loadUser(id: string) {',
        '  const safe = parseInt(id, 10);',
        "  return db.prepare('SELECT * FROM users WHERE id=' + safe).all();",
        '}',
      ].join('\n'),
    }));
    expect(chains).toEqual([]);
  });

  it('does not flag a value that is bound as a SQL parameter', () => {
    const chains = analyzeCrossFileTaint(parseFiles({
      'server/api.ts': [
        "import { loadUser } from './service';",
        'export function handler(req, res) {',
        '  const id = req.query.id;',
        '  res.json(loadUser(id));',
        '}',
      ].join('\n'),
      'server/service.ts': [
        'export function loadUser(id: string) {',
        "  return db.prepare('SELECT * FROM users WHERE id=?').run(id);",
        '}',
      ].join('\n'),
    }));
    expect(chains).toEqual([]);
  });

  it('respects the hop limit for long chains', () => {
    const files = {
      'server/api.ts': [
        "import { loadUser } from './service';",
        'export function handler(req, res) {',
        '  const id = req.query.id;',
        '  res.json(loadUser(id));',
        '}',
      ].join('\n'),
      'server/service.ts': [
        "import { findUser } from './repo';",
        'export function loadUser(id: string) {',
        '  return findUser(id);',
        '}',
      ].join('\n'),
      'server/repo.ts': [
        'export function findUser(id: string) {',
        "  return db.prepare('SELECT * FROM users WHERE id=' + id).all();",
        '}',
      ].join('\n'),
    };
    expect(analyzeCrossFileTaint(parseFiles(files), 1)).toEqual([]);
    const found = analyzeCrossFileTaint(parseFiles(files), 2);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0].hop).toBe(2);
  });

  it('flags a direct same-file source-to-sink with hop 0', () => {
    const chains = analyzeCrossFileTaint(parseFiles({
      'server/route.ts': [
        'export function handler(req, res) {',
        '  const id = req.query.id;',
        "  db.prepare('SELECT * FROM t WHERE id=' + id).all();",
        '}',
      ].join('\n'),
    }));
    expect(chains.length).toBeGreaterThan(0);
    expect(chains[0]).toMatchObject({ sinkKind: 'SQL execution', hop: 0 });
  });
});
