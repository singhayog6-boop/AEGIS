import { runHeadlessAnalysis } from '../server/cli/headless.ts';

function argument(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const sourceDir = argument('path', '.')!;
const outPath = argument('out', 'aegis.sarif')!;
const format = outPath.toLowerCase().endsWith('.json') ? 'json' : 'sarif';

try {
  const result = await runHeadlessAnalysis({ sourceDir, outPath, format });
  console.log(`AEGIS ${result.status}: ${result.findings} finding(s) -> ${result.outPath}`);
} catch (err) {
  console.error('AEGIS analysis failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
