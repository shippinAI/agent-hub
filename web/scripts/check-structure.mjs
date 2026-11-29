#!/usr/bin/env node
// Enforces the web folder law in docs/web/patterns.md. Run from web/: `npm run check:structure`.
// Rules apply to src/features/** (the new layout); legacy folders are checked only for imports into features.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = new URL('../src/', import.meta.url).pathname;
const FEATURES = join(SRC, 'features');
const MAX_DEPTH = 4; // path segments below src/, the file included: features/<feature>/<folder>/<File>
const FEATURE_FOLDERS = new Set(['components', 'pages', 'hooks']);
const ROLES = new Set(['schema', 'api', 'rules', 'parse', 'hash', 'store', 'test']);
const PASCAL = /^[A-Z][A-Za-z0-9]*\.tsx$/;
const ROLE_FILE = /^[a-z][a-z0-9-]*\.([a-z]+)(\.test)?\.ts$/;
const KEBAB = /^[a-z][a-z0-9-]*$/;

const problems = [];
const fail = (file, msg) => problems.push(`${relative(join(SRC, '..'), file)}: ${msg}`);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const importsOf = (text) => [...text.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g)]
  .map((m) => m[1] ?? m[2]);

if (existsSync(FEATURES)) {
  for (const feature of readdirSync(FEATURES)) {
    const root = join(FEATURES, feature);
    if (!statSync(root).isDirectory()) { fail(root, 'only feature folders belong directly under src/features'); continue; }
    if (!KEBAB.test(feature)) fail(root, 'feature folder names are kebab-case');
    for (const must of ['index.ts', 'README.md']) if (!existsSync(join(root, must))) fail(root, `a feature needs ${must}`);

    for (const file of walk(root)) {
      const rel = relative(root, file).split(sep);
      const name = rel.at(-1);
      if (relative(SRC, file).split(sep).length > MAX_DEPTH) fail(file, `deeper than ${MAX_DEPTH} levels below src/`);
      if (rel.length === 2 && !FEATURE_FOLDERS.has(rel[0])) fail(file, `subfolders of a feature are ${[...FEATURE_FOLDERS].join(', ')}`);
      if (rel.length === 2) {
        if (rel[0] === 'hooks' ? !/^use[A-Z][A-Za-z0-9]*\.ts$/.test(name) : !PASCAL.test(name)) {
          fail(file, rel[0] === 'hooks' ? 'hooks are named useThing.ts' : 'components and pages are PascalCase.tsx, one per file');
        }
      } else if (rel.length === 1 && !['index.ts', 'README.md'].includes(name) && !name.endsWith('.css')) {
        const m = ROLE_FILE.exec(name);
        if (!m || !ROLES.has(m[1])) fail(file, `top-level feature files are <topic>.<role>.ts with role in ${[...ROLES].join(', ')}`);
      } else if (name.endsWith('.css') && !/^[a-z][a-z0-9-]*\.css$/.test(name)) fail(file, 'stylesheets are kebab-case.css');

      if (!/\.(ts|tsx)$/.test(name)) continue;
      const text = readFileSync(file, 'utf8');
      if (/\bas any\b|:\s*any\b|<any>/.test(text)) fail(file, 'no `any`: type it, or check it with a schema');
      // The API boundary: only *.api.ts talks to the hub, and every one checks responses with a schema.
      if (/from ['"][./]+lib\/api['"]/.test(text) && !name.endsWith('.api.ts')) fail(file, 'only <topic>.api.ts imports lib/api');
      if (name.endsWith('.api.ts') && !/from ['"]\.\/[a-z-]+\.schema['"]/.test(text)) fail(file, 'an api module checks responses with its feature schema');
      for (const spec of importsOf(text)) {
        const other = /features\/([a-z0-9-]+)(\/.+)?$/.exec(spec);
        if (other && other[1] !== feature) fail(file, `import another feature through its index only (${spec})`);
        if (other && other[2]) fail(file, `import another feature through its index only (${spec})`);
      }
    }
  }
}

// Outside features: reach a feature only through its index.
for (const file of walk(SRC).filter((f) => !f.startsWith(FEATURES) && /\.(ts|tsx)$/.test(f))) {
  for (const spec of importsOf(readFileSync(file, 'utf8'))) {
    if (/features\/[a-z0-9-]+\/.+/.test(spec)) fail(file, `import a feature through its index only (${spec})`);
  }
}

if (problems.length) {
  console.error(`web structure: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('web structure: ok');
