// Multi-label project type detection (spec Part 6.1/6.2). Signals are data,
// not hardcoded branches in the engine. The specification stores signals in
// YAML; this build uses TypeScript data until a YAML parser is adopted
// (DECISIONS.md D-006).

import type { ParsedFileAnalysis } from '../analysis/fileTypes.ts';

export interface DetectionInput {
  relativePaths: string[];
  dependencies: string[];
  readmeText: string;
  uiText: string;
  tableNames: string[];
}

export type SignalKind = 'file_glob' | 'dependency' | 'table_name' | 'readme_keyword' | 'ui_text' | 'manifest_field';

export interface TypeSignal {
  kind: SignalKind;
  pattern: string;
  weight: number;
}

export interface ProjectTypeDef {
  id: string;
  name: string;
  signals: TypeSignal[];
  negative?: TypeSignal[];
}

export interface TypeDetection {
  id: string;
  name: string;
  score: number;
  confidence: number;
  evidence: string[];
}

export interface DetectionResult {
  primary: TypeDetection | null;
  secondary: TypeDetection[];
  all: TypeDetection[];
  ambiguous: boolean;
  // The spec calls an LLM only in these cases, and only among signal-backed types.
  ambiguities: string[];
}

const sig = (kind: SignalKind, pattern: string, weight: number): TypeSignal => ({ kind, pattern, weight });

export const PROJECT_TYPES: ProjectTypeDef[] = [
  { id: 'T1', name: 'Landing page', signals: [sig('file_glob', '^index\\.html$', 2), sig('readme_keyword', 'landing page|waitlist|launch', 3), sig('ui_text', 'waitlist|join the waitlist|get early access', 2)], negative: [sig('dependency', 'express', 2)] },
  { id: 'T2', name: 'Marketing / content website', signals: [sig('readme_keyword', 'blog|cms|documentation site', 3), sig('file_glob', 'content/|\\.mdx?$', 2), sig('dependency', 'next|astro|gatsby', 1)] },
  { id: 'T3', name: 'E-commerce', signals: [sig('dependency', 'stripe|razorpay|paypal', 2), sig('table_name', 'products|orders|cart|coupons', 3), sig('file_glob', 'cart|checkout|product', 2), sig('readme_keyword', 'store|shop|ecommerce', 2)] },
  { id: 'T4', name: 'SaaS web application', signals: [sig('table_name', 'organizations|memberships|plans|subscriptions', 3), sig('dependency', 'stripe', 1), sig('readme_keyword', 'saas|subscription|workspace', 2), sig('file_glob', 'billing|dashboard|settings', 1)] },
  { id: 'T5', name: 'Internal tool / admin panel', signals: [sig('readme_keyword', 'internal tool|admin panel|back office|backoffice', 3), sig('file_glob', 'admin|backoffice', 2), sig('ui_text', 'admin panel|manage users', 2)] },
  { id: 'T6', name: 'CRM / ERP / business suite', signals: [sig('table_name', 'leads|contacts|deals|pipeline|invoices', 3), sig('file_glob', 'crm|lead|deal|invoice', 2), sig('readme_keyword', 'crm|erp|inventory|pipeline', 2)] },
  { id: 'T7', name: 'Marketplace / booking / LMS / social', signals: [sig('table_name', 'bookings|slots|reservations|enrollments|posts|follows', 3), sig('readme_keyword', 'marketplace|booking|course|social', 2), sig('dependency', 'razorpay|stripe', 1)] },
  { id: 'T8', name: 'Mobile application', signals: [sig('file_glob', 'pubspec\\.yaml|android/|ios/|app\\.json$', 4), sig('dependency', 'react-native|expo|flutter', 4), sig('manifest_field', 'expo|capacitor', 2)] },
  { id: 'T9', name: 'Desktop software / EXE', signals: [sig('dependency', 'electron|@tauri-apps/api', 4), sig('file_glob', 'tauri\\.conf\\.json|\\.csproj$|pyinstaller|\\.spec$', 3), sig('file_glob', '\\.(exe|msi|dmg|app)$', 2)] },
  { id: 'T10', name: 'Browser extension', signals: [sig('file_glob', '^manifest\\.json$', 4), sig('manifest_field', 'manifest_version|content_scripts', 4), sig('readme_keyword', 'extension|chrome|firefox', 2)] },
  { id: 'T11', name: 'Automation / workflow', signals: [sig('file_glob', 'n8n|zapier|make|cron|\\.workflow\\.json$', 3), sig('readme_keyword', 'automation|workflow|cron|scraper', 3)] },
  { id: 'T12', name: 'Bots', signals: [sig('dependency', 'telegraf|discord\\.js|python-telegram-bot|grammy|slack', 4), sig('readme_keyword', 'bot|telegram|discord|whatsapp', 2), sig('file_glob', 'bot\\.(ts|js|py)$', 2)] },
  { id: 'T13', name: 'API / backend service', signals: [sig('dependency', 'express|fastify|nest|fastapi|flask|django|hono', 2), sig('file_glob', 'routes/|controllers/|server\\.(ts|js|py)$', 2), sig('table_name', '', 0)], negative: [sig('file_glob', '^index\\.html$', 1)] },
  { id: 'T14', name: 'AI application', signals: [sig('dependency', 'openai|anthropic|langchain|llama-index|@google/genai|ai$', 3), sig('file_glob', 'prompt|embedding|rag|agent', 2), sig('readme_keyword', 'ai|llm|chatbot|rag|agent', 2)] },
  { id: 'T15', name: 'Game', signals: [sig('dependency', 'phaser|three|unity|godot', 3), sig('file_glob', 'game|scene|sprite', 2), sig('readme_keyword', 'game|player|score', 2)] },
  { id: 'T16', name: 'Data / ETL / BI', signals: [sig('dependency', 'pandas|airflow|dbt|dagster|prefect', 3), sig('file_glob', 'etl|pipeline|dbt|notebooks?/|\\.ipynb$', 3), sig('readme_keyword', 'etl|warehouse|dashboard|bi', 2)] },
  { id: 'T17', name: 'CLI / library / SDK', signals: [sig('file_glob', '^bin/|^cli/|^src/index\\.ts$', 2), sig('readme_keyword', 'cli|sdk|library|npm install|pip install', 2), sig('dependency', 'commander|yargs|typer|click', 2)] },
  { id: 'T18', name: 'CMS theme / plugin', signals: [sig('file_glob', 'wp-content/|functions\\.php|theme\\.liquid$', 4), sig('readme_keyword', 'wordpress|shopify|plugin|theme', 2)] },
  { id: 'T19', name: 'No-code / low-code', signals: [sig('file_glob', '\\.(bubble|retool|airtable)$|workflow\\.json$', 3), sig('readme_keyword', 'bubble|retool|airtable|no-code|low-code', 3)] },
  { id: 'T20', name: 'IoT / embedded-linked', signals: [sig('dependency', 'mqtt|serialport|paho', 3), sig('file_glob', 'firmware|device|mqtt', 2), sig('readme_keyword', 'iot|device|firmware|mqtt', 2)] },
];

