import fs from 'node:fs';
import path from 'node:path';
import type { TechDetectionRecord } from '../../shared/contracts.ts';

export interface PackageManifestSummary {
  name?: string;
  description?: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  workspaces: string[];
  license?: string;
}

export interface ProjectDetectionSummary {
  technologies: TechDetectionRecord[];
  detectedStack: string[];
  primaryLanguage: string;
  applicationType: string;
  defaultPurpose: string;
  intendedUsers: string;
  manifests: PackageManifestSummary[];
  hasFrontend: boolean;
  hasBackend: boolean;
  hasDatabase: boolean;
  hasAuth: boolean;
  hasPayments: boolean;
  hasTracking: boolean;
  hasAiIntegration: boolean;
  hasTests: boolean;
  isMonorepo: boolean;
  capabilityLimitations: string[];
}

const CAPABILITY_MATRIX: Record<
  string,
  { parserSupported: boolean; supportedChecks: string[]; unsupportedFeatures: string[] }
> = {
  TypeScript: {
    parserSupported: true,
    supportedChecks: ['esbuild syntax validation', 'Syntax diagnostics', 'Import/export graph', 'Babel symbol extraction with pattern fallback'],
    unsupportedFeatures: ['Full cross-package type-checking without node_modules'],
  },
  JavaScript: {
    parserSupported: true,
    supportedChecks: ['esbuild syntax validation', 'Syntax diagnostics', 'Import/export graph', 'Babel symbol extraction with pattern fallback'],
    unsupportedFeatures: ['Dynamic eval/runtime-computed requires'],
  },
  React: {
    parserSupported: true,
    supportedChecks: ['JSX/TSX component detection', 'Asset & CSS import checks', 'DangerouslySetInnerHTML check'],
    unsupportedFeatures: ['Runtime browser rendering verification'],
  },
  'Node.js': {
    parserSupported: true,
    supportedChecks: ['Route extraction', 'Middleware detection', 'Env & secret checks', 'Manifest checks'],
    unsupportedFeatures: ['Live runtime execution of imported project'],
  },
  Python: {
    parserSupported: false,
    supportedChecks: ['Lezer syntax tree and import extraction within size limit', 'Manifest parsing (requirements.txt/pyproject.toml)', 'Security pattern checks'],
    unsupportedFeatures: ['CPython compiler diagnostics and runtime analysis'],
  },
  Go: {
    parserSupported: false,
    supportedChecks: ['Manifest detection and generic text markers only'],
    unsupportedFeatures: ['Go compiler type-checking'],
  },
  Rust: {
    parserSupported: false,
    supportedChecks: ['Manifest detection and generic text markers only'],
    unsupportedFeatures: ['Borrow-checker / rustc AST diagnostics'],
  },
  Java: {
    parserSupported: false,
    supportedChecks: ['Manifest detection and generic text markers only'],
    unsupportedFeatures: ['JVM bytecode/compiler verification'],
  },
  PHP: {
    parserSupported: false,
    supportedChecks: ['Manifest detection and generic text markers only'],
    unsupportedFeatures: ['Full PHP AST parser'],
  },
  'C# / .NET': {
    parserSupported: false,
    supportedChecks: ['Manifest detection and generic text markers only'],
    unsupportedFeatures: ['Roslyn compiler verification'],
  },
  'Static HTML/CSS/JS': {
    parserSupported: false,
    supportedChecks: ['HTML asset/link integrity', 'Script tag resolution', 'CSS reference checks'],
    unsupportedFeatures: ['Browser layout rendering'],
  },
};

