import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Archiver } from 'archiver';

const require = createRequire(import.meta.url);
const { ZipArchive } = require('archiver') as unknown as {
  ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
};

async function buildZipFromFiles(
  outZipPath: string,
  entries: Array<{ name: string; content: string }>,
): Promise<string> {
  fs.mkdirSync(path.dirname(outZipPath), { recursive: true });
  await new Promise<void>((resolve, reject) => {
    const output = fs.createWriteStream(outZipPath);
    const archive = new ZipArchive({ zlib: { level: 6 } });
    output.on('close', () => resolve());
    archive.on('error', (err: Error) => reject(err));
    archive.pipe(output);
    for (const item of entries) {
      archive.append(item.content, { name: item.name });
    }
    void archive.finalize();
  });
  return outZipPath;
}

export async function createHealthyStaticZip(tmpDir: string): Promise<string> {
  return buildZipFromFiles(path.join(tmpDir, 'healthy-static.zip'), [
    {
      name: 'portfolio/index.html',
      content: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Studio Portfolio</title><link rel="stylesheet" href="styles.css"></head>
<body><main><h1>Engineering Portfolio</h1></main><script src="app.js"></script></body>
</html>`,
    },
    {
      name: 'portfolio/styles.css',
      content: `body { font-family: sans-serif; margin: 0; background: #101216; color: #eceff1; }`,
    },
    {
      name: 'portfolio/app.js',
      content: `document.addEventListener('DOMContentLoaded', () => {\n  console.info('Portfolio ready');\n});\n`,
    },
    {
      name: 'portfolio/README.md',
      content: `# Portfolio Site\nStatic portfolio template.\n`,
    },
  ]);
}

export async function createBrokenFullStackZip(tmpDir: string): Promise<string> {
  return buildZipFromFiles(path.join(tmpDir, 'broken-fullstack.zip'), [
    {
      name: 'acme-app/package.json',
      content: JSON.stringify(
        {
          name: 'acme-app',
          version: '1.0.0',
          scripts: { dev: 'tsx server/index.ts', build: 'vite build' },
          dependencies: {
            express: '^4.21.0',
            react: '^19.0.0',
            'react-dom': '^19.0.0',
          },
          devDependencies: {
            typescript: '^5.7.0',
            vite: '^6.0.0',
          },
        },
        null,
        2,
      ),
    },
    {
      name: 'acme-app/index.html',
      content: `<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>`,
    },
    {
      name: 'acme-app/src/main.tsx',
      content: `import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport App from './App';\ncreateRoot(document.getElementById('root')!).render(<App />);\n`,
    },
    {
      name: 'acme-app/src/App.tsx',
      content: `import React, { useEffect } from 'react';\nimport { MissingPanel } from './MissingPanel';\nexport default function App() {\n  useEffect(() => {\n    fetch('/api/orders');\n  }, []);\n  return <div><MissingPanel /></div>;\n}\n`,
    },
    {
      name: 'acme-app/src/badSyntax.ts',
      content: `export function broken( {\n  return 42;\n}\n`,
    },
    {
      name: 'acme-app/src/orphanHelper.ts',
      content: `export function unusedInternalHelper() {\n  return 'unused';\n}\n`,
    },
    {
      name: 'acme-app/server/index.ts',
      content: `import express from 'express';\nconst app = express();\napp.get('/api/health', (_req, res) => {\n  try {\n    res.json({ ok: true });\n  } catch (e) {\n  }\n});\napp.listen(3000);\n`,
    },
    {
      name: 'acme-app/server/secrets.ts',
      content: `export const GITHUB_TOKEN = '${['ghp_', '1234567890abcdefghijklmnopqrstuvwx99'].join('')}';\n`,
    },
  ]);
}

export function createMalformedZip(tmpDir: string): string {
  fs.mkdirSync(tmpDir, { recursive: true });
  const badPath = path.join(tmpDir, 'malformed.zip');
  fs.writeFileSync(badPath, 'NOT_A_VALID_ZIP_BINARY_PAYLOAD', 'utf8');
  return badPath;
}

/**
 * Constructs a minimal raw ZIP binary containing a directory traversal entry ("../../etc/passwd")
 * so archive security validation can be verified deterministically without external zip tools.
 */
export function createPathTraversalZip(tmpDir: string): string {
  fs.mkdirSync(tmpDir, { recursive: true });
  const zipPath = path.join(tmpDir, 'traversal.zip');
  const fileName = Buffer.from('../../etc/passwd', 'utf8');
  const data = Buffer.from('root:x:0:0:', 'utf8');

  // Local file header (30 bytes + filename)
  const local = Buffer.alloc(30 + fileName.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4); // version needed
  local.writeUInt16LE(0, 6); // flags
  local.writeUInt16LE(0, 8); // store (no compression)
  local.writeUInt16LE(0, 10);
  local.writeUInt16LE(0, 12);
  local.writeUInt32LE(0, 14); // crc placeholder
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(fileName.length, 26);
  local.writeUInt16LE(0, 28);
  fileName.copy(local, 30);

  const cdOffset = local.length + data.length;
  const cd = Buffer.alloc(46 + fileName.length);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0, 8);
  cd.writeUInt16LE(0, 10);
  cd.writeUInt16LE(0, 12);
  cd.writeUInt16LE(0, 14);
  cd.writeUInt32LE(0, 16);
  cd.writeUInt32LE(data.length, 20);
  cd.writeUInt32LE(data.length, 24);
  cd.writeUInt16LE(fileName.length, 28);
  cd.writeUInt16LE(0, 30);
  cd.writeUInt16LE(0, 32);
  cd.writeUInt16LE(0, 34);
  cd.writeUInt16LE(0, 36);
  cd.writeUInt32LE(0, 38);
  cd.writeUInt32LE(0, 42);
  fileName.copy(cd, 46);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(zipPath, Buffer.concat([local, data, cd, eocd]));
  return zipPath;
}
