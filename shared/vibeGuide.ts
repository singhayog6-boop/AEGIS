// Plain-language guide data shared by the Vibe -> Pro screen and the generated
// documents. No Node APIs here so it is safe to import in the browser bundle.

export function explainTechnology(name: string): string {
  const n = name.toLowerCase();
  const rules: Array<[string, string]> = [
    ['next', 'React-based framework: screens/pages, routing and server code in one project.'],
    ['react', 'Frontend library: screens are built from reusable components.'],
    ['vue', 'Frontend framework: screens are built from reusable components.'],
    ['angular', 'Frontend framework: structured screens, services and routing.'],
    ['svelte', 'Frontend framework: compiles components into fast screen code.'],
    ['typescript', 'JavaScript with type checks — catches many mistakes before running.'],
    ['javascript', 'Main language of web screens and servers.'],
    ['node', 'Runs JavaScript outside the browser (backend/server side).'],
    ['express', 'Backend framework: defines API routes (URLs the server answers).'],
    ['fastapi', 'Python backend framework: defines API routes with automatic validation.'],
    ['django', 'Python backend framework: routes, database models and admin screens.'],
    ['flask', 'Python backend framework: defines API routes.'],
    ['laravel', 'PHP backend framework: routes, database models and views.'],
    ['postgres', 'Database: stores the app data in tables.'],
    ['mysql', 'Database: stores the app data in tables.'],
    ['sqlite', 'Small file-based database: stores app data in one file.'],
    ['mongo', 'Database that stores data as documents (JSON-like) instead of tables.'],
    ['prisma', 'Tool to talk to the database from code safely (typed queries).'],
    ['tailwind', 'Styling utility classes: design of screens (spacing, colours).'],
    ['vite', 'Frontend build/dev server tool.'],
    ['webpack', 'Build tool: bundles frontend code into files the browser loads.'],
    ['docker', 'Packages the app so it runs the same way on any machine.'],
    ['redis', 'Fast in-memory store: cache, queues and session data.'],
    ['graphql', 'API style where the screen asks for exactly the data fields it needs.'],
    ['python', 'Programming language used on the server side (and scripts/tests).'],
    ['php', 'Programming language mainly used on the server side.'],
    ['java', 'Programming language used for backend apps and Android.'],
    ['go', 'Programming language often used for fast backend services.'],
    ['rust', 'Programming language focused on safety and speed.'],
  ];
  for (const [key, text] of rules) if (n.includes(key)) return text;
  return 'Detected from project manifests; verify its exact role in the importing files (Not verified from the name alone).';
}

function folderMeaning(top: string): string {
  const map: Record<string, string> = {
    src: 'main source code of the project',
    server: 'backend — server side work (API, logic, database access)',
    backend: 'backend — server side work (API, logic, database access)',
    api: 'backend API routes',
    client: 'frontend — what the user sees (screens)',
    frontend: 'frontend — what the user sees (screens)',
    web: 'frontend / web screens',
    components: 'reusable screen parts (buttons, cards, forms)',
    pages: 'full screens/pages',
    app: 'app entry and screens',
    views: 'screens/pages',
    screens: 'full screens/pages',
    tests: 'automated tests',
    test: 'automated tests',
    public: 'static files served as-is (images, html, css)',
    static: 'static files served as-is (images, html, css)',
    assets: 'images and other static assets',
    docs: 'documentation',
    shared: 'code shared by frontend and backend',
    lib: 'shared helper code',
    utils: 'small helper functions',
    database: 'database schema / migrations and data access',
    db: 'database schema / migrations and data access',
    migrations: 'database structure change files (applied in order)',
    config: 'configuration files',
    scripts: 'small helper/command scripts',
    '.': 'files kept at the project root',
  };
  return map[top.toLowerCase()] || 'verify by opening the files — do not guess from the folder name';
}

export function folderGroups(paths: string[]): Array<{ top: string; count: number; meaning: string }> {
  const counts = new Map<string, number>();
  for (const p of paths) {
    const top = p.includes('/') ? p.split('/')[0] : '.';
    counts.set(top, (counts.get(top) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([top, count]) => ({ top, count, meaning: folderMeaning(top) }));
}

export const AUDIT_DEBUG_STEPS: Array<{ title: string; body: string }> = [
  { title: '1. Problem', body: 'State what the user sees going wrong, in one line. Record what you observed, not a guess.' },
  { title: '2. Evidence', body: 'Give the file:line where the problem appears. Do not claim a fix without evidence.' },
  { title: '3. Root cause', body: 'Explain why it happens — the underlying cause, not the symptom.' },
  { title: '4. Fix applied', body: 'Name the files changed and describe each change in plain language.' },
  { title: '5. Verification', body: 'List the tests, build steps and manual checks you ran, with their actual results.' },
  { title: '6. Regression risk', body: 'Identify what else could have broken and how you checked it.' },
  { title: '7. Not verified', body: 'If a check was not run, write "Not verified" explicitly. Never report "done" without proof.' },
];

export const SCREEN_TEST_CHECKLIST: string[] = [
  'Start the application and open every screen one by one.',
  'Check the browser console (F12) for red errors.',
  'Check the Network tab for 404 and 500 responses.',
  'Actually exercise every button, form, search and link — do not rely on appearance alone.',
  'Check each screen in both the empty state and the populated state.',
  'Open every screen at a mobile width and confirm nothing is clipped or overlapping.',
  'Mark any check you did not perform as "Not verified".',
];
