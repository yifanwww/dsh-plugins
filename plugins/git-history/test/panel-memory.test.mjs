/**
 * First-render test for the Git History panel's in-memory welcome and history.
 *
 * The browser half is TSX, so this bundles the panel with esbuild and paints
 * it with React's server renderer: effects never run, which proves the
 * remembered workspace list and history are part of the initial render
 * itself rather than something that appears after a fetch.
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { en } from '../src/locales.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, '..');
const repoRoot = path.resolve(pluginRoot, '..', '..');

const commit = (hash, subject) => ({
  hash: hash.repeat(40),
  parents: [],
  authorName: 'Ada',
  authorEmail: 'ada@example.com',
  authorDate: 1,
  committerName: 'Ada',
  committerEmail: 'ada@example.com',
  commitDate: 1,
  subject,
  body: '',
  refs: [],
});

const state = {
  settings: { initialLoadSize: 300, loadMoreSize: 300 },
  workspaces: [{ id: 'workspace-1', title: 'Cached Repository', path: 'C:\\repo', isGitRepo: true }],
};

const loadedHistory = {
  workspaceId: 'workspace-1',
  commits: [commit('a', 'Cached commit subject'), commit('b', 'Second loaded commit subject')],
  hasMore: false,
  total: 2,
  nextOffset: 2,
};

test('the panel paints remembered welcome data and history on its first render', async (t) => {
  const tempRoot = path.join(repoRoot, '.tmp');
  await mkdir(tempRoot, { recursive: true });
  const dir = await mkdtemp(path.join(tempRoot, 'git-history-memory-'));
  t.after(async () => {
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const result = await build({
    stdin: {
      contents: [
        "export { GitHistoryPanel } from './src/git-history-panel.tsx';",
        "export * from './src/view-memory.ts';",
      ].join('\n'),
      resolveDir: pluginRoot,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/server'],
    logLevel: 'silent',
  });
  const output = result.outputFiles?.[0];
  assert.ok(output, 'esbuild produced the panel test bundle');
  const modulePath = path.join(dir, 'panel.mjs');
  await writeFile(modulePath, output.text);
  const memory = await import(pathToFileURL(modulePath).href);

  const render = () => renderToStaticMarkup(createElement(memory.GitHistoryPanel, { t: (key) => en[key] ?? key }));

  memory.rememberWelcomePage();
  const cold = render();
  assert.match(cold, /Loading Git History…/, 'a cold start still shows the loading page');
  assert.doesNotMatch(cold, /Cached commit subject/);

  memory.rememberPluginState(state);
  const cachedWelcome = render();
  assert.match(cachedWelcome, /Welcome to Git History/, 'the first render includes the remembered welcome page');
  assert.match(cachedWelcome, /Cached Repository/, 'the remembered workspace list is painted without a request');
  assert.doesNotMatch(
    cachedWelcome,
    /Loading Git History…/,
    'the loading page is skipped when welcome data is remembered',
  );
  assert.doesNotMatch(cachedWelcome, /Loading commits…/);

  memory.rememberWorkspace('workspace-1');
  assert.match(render(), /Loading commits…/, 'a selected workspace without history waits for its first request');

  memory.rememberHistory(loadedHistory);
  const cached = render();
  assert.match(cached, /Cached Repository/, 'the first render includes the remembered workspace header');
  assert.match(cached, /Cached commit subject/, 'the first render includes the remembered commits');
  assert.match(cached, /Second loaded commit subject/, 'the first render includes every remembered commit');
  assert.match(cached, /2 \/ 2/, 'the first render includes the remembered loaded and total counts');
  assert.doesNotMatch(cached, /Loading Git History…/, 'the loading page is skipped when history is remembered');
  assert.doesNotMatch(cached, /Loading commits…/, 'the commits loading state is skipped when history is remembered');

  memory.rememberWelcomePage();
  const welcome = render();
  assert.match(welcome, /Welcome to Git History/, 'returning to the welcome page keeps the remembered welcome page');
  assert.match(welcome, /Cached Repository/, 'returning to the welcome page keeps the remembered workspaces');
  assert.doesNotMatch(welcome, /Loading Git History…/, 'the welcome page does not fall back to loading');
  assert.doesNotMatch(welcome, /Cached commit subject/);
  assert.equal(memory.viewMemory.state, state);
  assert.equal(memory.viewMemory.history, null, 'returning to the welcome page clears the history data');
});
