/**
 * First-render tests for the Git History panel's in-memory welcome and history,
 * and for the welcome page's loading and error states.
 *
 * The browser half is TSX, so this bundles the panel with esbuild and paints
 * it with React's server renderer: effects never run, which proves the
 * remembered workspace list and history are part of the initial render
 * itself rather than something that appears after a fetch.
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'vitest';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, type Plugin } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { en } from '../src/locales.ts';
import type { Commit } from '../src/types.ts';
import type { GitHistoryWelcomeState } from '../src/welcome.tsx';

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, '..');
const repoRoot = path.resolve(pluginRoot, '..', '..');

/** Stand in for the DSH icon sprite module when rendering the browser components under Node. */
const primitivesStub: Plugin = {
  name: 'dsh-ui-primitives-stub',
  setup(build) {
    build.onResolve({ filter: /^@deepseek-ai\/dsh-client-ui-primitives$/ }, () => ({
      path: 'dsh-ui-primitives',
      namespace: 'dsh-ui-primitives-stub',
    }));
    build.onLoad({ filter: /.*/, namespace: 'dsh-ui-primitives-stub' }, () => ({
      contents: [
        'export function IconFolderCloseRegular({ size = 16 }) {',
        '  return <svg width={size} height={size} data-icon="dsw-icon-folder-close-regular" aria-hidden="true">',
        '    <use href="#dsw-icon-folder-close-regular" />',
        '  </svg>;',
        '}',
      ].join('\n'),
      loader: 'jsx',
    }));
  },
};

const commit = (hash: string, subject: string): Commit => ({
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
  t.onTestFinished(async () => {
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
    plugins: [primitivesStub],
    logLevel: 'silent',
  });
  const output = result.outputFiles?.[0];
  assert.ok(output, 'esbuild produced the panel test bundle');
  const modulePath = path.join(dir, 'panel.mjs');
  await writeFile(modulePath, output.text);
  const memory = await import(pathToFileURL(modulePath).href);

  const render = () =>
    renderToStaticMarkup(createElement(memory.GitHistoryPanel, { t: (key: string) => en[key] ?? key }));

  memory.rememberWelcomePage();
  const cold = render();
  assert.match(cold, /class="dsh-plugin-git-history-home-mark"/, 'a cold start shows the welcome icon');
  assert.match(cold, /width="48"/, 'the welcome icon uses its 48px size');
  assert.match(cold, /Welcome to Git History/, 'a cold start shows the welcome title');
  assert.match(
    cold,
    /Choose a Git workspace to browse its branches, tags, and commits\./,
    'a cold start shows the welcome intro',
  );
  assert.match(cold, /role="status">Loading workspaces…/, 'only the workspace list shows the loading status');
  assert.doesNotMatch(cold, /Loading Git History…/, 'the whole welcome page no longer waits behind a loading page');
  assert.doesNotMatch(cold, /Cached commit subject/);

  memory.rememberPluginState(state);
  const cachedWelcome = render();
  assert.match(cachedWelcome, /Welcome to Git History/, 'the first render includes the remembered welcome page');
  assert.match(cachedWelcome, /Cached Repository/, 'the remembered workspace list is painted without a request');
  assert.match(
    cachedWelcome,
    /data-icon="dsw-icon-folder-close-regular"/,
    'workspace rows use the shared DSH folder icon',
  );
  assert.match(cachedWelcome, /class="lucide lucide-arrow-right"/, 'workspace rows use the Lucide arrow icon');
  assert.doesNotMatch(cachedWelcome, /→/, 'the workspace hint no longer uses a text arrow');
  assert.doesNotMatch(
    cachedWelcome,
    /Loading workspaces…/,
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

test('the welcome page keeps its icon, title, and help text while the workspace list loads or fails', async (t) => {
  const tempRoot = path.join(repoRoot, '.tmp');
  await mkdir(tempRoot, { recursive: true });
  const dir = await mkdtemp(path.join(tempRoot, 'git-history-welcome-'));
  t.onTestFinished(async () => {
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const result = await build({
    stdin: {
      contents: "export { GitHistoryWelcome } from './src/welcome.tsx';",
      resolveDir: pluginRoot,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/server'],
    plugins: [primitivesStub],
    logLevel: 'silent',
  });
  const output = result.outputFiles?.[0];
  assert.ok(output, 'esbuild produced the welcome test bundle');
  const modulePath = path.join(dir, 'welcome.mjs');
  await writeFile(modulePath, output.text);
  const { GitHistoryWelcome } = await import(pathToFileURL(modulePath).href);

  const translate = (key: string) => en[key] ?? key;
  const render = (state: GitHistoryWelcomeState) =>
    renderToStaticMarkup(createElement(GitHistoryWelcome, { t: translate, state, onOpen: () => {} }));
  const hero = (markup: string): void => {
    assert.match(markup, /class="dsh-plugin-git-history-home-mark"/, 'the welcome icon is visible');
    assert.match(markup, /width="48"/, 'the welcome icon uses its 48px size');
    assert.match(markup, /Welcome to Git History/, 'the welcome title is visible');
    assert.match(
      markup,
      /Choose a Git workspace to browse its branches, tags, and commits\./,
      'the welcome intro is visible',
    );
    assert.match(markup, /Git workspaces/, 'the workspace section heading is visible');
  };

  const loading = render({ phase: 'loading' });
  hero(loading);
  assert.match(loading, /role="status">Loading workspaces…/, 'loading is announced in the workspace section');
  assert.match(loading, /class="dsh-plugin-git-history-home-loading"/, 'the loading status has its own area');
  assert.doesNotMatch(
    loading,
    /dsh-plugin-git-history-home-state/,
    'the loading area does not use the bordered state card',
  );

  const failed = render({ phase: 'error', error: new Error('State unavailable'), onRetry: () => {} });
  hero(failed);
  assert.match(failed, /class="dsh-plugin-git-history-home-state"/, 'the error keeps the bordered state card');
  assert.match(failed, /role="alert">State unavailable/, 'the error replaces the loading status in the section');
  assert.match(failed, /<button[^>]*>Retry<\/button>/, 'a failed load offers Retry');
  assert.doesNotMatch(failed, /Loading workspaces…/);

  const empty = render({ phase: 'ready', workspaces: [] });
  hero(empty);
  assert.match(empty, /No workspaces yet/, 'the empty workspace help is shown once the list is ready');
  assert.match(empty, /data-icon="dsw-icon-folder-close-regular"/, 'the empty state uses the shared DSH folder icon');
  assert.match(empty, /Create a workspace in DSH, then come back to read its Git history\./);
  assert.doesNotMatch(empty, /Loading workspaces…|role="alert"/);
});
