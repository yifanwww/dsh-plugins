#!/usr/bin/env node
/**
 * Scaffold one plugin package from `templates/plugin`.
 *
 *   pnpm new <slug> [--title <title>] [--description <text>]
 *
 * The slug names both the directory and the package: `plugins/<slug>` becomes
 * `<scope><slug>` (scope from `dsh-plugins.config.json`). The patch row id,
 * the browser module id, the locale stubs, and the README are derived from it,
 * so a generated plugin already satisfies `pnpm check:plugin`.
 *
 * Both halves are authored in TypeScript: `src/host/index.ts` and
 * `src/client/index.tsx` are built once into the ignored `lib/` directory
 * during scaffolding.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { parseArgs as parseCliArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import config from '../dsh-plugins.config.json' with { type: 'json' };
import { lifecycleFile, readLifecycle, slugPattern } from './plugin-lifecycle.mjs';

const root = join(import.meta.dirname, '..');
const templateDir = join(root, 'templates', 'plugin');
const pluginsDir = join(root, 'plugins');

const scope = config.packageScope;

function fail(message, hint) {
  console.error(`new-plugin: ${message}`);
  if (hint) console.error(`\n${hint}`);
  process.exit(1);
}

function parseArgs(argv) {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseCliArgs({
      args: argv,
      allowPositionals: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        title: { type: 'string' },
        description: { type: 'string' },
      },
    }));
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error), usage());
  }
  if (!values.help && positionals.length !== 1) fail('expected exactly one <slug>', usage());
  return { slug: positionals[0], ...values };
}

function usage() {
  return [
    'Usage: pnpm new <slug> [--title <title>] [--description <text>]',
    '',
    'The starter authors its Host and browser halves in TypeScript and builds both into lib/.',
    '',
    'Examples:',
    '  pnpm new composer-badge --title "Composer badge"',
    '  pnpm new github-panel --title "GitHub panel"',
  ].join('\n');
}

/** `composer-badge` -> `Composer badge` (sentence case, as plugin titles use). */
function titleFromSlug(slug) {
  const words = slug.split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Read every file below the template directory, as paths relative to it. */
function listTemplateFiles(dir, base = dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTemplateFiles(full, base));
    else if (entry.isFile()) out.push(relative(base, full));
  }
  return out.sort();
}

const { slug, title, description, help } = parseArgs(process.argv.slice(2));
if (help) {
  console.log(usage());
  process.exit(0);
}

if (!slugPattern.test(slug)) {
  fail(
    `"${slug}" is not a slug`,
    'Use lower-case words joined by single hyphens, starting with a letter: composer-badge.',
  );
}
if (title !== undefined && /["'\\\r\n]/.test(title)) fail('--title cannot contain quotes, backslashes or newlines');
if (description !== undefined && /["\\\r\n]/.test(description))
  fail('--description cannot contain quotes, backslashes or newlines');

const packageName = `${scope}${slug}`;
const targetDir = join(pluginsDir, slug);
if (existsSync(targetDir)) {
  fail(`plugins/${slug} already exists`, 'Pick another slug or delete the directory first.');
}
if (!existsSync(templateDir)) {
  fail('template directory templates/plugin does not exist');
}

let registry;
try {
  registry = readLifecycle();
} catch (cause) {
  fail(`plugin-lifecycle.json: ${cause.message}`);
}
for (const [stage, slugs] of Object.entries(registry)) {
  if (stage !== 'proposal' && slugs.includes(slug)) {
    fail(`"${slug}" is already in "${stage}" in plugin-lifecycle.json`);
  }
}
registry.proposal = registry.proposal.filter((name) => name !== slug);
registry['private-development'].push(slug);
registry['private-development'].sort();
const updatedRegistry = await format(JSON.stringify(registry), {
  ...(await resolveConfig(lifecycleFile)),
  parser: 'json',
});

const replacements = new Map([
  ['PACKAGE_NAME', packageName],
  ['SLUG', slug],
  ['TITLE', title ?? titleFromSlug(slug)],
  ['DESCRIPTION', description ?? 'TODO: one sentence describing what this plugin does and where it appears in the UI.'],
]);

/**
 * Substitute both token forms: `__NAME__` in code, YAML, and JSON, and `{{NAME}}` in
 * Markdown, where Prettier would rewrite `__NAME__` as bold instead of leaving it alone.
 */
function substitute(text) {
  let output = text;
  for (const [token, value] of replacements) {
    output = output.split(`__${token}__`).join(value);
    output = output.split(`{{${token}}}`).join(value);
  }
  return output;
}

/** Build the scaffolded Host and browser halves into the ignored lib/ directory. */
function buildPlugin(dir) {
  try {
    execFileSync(process.execPath, [join(root, 'scripts', 'build-host.mjs')], {
      cwd: dir,
      encoding: 'utf8',
    });
    execFileSync(process.execPath, [join(root, 'scripts', 'build-client.mjs')], {
      cwd: dir,
      encoding: 'utf8',
    });
  } catch (error) {
    const detail = String(error.stderr || error.stdout || error.message).trim();
    fail(`building the scaffolded plugin failed: ${detail}`);
  }
}

for (const rel of listTemplateFiles(templateDir)) {
  const source = readFileSync(join(templateDir, rel), 'utf8');
  const output = substitute(source);
  if (rel.endsWith('.json')) {
    try {
      JSON.parse(output);
    } catch (error) {
      fail(`templates/plugin/${rel} produced invalid JSON: ${error.message}`);
    }
  }
  const file = join(targetDir, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, output);
}

writeFileSync(lifecycleFile, updatedRegistry);
buildPlugin(targetDir);

const created = listTemplateFiles(targetDir);
console.log(`Created plugins/${slug} (${packageName}) and recorded private development in plugin-lifecycle.json\n`);
for (const rel of created) console.log(`  plugins/${slug}/${rel}`);

console.log(`
Next:
  1. Implement src/host/index.ts (Host) and src/client/index.tsx (browser).
     Rebuild both with "pnpm --filter ${packageName} build".
  2. Add the plugin to AGENTS.md and run "pnpm check" from the repo root.
     Follow docs/lifecycle.md when it is ready for public release.
  3. Install it into a profile by absolute path (it becomes a linked checkout):
       ${targetDir}
     Use Plugins > Add plugin, or ask an agent to call plugin_manager
     install_bundle with that path.
  4. Use DSH built-in UI icons where they fit (docs/conventions.md#icons), replace the
     Plugin Manager icon.svg, translate locale/zh.json and customize both
     Overview documents and preview.svg in assets/.`);
