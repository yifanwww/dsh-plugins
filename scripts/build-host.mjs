#!/usr/bin/env node
/**
 * Bundle one plugin's Host entry from src/host/index.ts into lib/host/index.js.
 *
 * Run from a plugin directory, as its package scripts do:
 *
 *   node ../../scripts/build-host.mjs
 *
 * Private workspace helpers are inlined. Dependencies and peer dependencies
 * stay external so they resolve from the installed plugin or the running DSH
 * installation instead of being duplicated in the bundle.
 */
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const outputPath = path.join(root, 'lib', 'host', 'index.js');

let manifest;
try {
  manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
} catch (cause) {
  console.error(`build-host: cannot read package.json in ${root}: ${cause.message}`);
  process.exit(1);
}
if (typeof manifest.name !== 'string' || manifest.name === '') {
  console.error('build-host: package.json has no "name"');
  process.exit(1);
}

const runtimePackages = [...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.peerDependencies ?? {})];
const external = [...new Set(['@deepseek-ai/*', ...runtimePackages.flatMap((name) => [name, `${name}/*`])])];

try {
  const result = await build({
    entryPoints: [path.join(root, 'src', 'host', 'index.ts')],
    outfile: outputPath,
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'es2022',
    tsconfig: path.join(root, 'tsconfig.host.json'),
    external,
    logLevel: 'warning',
    charset: 'utf8',
  });
  const output = result.outputFiles?.[0];
  if (output === undefined) throw new Error('esbuild produced no Host bundle');
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, output.text);
  console.log(`built ${path.relative(root, outputPath)}`);
} catch (error) {
  console.error(
    `build-host: cannot bundle ${manifest.name}: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
