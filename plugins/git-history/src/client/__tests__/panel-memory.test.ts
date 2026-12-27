/**
 * First-render tests for the Git History panel's in-memory welcome and history,
 * and for the welcome page's loading and error states.
 *
 * Renders the real components under Node with React's server renderer: effects
 * never run, which proves the remembered workspace list and history are part
 * of the initial render itself rather than something that appears after a
 * fetch.
 */
import { beforeEach, expect, test } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GitHistoryPanel } from '../git-history-panel.js';
import { en } from '../locales.js';
import type { Commit } from '../types.js';
import welcomeStyles from '../welcome.module.css';
import {
  rememberHistory,
  rememberPluginState,
  rememberWelcomePage,
  rememberWorkspace,
  viewMemory,
} from '../view-memory.js';
import { GitHistoryWelcome, type GitHistoryWelcomeState } from '../welcome.js';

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

beforeEach(() => {
  viewMemory.workspaceId = null;
  viewMemory.state = null;
  viewMemory.history = null;
  viewMemory.scrollTop = 0;
});

test('the panel paints remembered welcome data and history on its first render', () => {
  const render = () => renderToStaticMarkup(createElement(GitHistoryPanel, { t: (key: string) => en[key] ?? key }));

  rememberWelcomePage();
  const cold = render();
  expect(cold, 'a cold start shows the welcome icon').toContain(`class="${welcomeStyles.homeMark}"`);
  expect(cold, 'the welcome icon uses its 48px size').toMatch(/width="48"/);
  expect(cold, 'a cold start shows the welcome title').toMatch(/Welcome to Git History/);
  expect(cold, 'a cold start shows the welcome intro').toMatch(
    /Choose a Git workspace to browse its branches, tags, and commits\./,
  );
  expect(cold, 'only the workspace list shows the loading status').toMatch(/role="status">Loading workspaces…/);
  expect(cold, 'the whole welcome page no longer waits behind a loading page').not.toMatch(/Loading Git History…/);
  expect(cold).not.toMatch(/Cached commit subject/);

  rememberPluginState(state);
  const cachedWelcome = render();
  expect(cachedWelcome, 'the first render includes the remembered welcome page').toMatch(/Welcome to Git History/);
  expect(cachedWelcome, 'the remembered workspace list is painted without a request').toMatch(/Cached Repository/);
  expect(cachedWelcome, 'workspace rows use the shared DSH folder icon').toMatch(/data-icon="folder-close"/);
  expect(cachedWelcome, 'workspace rows use the Lucide arrow icon').toMatch(/class="lucide lucide-arrow-right"/);
  expect(cachedWelcome, 'the workspace hint no longer uses a text arrow').not.toMatch(/→/);
  expect(cachedWelcome, 'the loading page is skipped when welcome data is remembered').not.toMatch(
    /Loading workspaces…/,
  );
  expect(cachedWelcome).not.toMatch(/Loading commits…/);

  rememberWorkspace('workspace-1');
  expect(render(), 'a selected workspace without history waits for its first request').toMatch(/Loading commits…/);

  rememberHistory(loadedHistory);
  const cached = render();
  expect(cached, 'the first render includes the remembered workspace header').toMatch(/Cached Repository/);
  expect(cached, 'the first render includes the remembered commits').toMatch(/Cached commit subject/);
  expect(cached, 'the first render includes every remembered commit').toMatch(/Second loaded commit subject/);
  expect(cached, 'the first render includes the remembered loaded and total counts').toMatch(/2 \/ 2/);
  expect(cached, 'the loading page is skipped when history is remembered').not.toMatch(/Loading Git History…/);
  expect(cached, 'the commits loading state is skipped when history is remembered').not.toMatch(/Loading commits…/);

  rememberWelcomePage();
  const welcome = render();
  expect(welcome, 'returning to the welcome page keeps the remembered welcome page').toMatch(/Welcome to Git History/);
  expect(welcome, 'returning to the welcome page keeps the remembered workspaces').toMatch(/Cached Repository/);
  expect(welcome, 'the welcome page does not fall back to loading').not.toMatch(/Loading Git History…/);
  expect(welcome).not.toMatch(/Cached commit subject/);
  expect(viewMemory.state).toBe(state);
  expect(viewMemory.history, 'returning to the welcome page clears the history data').toBe(null);
});

test('the welcome page keeps its icon, title, and help text while the workspace list loads or fails', () => {
  const translate = (key: string) => en[key] ?? key;
  const render = (state: GitHistoryWelcomeState) =>
    renderToStaticMarkup(createElement(GitHistoryWelcome, { t: translate, state, onOpen: () => {} }));
  const hero = (markup: string): void => {
    expect(markup, 'the welcome icon is visible').toContain(`class="${welcomeStyles.homeMark}"`);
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
  expect(loading, 'the loading status has its own area').toContain(`class="${welcomeStyles.homeLoading}"`);
  expect(loading, 'the loading area does not use the bordered state card').not.toContain(welcomeStyles.homeState);

  const failed = render({ phase: 'error', error: new Error('State unavailable'), onRetry: () => {} });
  hero(failed);
  expect(failed, 'the error keeps the bordered state card').toContain(`class="${welcomeStyles.homeState}"`);
  expect(failed, 'the error replaces the loading status in the section').toMatch(/role="alert">State unavailable/);
  expect(failed, 'a failed load offers Retry').toMatch(/<button[^>]*>Retry<\/button>/);
  expect(failed).not.toMatch(/Loading workspaces…/);

  const empty = render({ phase: 'ready', workspaces: [] });
  hero(empty);
  expect(empty, 'the empty workspace help is shown once the list is ready').toMatch(/No workspaces yet/);
  expect(empty, 'the empty state uses the shared DSH folder icon').toMatch(/data-icon="folder-close"/);
  expect(empty).toMatch(/Create a workspace in DSH, then come back to read its Git history\./);
  expect(empty).not.toMatch(/Loading workspaces…|role="alert"/);
});
