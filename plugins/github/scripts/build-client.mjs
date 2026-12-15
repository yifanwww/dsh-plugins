import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import manifest from '../package.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const options = {
  entryPoints: [path.join(root, 'src', 'client.tsx')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@tanstack/react-virtual'],
  logLevel: 'warning',
};

function wrap(code) {
  const body = code
    .trimEnd()
    .split('\n')
    .map((line) => (line === '' ? '' : `    ${line}`))
    .join('\n');
  return `// @generated from src/client.tsx by scripts/build-client.mjs — do not edit by hand.
window.__ModuleLoader__.load({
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

async function writeOutput(result) {
  const file = result.outputFiles?.[0];
  if (file === undefined) throw new Error('esbuild produced no client bundle');
  const output = path.join(root, 'lib', 'client.js');
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, wrap(file.text));
  console.log(`built ${path.relative(root, output)}`);
}

await writeOutput(await build(options));
