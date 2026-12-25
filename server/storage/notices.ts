import fs from 'node:fs';
import path from 'node:path';

// Third-party attribution for distributed bundles: reads the license field of
// every installed package. It records what the packages declare; it does not
// judge compatibility (that is a legal review).
export interface PackageLicense {
  name: string;
  version: string;
  license: string;
}

function readPackage(dir: string): PackageLicense | null {
  const manifest = path.join(dir, 'package.json');
  if (!fs.existsSync(manifest)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(manifest, 'utf8')) as {
      name?: unknown;
      version?: unknown;
      license?: unknown;
      licenses?: unknown;
    };
    const name = typeof parsed.name === 'string' ? parsed.name : '';
    if (!name) return null;
    const rawLicense = parsed.license
      ?? (Array.isArray(parsed.licenses) ? (parsed.licenses as Array<{ type?: string }>).map((entry) => entry.type).filter(Boolean).join(' OR ') : undefined);
    // The legacy npm shape allows { type: 'MIT' } instead of a string.
    const licenseText = typeof rawLicense === 'string'
      ? rawLicense
      : (rawLicense as { type?: unknown } | undefined)?.type;
    const license = typeof licenseText === 'string' && licenseText.trim() ? licenseText.trim() : 'UNKNOWN';
    return { name, version: typeof parsed.version === 'string' ? parsed.version : '', license };
  } catch {
    return null;
  }
}

export function collectInstalledLicenses(nodeModulesDir: string): PackageLicense[] {
  if (!fs.existsSync(nodeModulesDir)) return [];
  const found: PackageLicense[] = [];
  for (const entry of fs.readdirSync(nodeModulesDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    if (entry.name.startsWith('@')) {
      const scopeDir = path.join(nodeModulesDir, entry.name);
      for (const scoped of fs.readdirSync(scopeDir, { withFileTypes: true })) {
        if (!scoped.isDirectory()) continue;
        const pkg = readPackage(path.join(scopeDir, scoped.name));
        if (pkg) found.push(pkg);
      }
      continue;
    }
    const pkg = readPackage(path.join(nodeModulesDir, entry.name));
    if (pkg) found.push(pkg);
  }
  const unique = new Map(found.map((pkg) => [`${pkg.name}@${pkg.version}`, pkg]));
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

export function renderNotices(licenses: PackageLicense[], generatedAt = new Date()): string {
  const unknown = licenses.filter((pkg) => pkg.license === 'UNKNOWN').length;
  const cell = (value: string) => value.replace(/\|/g, '\\|');
  return [
    '# Third-party notices',
    '',
    `Generated ${generatedAt.toISOString()} from the installed packages (${licenses.length} packages, ${unknown} without a declared license).`,
    'This list records what each package declares; verify it against a lockfile and review license compatibility before distributing binaries.',
    '',
    '| Package | Version | Declared license |',
    '| --- | --- | --- |',
    ...licenses.map((pkg) => `| ${cell(pkg.name)} | ${cell(pkg.version)} | ${cell(pkg.license)} |`),
    '',
  ].join('\n');
}
