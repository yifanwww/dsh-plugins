/**
 * First-render tests for the Git History panel's in-memory welcome and history,
 * and for the welcome page's loading and error states.
 *
 * The browser half is TSX, so this bundles the panel with esbuild and paints
 * it with React's server renderer: effects never run, which proves the
 * remembered workspace list and history are part of the initial render
 * itself rather than something that appears after a fetch.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, type Plugin } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { en } from '../locales.js';
import type { Commit } from '../types.js';
import type { GitHistoryWelcomeState } from '../welcome.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, '..', '..', '..');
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
        "export { GitHistoryPanel } from './src/client/git-history-panel.js';",
        "export * from './src/client/view-memory.js';",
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
  expectTruthy(output, 'esbuild produced the panel test bundle');
  const modulePath = path.join(dir, 'panel.mjs');
  await writeFile(modulePath, output.text);
  const memory = await import(pathToFileURL(modulePath).href);

  const render = () =>
    renderToStaticMarkup(createElement(memory.GitHistoryPanel, { t: (key: string) => en[key] ?? key }));

  memory.rememberWelcomePage();
  const cold = render();
  expect(cold, 'a cold start shows the welcome icon').toMatch(/class="dsh-plugin-git-history-home-mark"/);
  expect(cold, 'the welcome icon uses its 48px size').toMatch(/width="48"/);
  expect(cold, 'a cold start shows the welcome title').toMatch(/Welcome to Git History/);
  expect(cold, 'a cold start shows the welcome intro').toMatch(
    /Choose a Git workspace to browse its branches, tags, and commits\./,
  );
  expect(cold, 'only the workspace list shows the loading status').toMatch(/role="status">Loading workspaces…/);
  expect(cold, 'the whole welcome page no longer waits behind a loading page').not.toMatch(/Loading Git History…/);
  expect(cold).not.toMatch(/Cached commit subject/);

  memory.rememberPluginState(state);
  const cachedWelcome = render();
  expect(cachedWelcome, 'the first render includes the remembered welcome page').toMatch(/Welcome to Git History/);
  expect(cachedWelcome, 'the remembered workspace list is painted without a request').toMatch(/Cached Repository/);
  expect(cachedWelcome, 'workspace rows use the shared DSH folder icon').toMatch(
    /data-icon="dsw-icon-folder-close-regular"/,
  );
  expect(cachedWelcome, 'workspace rows use the Lucide arrow icon').toMatch(/class="lucide lucide-arrow-right"/);
  expect(cachedWelcome, 'the workspace hint no longer uses a text arrow').not.toMatch(/→/);
  expect(cachedWelcome, 'the loading page is skipped when welcome data is remembered').not.toMatch(
    /Loading workspaces…/,
  );
  expect(cachedWelcome).not.toMatch(/Loading commits…/);

  memory.rememberWorkspace('workspace-1');
  expect(render(), 'a selected workspace without history waits for its first request').toMatch(/Loading commits…/);

  memory.rememberHistory(loadedHistory);
  const cached = render();
  expect(cached, 'the first render includes the remembered workspace header').toMatch(/Cached Repository/);
  expect(cached, 'the first render includes the remembered commits').toMatch(/Cached commit subject/);
  expect(cached, 'the first render includes every remembered commit').toMatch(/Second loaded commit subject/);
  expect(cached, 'the first render includes the remembered loaded and total counts').toMatch(/2 \/ 2/);
  expect(cached, 'the loading page is skipped when history is remembered').not.toMatch(/Loading Git History…/);
  expect(cached, 'the commits loading state is skipped when history is remembered').not.toMatch(/Loading commits…/);

  memory.rememberWelcomePage();
  const welcome = render();
  expect(welcome, 'returning to the welcome page keeps the remembered welcome page').toMatch(/Welcome to Git History/);
  expect(welcome, 'returning to the welcome page keeps the remembered workspaces').toMatch(/Cached Repository/);
  expect(welcome, 'the welcome page does not fall back to loading').not.toMatch(/Loading Git History…/);
  expect(welcome).not.toMatch(/Cached commit subject/);
  expect(memory.viewMemory.state).toBe(state);
  expect(memory.viewMemory.history, 'returning to the welcome page clears the history data').toBe(null);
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
      contents: "export { GitHistoryWelcome } from './src/client/welcome.js';",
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
  expectTruthy(output, 'esbuild produced the welcome test bundle');
  const modulePath = path.join(dir, 'welcome.mjs');
  await writeFile(modulePath, output.text);
  const { GitHistoryWelcome } = await import(pathToFileURL(modulePath).href);

  const translate = (key: string) => en[key] ?? key;
  const render = (state: GitHistoryWelcomeState) =>
    renderToStaticMarkup(createElement(GitHistoryWelcome, { t: translate, state, onOpen: () => {} }));
  const hero = (markup: string): void => {
    expect(markup, 'the welcome icon is visible').toMatch(/class="dsh-plugin-git-history-home-mark"/);
    expect(markup, 'the welcome icon uses its 48px size').toMatch(/width="48"/);
    expect(markup, 'the welcome title is visible').toMatch(/Welcome to Git History/);
    expect(markup, 'the welcome intro is visible').toMatch(
      /Choose a Git workspace to browse its branches, tags, and commits\./,
    );
    expect(markup, 'the workspace section heading is visible').toMatch(/Git workspaces/);
  };

  const loading = render({ phase: 'loading' });
  hero(loading);
  expect(loading, 'loading is announced in the workspace section').toMatch(/role="status">Loading workspaces…/);
  expect(loading, 'the loading status has its own area').toMatch(/class="dsh-plugin-git-history-home-loading"/);
  expect(loading, 'the loading area does not use the bordered state card').not.toMatch(
    /dsh-plugin-git-history-home-state/,
  );

  const failed = render({ phase: 'error', error: new Error('State unavailable'), onRetry: () => {} });
  hero(failed);
  expect(failed, 'the error keeps the bordered state card').toMatch(/class="dsh-plugin-git-history-home-state"/);
  expect(failed, 'the error replaces the loading status in the section').toMatch(/role="alert">State unavailable/);
  expect(failed, 'a failed load offers Retry').toMatch(/<button[^>]*>Retry<\/button>/);
  expect(failed).not.toMatch(/Loading workspaces…/);

  const empty = render({ phase: 'ready', workspaces: [] });
  hero(empty);
  expect(empty, 'the empty workspace help is shown once the list is ready').toMatch(/No workspaces yet/);
  expect(empty, 'the empty state uses the shared DSH folder icon').toMatch(/data-icon="dsw-icon-folder-close-regular"/);
  expect(empty).toMatch(/Create a workspace in DSH, then come back to read its Git history\./);
  expect(empty).not.toMatch(/Loading workspaces…|role="alert"/);
});
