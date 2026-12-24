#!/usr/bin/env node
/**
 * Build one plugin's browser half from src/client/index.tsx into lib/client.js and
 * its linked lib/client.js.map. The wrapper is part of the esbuild build so the
 * source map includes its line and column offsets.
 *
 * Run from a plugin directory, as its package scripts do:
 *
 *   node ../../scripts/build-client.mjs
 *
 * The plugin manifest supplies the module id (its package name) and any
 * non-baseline module-table imports (`dsh.client.external`), which stay
 * external so they resolve from the page's shared module table.
 *
 * CSS imported from the browser sources is bundled into the same client.js:
 * `import './styles.css'` for global styles and `.module.css` imports for a
 * class map. The wrapper registers the compiled stylesheet through the
 * module's `meta()` stylesheets, so dsh installs it when the module
 * materializes and removes it with the plugin. Images and fonts referenced
 * from CSS or TSX become data URLs: the module loader serves only client.js.
 */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'lib');

// React and the shared virtualizer come from the page's module table.
const BASELINE_EXTERNAL = ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@tanstack/react-virtual'];

// dsh serves only lib/client.js for a browser half, so assets referenced from
// CSS or TSX are inlined instead of emitted as separate files.
const INLINE_ASSET_LOADERS = {
  '.avif': 'dataurl',
  '.eot': 'dataurl',
  '.gif': 'dataurl',
  '.ico': 'dataurl',
  '.jpeg': 'dataurl',
  '.jpg': 'dataurl',
  '.otf': 'dataurl',
  '.png': 'dataurl',
  '.svg': 'dataurl',
  '.ttf': 'dataurl',
  '.webp': 'dataurl',
  '.woff': 'dataurl',
  '.woff2': 'dataurl',
};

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

// esbuild discovers tsconfig.json by default. Dual-face plugins use that name
// for an editor solution config, so their browser build options live beside it.
// That build config excludes tests, which have their own typecheck config.
const clientTsConfig = ['tsconfig.client.build.json', 'tsconfig.client.json', 'tsconfig.json']
  .map((name) => path.join(root, name))
  .find(existsSync);

// esbuild names CSS-module classes `[file]_[local]`, which collides across
// plugins and with dsh's own styles. Loading each module under a virtual file
// name with a per-package, per-file prefix gives every class a unique prefix.
const cssModuleSources = new Map();

function scopeCssModules(builder) {
  builder.onResolve({ filter: /\.module\.css$/ }, async (args) => {
    if (args.pluginData?.dshScopedCssModule === true) return null;
    const resolved = await builder.resolve(args.path, {
      kind: args.kind,
      resolveDir: args.resolveDir,
      pluginData: { dshScopedCssModule: true },
    });
    if (resolved.errors.length > 0) return { errors: resolved.errors };
    if (resolved.namespace !== 'file' || resolved.path === undefined) return null;
    const source = resolved.path;
    const relativeSource = path.relative(root, source).split(path.sep).join('/');
    const scope = createHash('sha256').update(`${manifest.name}:${relativeSource}`).digest('hex').slice(0, 8);
    const directory = path.posix.dirname(relativeSource);
    const scopedPath = path.posix.join(
      directory === '.' ? '' : directory,
      `dsh_${scope}_${path.posix.basename(relativeSource)}`,
    );
    // Relative to the plugin root, so the emitted CSS never carries the
    // absolute checkout path of the machine that built it.
    cssModuleSources.set(scopedPath, source);
    return { path: scopedPath, namespace: 'dsh-scoped-css-module' };
  });
  builder.onLoad({ filter: /.*/, namespace: 'dsh-scoped-css-module' }, async (args) => {
    const source = cssModuleSources.get(args.path);
    if (source === undefined) throw new Error(`build-client: lost the source of CSS module ${args.path}`);
    return {
      contents: await readFile(source),
      loader: 'local-css',
      resolveDir: path.dirname(source),
    };
  });
}

const options = {
  entryPoints: [path.join(root, 'src', 'client', 'index.tsx')],
  entryNames: 'client',
  bundle: true,
  write: false,
  outdir: outDir,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external,
  logLevel: 'warning',
  charset: 'utf8',
  loader: INLINE_ASSET_LOADERS,
  tsconfig: clientTsConfig,
  plugins: [{ name: 'dsh-scope-css-modules', setup: scopeCssModules }],
};

/** The module-loader wrapper emitted around the bundled source by esbuild. */
function wrapperSource(css) {
  const meta =
    css === undefined
      ? ''
      : `
  meta: () => ({
    stylesheets: {
      "client.css": {
        text: () => ${JSON.stringify(css)},
      },
    },
  }),`;
  return {
    banner: `window.__ModuleLoader__.load({
  id: ${JSON.stringify(manifest.name)},
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
`,
    footer: `
    return module.exports;
  },${meta}
});
`,
  };
}

function outputFiles(result) {
  return new Map(
    (result.outputFiles ?? []).map((file) => [path.relative(outDir, file.path).split(path.sep).join('/'), file]),
  );
}

async function emitOutput(result) {
  const outputs = outputFiles(result);
  const bundle = outputs.get('client.js');
  if (bundle === undefined) throw new Error('esbuild produced no client bundle');
  const sourceMap = outputs.get('client.js.map');
  if (sourceMap === undefined) throw new Error('esbuild produced no client source map');
  if (!bundle.text.endsWith('//# sourceMappingURL=client.js.map\n')) {
    throw new Error('esbuild produced no linked sourceMappingURL trailer');
  }
  const allowed = new Set(['client.js', 'client.js.map', 'client.css', 'client.css.map']);
  for (const name of outputs.keys()) {
    if (!allowed.has(name)) {
      throw new Error(`build-client: esbuild produced an unsupported output ${name}`);
    }
  }
  const outputPath = path.join(outDir, 'client.js');
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, bundle.text);
  await writeFile(`${outputPath}.map`, sourceMap.text);
  console.log(`built ${path.relative(root, outputPath)}`);
}

// CSS is extracted as a separate esbuild output before it is embedded in the
// wrapper. Discover it first, then give esbuild the final wrapper as its
// banner/footer so the linked map accounts for those generated lines.
const discovery = await build(options);
const discoveryOutputs = outputFiles(discovery);
for (const name of discoveryOutputs.keys()) {
  if (name !== 'client.js' && name !== 'client.css') {
    throw new Error(`build-client: esbuild produced an unsupported discovery output ${name}`);
  }
}
const { banner, footer } = wrapperSource(discoveryOutputs.get('client.css')?.text);
await emitOutput(
  await build({
    ...options,
    banner: { js: banner },
    footer: { js: footer },
    sourcemap: 'linked',
    sourcesContent: true,
  }),
);
