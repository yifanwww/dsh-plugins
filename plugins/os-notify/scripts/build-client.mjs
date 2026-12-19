import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import manifest from '../package.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

const options = {
  entryPoints: [path.join(root, 'src', 'client.tsx')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: [
    'react',
    'react/jsx-runtime',
    'react-dom',
    'react-dom/client',
    '@tanstack/react-virtual',
    '@deepseek-ai/dsh-client-ui-primitives',
  ],
  logLevel: 'warning',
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
