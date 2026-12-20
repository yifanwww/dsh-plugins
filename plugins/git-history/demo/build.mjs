#!/usr/bin/env node
/**
 * Build the browser bundle the demo page loads.
 *
 * It runs the fixture generator first (deterministic and cheap), then bundles
 * entry.tsx with the plugin's real browser sources and styles. Fixture data
 * goes to data/, the compiled bundle and stylesheet go to dist/; both folders
 * are generated and ignored by git.
 */
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, 'dist');

const fixtures = spawnSync(process.execPath, [path.join(here, 'make-fixture.mjs')], { stdio: 'inherit' });
if (fixtures.error !== undefined) throw fixtures.error;
if (fixtures.status !== 0) process.exit(fixtures.status ?? 1);

await build({
  entryPoints: [path.join(here, 'entry.tsx')],
  outdir: dist,
  entryNames: 'bundle',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  loader: { '.json': 'json' },
  logLevel: 'info',
});