function corpus(kind: SignalKind, input: DetectionInput): string[] {
  switch (kind) {
    case 'file_glob': return input.relativePaths;
    case 'dependency': return input.dependencies;
    case 'table_name': return input.tableNames;
    case 'readme_keyword': return [input.readmeText];
    case 'ui_text': return [input.uiText];
    case 'manifest_field': return [...input.relativePaths, input.readmeText];
  }
}

function matches(signal: TypeSignal, input: DetectionInput): string | null {
  if (!signal.pattern) return null;
  const regex = new RegExp(signal.pattern, 'i');
  for (const text of corpus(signal.kind, input)) {
    if (regex.test(text)) return `${signal.kind}: ${signal.pattern}`;
  }
  return null;
}

// Builds the detector input from the already-parsed snapshot: manifests give
// dependencies, README/HTML give text, migrations and schema files give table
// names. No extra disk reads.
export function buildDetectionInput(files: ParsedFileAnalysis[]): DetectionInput {
  const dependencies = new Set<string>();
  const readme: string[] = [];
  const ui: string[] = [];
  const tableNames = new Set<string>();
  for (const file of files) {
    if (file.excluded) continue;
    const content = file.rawRedactedContent ?? '';
    if (/(^|\/)package\.json$/i.test(file.relativePath)) {
      try {
        const manifest = JSON.parse(content) as Record<string, Record<string, unknown> | undefined>;
        for (const section of ['dependencies', 'devDependencies', 'peerDependencies']) {
          for (const name of Object.keys(manifest[section] ?? {})) dependencies.add(name);
        }
      } catch {
        // A malformed manifest is reported by the manifest parser elsewhere.
      }
    }
    if (/(^|\/)requirements\.txt$/i.test(file.relativePath)) {
      for (const line of content.split(/\r?\n/)) {
        const match = /^([A-Za-z0-9_.-]+)/.exec(line.trim());
        if (match) dependencies.add(match[1]);
      }
    }
    if (/readme/i.test(file.relativePath)) readme.push(content.slice(0, 20_000));
    if (/index\.html$/i.test(file.relativePath)) ui.push(content.slice(0, 20_000));
    for (const match of content.matchAll(/CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([A-Za-z_][\w]*)/gi)) {
      tableNames.add(match[1].toLowerCase());
    }
  }
  return {
    relativePaths: files.filter((file) => !file.excluded).map((file) => file.relativePath),
    dependencies: [...dependencies],
    readmeText: readme.join('\n'),
    uiText: ui.join('\n'),
    tableNames: [...tableNames],
  };
}

export function detectProjectTypes(input: DetectionInput): DetectionResult {
  const scored = PROJECT_TYPES.map((type) => {
    const evidence: string[] = [];
    let score = 0;
    for (const signal of type.signals) {
      const hit = matches(signal, input);
      if (hit) { score += signal.weight; evidence.push(hit); }
    }
    for (const signal of type.negative ?? []) {
      if (matches(signal, input)) score -= signal.weight;
    }
    return { id: type.id, name: type.name, score: Math.max(0, score), evidence };
  }).filter((entry) => entry.score > 0);

  const total = scored.reduce((sum, entry) => sum + entry.score, 0);
  const all: TypeDetection[] = scored
    .map((entry) => ({ ...entry, confidence: total ? Number((entry.score / total).toFixed(2)) : 0 }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const primary = all[0] ?? null;
  const second = all[1] ?? null;
  const ambiguities: string[] = [];
  if (!primary) ambiguities.push('No type signal matched; ask the owner.');
  if (primary && second && primary.confidence - second.confidence < 0.15) {
    ambiguities.push(`Close match between ${primary.id} and ${second.id} (${primary.confidence} vs ${second.confidence}); confirm with the owner or an LLM among the signal-backed types only.`);
  }
  if (primary && primary.confidence < 0.6) {
    ambiguities.push(`Primary confidence ${primary.confidence} is below 0.6; confirm with the owner.`);
  }
  return {
    primary,
    secondary: all.filter((entry) => entry !== primary && entry.confidence >= 0.35),
    all,
    ambiguous: ambiguities.length > 0,
    ambiguities,
  };
}
