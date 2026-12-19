#!/usr/bin/env node
/**
 * Scaffold one plugin package from `templates/plugin` or, with `--tsx`,
 * `templates/plugin-tsx`.
 *
 *   pnpm new <slug> [--tsx] [--title <title>] [--description <text>]
 *
 * The slug names both the directory and the package: `plugins/<slug>` becomes
 * `<prefix><slug>` (prefix from `dsh-plugins.config.json`). The patch row id,
 * the browser module id, the locale stubs, and the README are derived from it,
 * so a generated plugin already satisfies `pnpm check`.
 *
 * The TSX template's browser half is built once during scaffolding, and its
 * generated client is added to `.prettierignore`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pluginsDir = join(root, 'plugins');
const SLUG_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const TEMPLATES = {
  js: { directory: 'plugin', buildsClient: false },
  tsx: { directory: 'plugin-tsx', buildsClient: true },
};

const config = JSON.parse(readFileSync(join(root, 'dsh-plugins.config.json'), 'utf8'));
const prefix = config.packagePrefix;

function fail(message, hint) {
  console.error(`new-plugin: ${message}`);
  if (hint) console.error(`\n${hint}`);
  process.exit(1);
}

function parseArgs(argv) {
  const options = {};
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--tsx') options.tsx = true;
    else if (arg === '--title') options.title = argv[++i];
    else if (arg === '--description') options.description = argv[++i];
    else if (arg.startsWith('-')) fail(`unknown option ${arg}`);
    else positional.push(arg);
  }
  if (!options.help && positional.length !== 1) fail('expected exactly one <slug>', usage());
  return { slug: positional[0], ...options };
}

function usage() {
  return [
    'Usage: pnpm new <slug> [--tsx] [--title <title>] [--description <text>]',
    '',
    'Options:',
    '  --tsx   author the browser half in src/client.tsx and build it into lib/client.js',
    '          (the default starter has a hand-written lib/client.js)',
    '',
    'Examples:',
    '  pnpm new composer-badge --title "Composer badge"',
    '  pnpm new github-panel --tsx --title "GitHub panel"',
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

const { slug, title, description, tsx, help } = parseArgs(process.argv.slice(2));
if (help) {
  console.log(usage());
  process.exit(0);
}

const template = tsx ? TEMPLATES.tsx : TEMPLATES.js;
const templateDir = join(root, 'templates', template.directory);

if (!SLUG_PATTERN.test(slug)) {
  fail(
    `"${slug}" is not a slug`,
    'Use lower-case words joined by single hyphens, starting with a letter: composer-badge.',
  );
}
if (title !== undefined && /["'\\\r\n]/.test(title)) fail('--title cannot contain quotes, backslashes or newlines');
if (description !== undefined && /["\\\r\n]/.test(description))
  fail('--description cannot contain quotes, backslashes or newlines');

const packageName = `${prefix}${slug}`;
const targetDir = join(pluginsDir, slug);
if (existsSync(targetDir)) {
  fail(`plugins/${slug} already exists`, 'Pick another slug or delete the directory first.');
}
if (!existsSync(templateDir)) {
  fail(`template directory templates/${template.directory} does not exist`);
}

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

/** Add a generated file to `.prettierignore` unless it is already listed. */
function addPrettierIgnore(entry) {
  const ignorePath = join(root, '.prettierignore');
  const current = existsSync(ignorePath) ? readFileSync(ignorePath, 'utf8') : '';
  if (current.split(/\r?\n/).includes(entry)) return;
  const separator = current === '' || current.endsWith('\n') ? '' : '\n';
  writeFileSync(ignorePath, `${current}${separator}${entry}\n`);
}

/** Build the scaffolded TSX browser half into lib/client.js. */
function buildClient(dir) {
  try {
    execFileSync(process.execPath, [join(root, 'scripts', 'build-client.mjs')], {
      cwd: dir,
      encoding: 'utf8',
    });
  } catch (error) {
    const detail = String(error.stderr || error.message).trim();
    fail(`building the scaffolded browser half failed: ${detail}`);
  }
}

for (const rel of listTemplateFiles(templateDir)) {
  const source = readFileSync(join(templateDir, rel), 'utf8');
  const output = substitute(source);
  if (rel.endsWith('.json')) {
    try {
      JSON.parse(output);
    } catch (error) {
      fail(`templates/${template.directory}/${rel} produced invalid JSON: ${error.message}`);
    }
  }
  const file = join(targetDir, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, output);
}

const generatedClient = `/plugins/${slug}/lib/client.js`;
if (template.buildsClient) {
  buildClient(targetDir);
  addPrettierIgnore(generatedClient);
}

const created = listTemplateFiles(targetDir);
console.log(`Created plugins/${slug} (${packageName})\n`);
for (const rel of created) console.log(`  plugins/${slug}/${rel}`);
if (template.buildsClient) {
  console.log(`\nAdded ${generatedClient} to .prettierignore, because the client is generated.`);
}

const browserSource = template.buildsClient ? 'src/client.tsx' : 'lib/client.js';
const rebuildHint = template.buildsClient
  ? `\n     Rebuild after browser edits with "pnpm --filter ${packageName} build".`
  : '';

console.log(`
Next:
  1. Implement lib/index.js (Host) and ${browserSource} (browser).${rebuildHint}
  2. Run "pnpm check" from the repo root.
  3. Install it into a profile by absolute path (it becomes a linked checkout):
       ${targetDir}
     Use Plugins > Add plugin, or ask an agent to call plugin_manager
     install_bundle with that path.
  4. Replace the placeholder icon, and translate locale/zh.json.`);
