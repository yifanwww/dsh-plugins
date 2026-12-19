#!/usr/bin/env node
/**
 * Build one plugin's browser half from src/client.tsx into lib/client.js.
 *
 * Run from a plugin directory, as its package scripts do:
 *
 *   node ../../scripts/build-client.mjs [--check]
 *
 * The plugin manifest supplies the module id (its package name) and any
 * non-baseline module-table imports (`dsh.client.external`), which stay
 * external so they resolve from the page's shared module table.
 */
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const check = process.argv.includes('--check');

// React and the shared virtualizer come from the page's module table.
const BASELINE_EXTERNAL = ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@tanstack/react-virtual'];

let manifest;
try {
  manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
} catch (cause) {
  console.error(`build-client: cannot read package.json in ${root}: ${cause.message}`);
  process.exit(1);
}
if (typeof manifest.name !== 'string' || manifest.name === '') {
  console.error('build-client: package.json has no "name"');
  process.exit(1);
}
const declared = manifest.dsh?.client?.external;
if (
  declared !== undefined &&
  (!Array.isArray(declared) || declared.some((entry) => typeof entry !== 'string' || entry === ''))
) {
  console.error('build-client: dsh.client.external must be a list of module specifiers');
  process.exit(1);
}
const external = [...new Set([...BASELINE_EXTERNAL, ...(declared ?? [])])];

const options = {
  entryPoints: [path.join(root, 'src', 'client.tsx')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external,
  logLevel: 'warning',
  charset: 'utf8',
};

function wrap(code) {
  const body = code
    .trimEnd()
    .split('\n')
    .map((line) => (line === '' ? '' : `    ${line}`))
    .join('\n');
  return `window.__ModuleLoader__.load({
  id: ${JSON.stringify(manifest.name)},
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
${body}
    return module.exports;
  },
});
`;
}

async function emitOutput(result) {
  const file = result.outputFiles?.[0];
  if (file === undefined) throw new Error('esbuild produced no client bundle');
  const outputPath = path.join(root, 'lib', 'client.js');
  const output = wrap(file.text);
  if (check) {
    let current;
    try {
      current = await readFile(outputPath, 'utf8');
    } catch {
      current = undefined;
    }
    if (current !== output) {
      console.error(
        `${path.relative(root, outputPath)} is out of date; run "pnpm --filter ${manifest.name} build" to refresh it`,
      );
      process.exitCode = 1;
    } else {
      console.log(`${path.relative(root, outputPath)} is up to date`);
    }
    return;
  }
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, output);
  console.log(`built ${path.relative(root, outputPath)}`);
}

await emitOutput(await build(options));
