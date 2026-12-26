#!/usr/bin/env node
/**
 * Copy Mermaid's standalone browser build to lib/mermaid-runtime.js.
 *
 * DSH serves a browser plugin's client.js through its module loader; the Host
 * half serves this separate file from its own same-origin route. Run from the
 * plugin directory, as its package scripts do.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = process.cwd();
const require = createRequire(import.meta.url);

let dist;
try {
  dist = path.join(path.dirname(require.resolve('mermaid/package.json')), 'dist', 'mermaid.min.js');
} catch (cause) {
  console.error(`build-runtime: cannot resolve mermaid: ${cause.message}`);
  process.exit(1);
}

try {
  const source = await readFile(dist, 'utf8');
  if (!source.includes('globalThis.mermaid')) {
    throw new Error('the browser build no longer registers globalThis.mermaid');
  }
  const output = path.join(root, 'lib', 'mermaid-runtime.js');
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, source);
  console.log(`built ${path.relative(root, output)} (${Math.round(Buffer.byteLength(source) / 1024)} KiB)`);
} catch (error) {
  console.error(`build-runtime: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