export function detectProjectTechnologies(
  sourceRootDir: string,
  allRelativePaths: string[],
): ProjectDetectionSummary {
  const pathSet = new Set(allRelativePaths);
  const technologies: TechDetectionRecord[] = [];
  const seenTech = new Set<string>();
  const manifests: PackageManifestSummary[] = [];
  const capabilityLimitations: string[] = [];

  const addTech = (
    name: string,
    family: string,
    version: string | null,
    confidence: 'Confirmed' | 'Probable',
    evidence: string,
  ) => {
    if (seenTech.has(name)) return;
    seenTech.add(name);
    const matrix = CAPABILITY_MATRIX[name] ||
      CAPABILITY_MATRIX[family] || {
        parserSupported: false,
        supportedChecks: ['File inventory', 'Manifest/config evidence scan'],
        unsupportedFeatures: ['Dedicated AST parser not configured for this technology'],
      };
    technologies.push({
      name,
      family,
      version,
      confidence,
      evidence,
      parserSupported: matrix.parserSupported,
      supportedChecks: matrix.supportedChecks,
      unsupportedFeatures: matrix.unsupportedFeatures,
    });
  };

  // 1. Inspect package.json manifests (root and workspace subpackages)
  const packageJsonPaths = allRelativePaths.filter(
    (p) => (p === 'package.json' || p.endsWith('/package.json')) && !p.includes('node_modules/'),
  );

  for (const pkgPath of packageJsonPaths) {
    try {
      const raw = fs.readFileSync(path.join(sourceRootDir, pkgPath), 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const deps = (parsed.dependencies as Record<string, string>) || {};
      const devDeps = (parsed.devDependencies as Record<string, string>) || {};
      const scripts = (parsed.scripts as Record<string, string>) || {};
      const workspaces = Array.isArray(parsed.workspaces)
        ? (parsed.workspaces as string[])
        : [];
      manifests.push({
        name: typeof parsed.name === 'string' ? parsed.name : undefined,
        description: typeof parsed.description === 'string' ? parsed.description : undefined,
        scripts,
        dependencies: deps,
        devDependencies: devDeps,
        workspaces,
        license: typeof parsed.license === 'string' ? parsed.license : undefined,
      });

      const allDeps = { ...deps, ...devDeps };
      const checkDep = (depName: string, label: string, family: string) => {
        if (allDeps[depName]) {
          addTech(label, family, allDeps[depName], 'Confirmed', `${pkgPath} dependency "${depName}": ${allDeps[depName]}`);
        }
      };

      addTech('Node.js', 'Node.js', null, 'Confirmed', `Manifest present at ${pkgPath}`);
      checkDep('typescript', 'TypeScript', 'TypeScript');
      checkDep('react', 'React', 'React');
      checkDep('vite', 'Vite', 'React');
      checkDep('next', 'Next.js', 'React');
      checkDep('vue', 'Vue', 'JavaScript');
      checkDep('@angular/core', 'Angular', 'TypeScript');
      checkDep('svelte', 'Svelte', 'JavaScript');
      checkDep('express', 'Express', 'Node.js');
      checkDep('fastify', 'Fastify', 'Node.js');
      checkDep('@nestjs/core', 'NestJS', 'Node.js');
      checkDep('electron', 'Electron', 'Node.js');
      checkDep('react-native', 'React Native', 'Mobile');
      checkDep('expo', 'Expo', 'Mobile');
      checkDep('tailwindcss', 'Tailwind CSS', 'CSS');
      checkDep('@google/genai', 'Google GenAI SDK', 'AI');
      checkDep('@google/generative-ai', 'Google Generative AI SDK', 'AI');
      checkDep('openai', 'OpenAI SDK', 'AI');
      checkDep('@anthropic-ai/sdk', 'Anthropic SDK', 'AI');
      checkDep('langchain', 'LangChain', 'AI');
      checkDep('drizzle-orm', 'Drizzle ORM', 'Database');
      checkDep('prisma', 'Prisma ORM', 'Database');
      checkDep('@prisma/client', 'Prisma Client', 'Database');
      checkDep('mongoose', 'Mongoose (MongoDB)', 'Database');
      checkDep('pg', 'PostgreSQL (pg)', 'Database');
      checkDep('better-sqlite3', 'SQLite (better-sqlite3)', 'Database');
      checkDep('sqlite3', 'SQLite', 'Database');
      checkDep('mysql2', 'MySQL', 'Database');
      checkDep('mysql', 'MySQL', 'Database');
      checkDep('knex', 'Knex', 'Database');
      checkDep('sequelize', 'Sequelize', 'Database');
      checkDep('typeorm', 'TypeORM', 'Database');
      checkDep('drizzle-orm', 'Drizzle ORM', 'Database');
      checkDep('mongodb', 'MongoDB', 'Database');
      checkDep('@supabase/supabase-js', 'Supabase', 'Database');
      checkDep('stripe', 'Stripe SDK', 'Payments');
      checkDep('razorpay', 'Razorpay SDK', 'Payments');
      checkDep('jsonwebtoken', 'JWT Authentication', 'Auth');
      checkDep('passport', 'Passport Auth', 'Auth');
      checkDep('next-auth', 'NextAuth', 'Auth');
      checkDep('firebase', 'Firebase SDK', 'Backend/BaaS');
      checkDep('vitest', 'Vitest', 'Testing');
      checkDep('jest', 'Jest', 'Testing');
      checkDep('@playwright/test', 'Playwright', 'Testing');
    } catch {
      capabilityLimitations.push(`Unable to parse JSON manifest at ${pkgPath}`);
    }
  }

  // 2. Python detection
  const hasReqTxt = pathSet.has('requirements.txt') || allRelativePaths.some((p) => p.endsWith('/requirements.txt'));
  const hasPyproject = pathSet.has('pyproject.toml');
  const pyFiles = allRelativePaths.filter((p) => p.endsWith('.py'));
  if (hasReqTxt || hasPyproject || pyFiles.length > 0) {
    addTech(
      'Python',
      'Python',
      null,
      'Confirmed',
      hasPyproject ? 'pyproject.toml' : hasReqTxt ? 'requirements.txt' : `${pyFiles.length} .py source files`,
    );
    const reqContents = allRelativePaths
      .filter((p) => p.endsWith('requirements.txt') || p.endsWith('pyproject.toml'))
      .map((p) => {
        try {
          return { p, content: fs.readFileSync(path.join(sourceRootDir, p), 'utf8') };
        } catch {
          return { p, content: '' };
        }
      });
    for (const { p, content } of reqContents) {
      if (/fastapi/i.test(content)) addTech('FastAPI', 'Python', null, 'Confirmed', `Declared in ${p}`);
      if (/flask/i.test(content)) addTech('Flask', 'Python', null, 'Confirmed', `Declared in ${p}`);
      if (/django/i.test(content)) addTech('Django', 'Python', null, 'Confirmed', `Declared in ${p}`);
      if (/sqlalchemy/i.test(content)) addTech('SQLAlchemy', 'Database', null, 'Confirmed', `Declared in ${p}`);
      if (/pytest/i.test(content)) addTech('Pytest', 'Testing', null, 'Confirmed', `Declared in ${p}`);
      if (/google-genai|openai|anthropic/i.test(content)) addTech('Python AI SDK', 'AI', null, 'Confirmed', `Declared in ${p}`);
    }
  }

  // 3. Other languages / ecosystems
  if (pathSet.has('go.mod') || allRelativePaths.some((p) => p.endsWith('.go'))) {
    addTech('Go', 'Go', null, 'Confirmed', pathSet.has('go.mod') ? 'go.mod present' : '.go source files present');
  }
  if (pathSet.has('Cargo.toml') || allRelativePaths.some((p) => p.endsWith('.rs'))) {
    addTech('Rust', 'Rust', null, 'Confirmed', pathSet.has('Cargo.toml') ? 'Cargo.toml present' : '.rs source files present');
  }
  if (pathSet.has('composer.json') || allRelativePaths.some((p) => p.endsWith('.php'))) {
    addTech('PHP', 'PHP', null, 'Confirmed', pathSet.has('composer.json') ? 'composer.json present' : '.php source files present');
    if (pathSet.has('artisan')) addTech('Laravel', 'PHP', null, 'Confirmed', 'artisan CLI file present');
  }
  if (pathSet.has('pom.xml') || pathSet.has('build.gradle') || allRelativePaths.some((p) => p.endsWith('.java'))) {
    addTech('Java', 'Java', null, 'Confirmed', 'Java source/build manifest present');
  }
  if (allRelativePaths.some((p) => p.endsWith('.csproj') || p.endsWith('.sln') || p.endsWith('.cs'))) {
    addTech('C# / .NET', 'C# / .NET', null, 'Confirmed', '.NET project or .cs source files present');
  }
  if (allRelativePaths.some((p) => p.endsWith('.html')) && !seenTech.has('React') && !seenTech.has('Vue') && !seenTech.has('Angular')) {
    addTech('Static HTML/CSS/JS', 'Static HTML/CSS/JS', null, 'Confirmed', 'HTML entry document without SPA framework');
  }
  if (allRelativePaths.some((p) => p.endsWith('.sql')) || allRelativePaths.some((p) => /schema\.prisma$/i.test(p))) {
    addTech('SQL / Schema', 'Database', null, 'Confirmed', 'SQL or schema definition files present');
  }
  if (allRelativePaths.some((p) => p.endsWith('.ts') || p.endsWith('.tsx')) && !seenTech.has('TypeScript')) {
    addTech('TypeScript', 'TypeScript', null, 'Confirmed', '.ts/.tsx source files present');
  }
  if (allRelativePaths.some((p) => p.endsWith('.js') || p.endsWith('.jsx')) && !seenTech.has('JavaScript')) {
    addTech('JavaScript', 'JavaScript', null, 'Confirmed', '.js/.jsx source files present');
  }

  // 4. Language breakdown
  const extCounts = new Map<string, number>();
  for (const p of allRelativePaths) {
    if (p.includes('node_modules/') || p.includes('dist/') || p.includes('.git/')) continue;
    const ext = path.posix.extname(p).toLowerCase();
    if (ext) extCounts.set(ext, (extCounts.get(ext) || 0) + 1);
  }
  const primaryLanguage = inferPrimaryLanguage(extCounts, seenTech);

  const isMonorepo =
    manifests.some((m) => m.workspaces.length > 0) ||
    pathSet.has('pnpm-workspace.yaml') ||
    pathSet.has('turbo.json') ||
    pathSet.has('nx.json') ||
    packageJsonPaths.length > 1;
  if (isMonorepo) {
    addTech('Monorepo Workspace', 'Monorepo', null, 'Confirmed', 'Multiple package manifests or workspace config detected');
  }

  const hasFrontend =
    seenTech.has('React') ||
    seenTech.has('Vue') ||
    seenTech.has('Angular') ||
    seenTech.has('Svelte') ||
    seenTech.has('Next.js') ||
    seenTech.has('Static HTML/CSS/JS') ||
    allRelativePaths.some((p) => /\.(tsx|jsx|html|vue|svelte)$/i.test(p));

  const hasBackend =
    seenTech.has('Express') ||
    seenTech.has('Fastify') ||
    seenTech.has('NestJS') ||
    seenTech.has('FastAPI') ||
    seenTech.has('Flask') ||
    seenTech.has('Django') ||
    seenTech.has('Laravel') ||
    allRelativePaths.some((p) => /(^|\/)(server|backend|api|routes|controllers)\//i.test(p) || /^server\.(ts|js|py)$/i.test(p));

  const hasDatabase =
    technologies.some((t) => t.family === 'Database') ||
    allRelativePaths.some((p) => /\.(sql|prisma|sqlite|db)$/i.test(p) || /migrations?\//i.test(p));

  const hasAuth =
    technologies.some((t) => t.family === 'Auth') ||
    allRelativePaths.some((p) => /auth|login|session|passport|jwt/i.test(p));

  const hasPayments = technologies.some((t) => t.family === 'Payments');
  const hasTracking = allRelativePaths.some((p) => /analytics|gtag|posthog|mixpanel|segment/i.test(p));
  const hasAiIntegration = technologies.some((t) => t.family === 'AI');
  const hasTests =
    technologies.some((t) => t.family === 'Testing') ||
    allRelativePaths.some((p) => /\.(test|spec)\.[jt]sx?$/i.test(p) || /(^|\/)(tests?|__tests__)\//i.test(p));

  let applicationType = 'Software Project';
  if (isMonorepo) applicationType = 'Monorepo Application';
  else if (hasFrontend && hasBackend) applicationType = 'Full-Stack Web Application';
  else if (hasFrontend) applicationType = seenTech.has('Static HTML/CSS/JS') ? 'Static Web Application' : 'Frontend Web Application';
  else if (hasBackend) applicationType = 'Backend API / Service';
  else if (seenTech.has('Python')) applicationType = 'Python Application';

  const rootManifest = manifests[0];
  const defaultPurpose =
    rootManifest?.description ||
    `A ${applicationType} built primarily with ${primaryLanguage}${technologies.length > 0 ? ` (${technologies.slice(0, 4).map((t) => t.name).join(', ')})` : ''}.`;

  const intendedUsers = hasAuth
    ? 'Authenticated end-users and application operators (inferred from auth modules; unverified business context)'
    : 'End-users or developers interacting with the application interface (inferred from project structure)';

  if (technologies.some((t) => !t.parserSupported)) {
    capabilityLimitations.push(
      `Non-JS/TS languages (${technologies.filter((t) => !t.parserSupported).map((t) => t.name).join(', ')}) use structural regex and manifest inspection rather than full compiler AST parsing.`,
    );
  }

  return {
    technologies,
    detectedStack: technologies.map((t) => (t.version ? `${t.name} (${t.version})` : t.name)),
    primaryLanguage,
    applicationType,
    defaultPurpose,
    intendedUsers,
    manifests,
    hasFrontend,
    hasBackend,
    hasDatabase,
    hasAuth,
    hasPayments,
    hasTracking,
    hasAiIntegration,
    hasTests,
    isMonorepo,
    capabilityLimitations,
  };
}

function inferPrimaryLanguage(extCounts: Map<string, number>, seenTech: Set<string>): string {
  const tsCount = (extCounts.get('.ts') || 0) + (extCounts.get('.tsx') || 0);
  const jsCount = (extCounts.get('.js') || 0) + (extCounts.get('.jsx') || 0) + (extCounts.get('.mjs') || 0);
  const pyCount = extCounts.get('.py') || 0;
  const goCount = extCounts.get('.go') || 0;
  const rsCount = extCounts.get('.rs') || 0;
  const javaCount = extCounts.get('.java') || 0;
  const phpCount = extCounts.get('.php') || 0;
  const csCount = extCounts.get('.cs') || 0;
  const htmlCount = extCounts.get('.html') || 0;

  const candidates: Array<[string, number]> = [
    ['TypeScript', tsCount],
    ['JavaScript', jsCount],
    ['Python', pyCount],
    ['Go', goCount],
    ['Rust', rsCount],
    ['Java', javaCount],
    ['PHP', phpCount],
    ['C#', csCount],
    ['HTML/CSS/JS', htmlCount],
  ];
  candidates.sort((a, b) => b[1] - a[1]);
  if (candidates[0][1] > 0) return candidates[0][0];
  if (seenTech.size > 0) return Array.from(seenTech)[0];
  return 'Unknown';
}
