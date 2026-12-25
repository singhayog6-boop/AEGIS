import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeSingleFile } from '../server/analysis/fileIntelligence.ts';
import { buildDetectionInput, detectProjectTypes, type DetectionInput } from '../server/detect/projectType.ts';

function parse(rel: string, content: string, dir: string) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return analyzeSingleFile(rel, abs, Buffer.byteLength(content), 'h_' + rel.replace(/\W/g, '_'));
}

const input = (overrides: Partial<DetectionInput> = {}): DetectionInput => ({
  relativePaths: [],
  dependencies: [],
  readmeText: '',
  uiText: '',
  tableNames: [],
  ...overrides,
});

describe('project type detection', () => {
  it('detects a landing page', () => {
    const result = detectProjectTypes(input({ relativePaths: ['index.html', 'app.js'], readmeText: '# Launch\nA landing page with a waitlist.' }));
    expect(result.primary?.id).toBe('T1');
  });

  it('detects an e-commerce store and keeps the SaaS overlap', () => {
    const result = detectProjectTypes(input({
      dependencies: ['stripe'],
      relativePaths: ['src/cart.tsx', 'src/checkout.tsx', 'src/product.tsx'],
      tableNames: ['products', 'orders', 'cart'],
      readmeText: 'Online store',
    }));
    expect(result.primary?.id).toBe('T3');
    expect(result.all.map((entry) => entry.id)).toContain('T4');
  });

  it('detects a browser extension from its manifest', () => {
    const result = detectProjectTypes(input({ relativePaths: ['manifest.json', 'background.js'], readmeText: 'Chrome extension' }));
    expect(result.primary?.id).toBe('T10');
  });

  it('detects a CRM from its tables', () => {
    const result = detectProjectTypes(input({ tableNames: ['leads', 'contacts', 'deals', 'pipeline', 'invoices'], relativePaths: ['src/lead.tsx'] }));
    expect(result.primary?.id).toBe('T6');
  });

  it('detects an AI application', () => {
    const result = detectProjectTypes(input({ dependencies: ['openai', 'langchain'], readmeText: 'AI chatbot with RAG' }));
    expect(result.primary?.id).toBe('T14');
  });

  it('keeps a hybrid multi-label (CRM with AI) and flags the tie instead of forcing one type', () => {
    const result = detectProjectTypes(input({
      dependencies: ['openai'],
      tableNames: ['leads', 'deals'],
      readmeText: 'CRM with an AI assistant',
    }));
    const ids = [result.primary?.id, ...result.secondary.map((entry) => entry.id)];
    expect(ids).toContain('T6');
    expect(ids).toContain('T14');
    expect(result.ambiguous).toBe(true);
  });

  it('returns no primary for an empty project and asks the owner', () => {
    const result = detectProjectTypes(input());
    expect(result.primary).toBeNull();
    expect(result.ambiguous).toBe(true);
    expect(result.ambiguities.length).toBeGreaterThan(0);
  });

  it('builds its input from parsed snapshot files without extra reads', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-type-'));
    try {
      const files = [
        parse('package.json', '{"dependencies":{"express":"4","stripe":"1"}}', dir),
        parse('README.md', '# Shop\nAn online store with a CRM dashboard.', dir),
        parse('index.html', '<html><body><form>Checkout</form></body></html>', dir),
        parse('db/schema.sql', 'CREATE TABLE IF NOT EXISTS orders (id TEXT);\nCREATE TABLE leads (id TEXT);', dir),
      ];
      const input = buildDetectionInput(files);
      expect(input.dependencies.sort()).toEqual(['express', 'stripe']);
      expect(input.readmeText).toContain('online store');
      expect(input.uiText).toContain('Checkout');
      expect(input.tableNames.sort()).toEqual(['leads', 'orders']);
      const result = detectProjectTypes(input);
      expect(['T3', 'T6']).toContain(result.primary?.id);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is deterministic for the same input', () => {
    const data = input({ tableNames: ['products', 'orders'], dependencies: ['stripe'] });
    expect(detectProjectTypes(data)).toEqual(detectProjectTypes(data));
  });
});
