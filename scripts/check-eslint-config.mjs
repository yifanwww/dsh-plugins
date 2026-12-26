// Verifies that the layers a plugin or package composes actually reach its
// source files. A files glob that stops matching silently turns boundary rules
// off, so read the effective config instead of trusting the config file.
import { ESLint } from 'eslint';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const browserRules = ['no-restricted-imports', 'no-restricted-globals', 'no-restricted-syntax'];

const expectations = {
  host: { browser: false, globals: ['process'] },
  client: { browser: true, globals: ['window'] },
  shared: { browser: true, globals: ['window'] },
  test: { browser: false, globals: ['describe', 'process'] },
};

function isActive(setting) {
  const value = Array.isArray(setting) ? setting[0] : setting;
  return value === 'error' || value === 'warn' || value === 2 || value === 1;
}

function problemsFor(config, kind) {
  const problems = [];
  const rule = config.rules?.['dsh/runtime-imports'];

  if (kind === 'test') {
    if (isActive(rule)) {
      problems.push('test files must not get dsh/runtime-imports');
    }
  } else if (!isActive(rule)) {
    problems.push(`missing dsh/runtime-imports for the ${kind} layer`);
  } else if (rule[1]?.from !== kind) {
    problems.push(`expected dsh/runtime-imports from "${kind}", got ${JSON.stringify(rule[1]?.from)}`);
  }

  for (const name of browserRules) {
    const active = isActive(config.rules?.[name]);
    if (active !== expectations[kind].browser) {
      problems.push(`${name} should be ${expectations[kind].browser ? 'enabled' : 'disabled'} for the ${kind} layer`);
    }
  }

  for (const name of expectations[kind].globals) {
    if (config.languageOptions?.globals?.[name] === undefined) {
      problems.push(`missing the "${name}" global for the ${kind} layer`);
    }
  }

  return problems;
}

function directoryEntries(path) {
  return readdirSync(path, { withFileTypes: true });
}

function findSourceFile(dir) {
  const pending = [''];
  while (pending.length > 0) {
    const current = pending.shift();
    const entries = directoryEntries(join(root, dir, 'src', current)).sort((left, right) =>
      left.name.localeCompare(right.name),
    );
    for (const entry of entries) {
      const rel = current ? `${current}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__') pending.push(rel);
      } else if (!entry.name.endsWith('.d.ts') && /\.(?:ts|tsx)$/.test(entry.name)) {
        return `src/${rel}`;
      }
    }
  }
  return undefined;
}

function pluginProbes(dir) {
  const probes = [];
  if (existsSync(join(root, dir, 'src/host/index.ts'))) probes.push(['src/host/index.ts', 'host']);
  if (existsSync(join(root, dir, 'src/client/index.tsx'))) probes.push(['src/client/index.tsx', 'client']);
  probes.push(['src/shared/__eslint_probe__.ts', 'shared']);
  probes.push(['src/host/__tests__/__eslint_probe__.test.ts', 'test']);
  return probes;
}

function packageProbes(dir) {
  // Shared helpers are single-surface; the tsconfig name says which layer they use.
  const kind = existsSync(join(root, dir, 'tsconfig.client.json'))
    ? 'client'
    : existsSync(join(root, dir, 'tsconfig.host.json'))
      ? 'host'
      : 'test';
  const source = findSourceFile(dir);
  if (!source) throw new Error(`${dir}: found no source file to check`);
  return [
    [source, kind],
    ['src/__eslint_probe__.ts', kind],
    ['src/__eslint_probe__.tsx', kind],
    ['src/__tests__/__eslint_probe__.test.ts', 'test'],
  ];
}

const probes = new Map();
for (const entry of directoryEntries(join(root, 'plugins'))) {
  if (entry.isDirectory()) probes.set(`plugins/${entry.name}`, pluginProbes(`plugins/${entry.name}`));
}
for (const entry of directoryEntries(join(root, 'packages'))) {
  if (entry.isDirectory()) probes.set(`packages/${entry.name}`, packageProbes(`packages/${entry.name}`));
}
probes.set('templates/plugin', pluginProbes('templates/plugin'));

let checked = 0;
let failed = false;

for (const [dir, files] of probes) {
  const eslint = new ESLint({ cwd: join(root, dir) });
  for (const [file, kind] of files) {
    const config = await eslint.calculateConfigForFile(file);
    checked += 1;
    if (!config) {
      console.error(`${dir}/${file}: ignored by ESLint; expected the ${kind} layer`);
      failed = true;
      continue;
    }
    for (const problem of problemsFor(config, kind)) {
      console.error(`${dir}/${file}: ${problem}`);
      failed = true;
    }
  }
}

if (failed) {
  process.exitCode = 1;
} else {
  console.log(`Checked the effective ESLint config for ${checked} probe files in ${probes.size} packages.`);
}
