/**
 * In-memory rendering and welcome states for the Git History panel.
 *
 * Renders the real client components in jsdom so future effects and
 * interactions stay in the same test environment.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectTruthy } from '@dshai/test-support/assertions';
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

const t = (key: string): string => en[key] ?? key;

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

const hasClass = (root: ParentNode, className: string): boolean =>
  [...root.querySelectorAll('*')].some((element) => element.classList.contains(className));

function expectWelcomeHero(root: HTMLElement): void {
  const mark = [...root.querySelectorAll('*')].find((element) => element.classList.contains(welcomeStyles.homeMark));
  expectTruthy(mark, 'the welcome icon is visible');
  expect(mark.querySelector('svg')?.getAttribute('width'), 'the welcome icon uses its 48px size').toBe('48');
  expect(screen.getByText('Welcome to Git History')).toBeTruthy();
  expect(screen.getByText('Choose a Git workspace to browse its branches, tags, and commits.')).toBeTruthy();
  expect(screen.getByText('Git workspaces')).toBeTruthy();
}

beforeEach(() => {
  viewMemory.workspaceId = null;
  viewMemory.state = null;
  viewMemory.history = null;
  viewMemory.scrollTop = 0;
  // Keep the panel's refresh effect pending so assertions see the render from memory.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => {})),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('a cold start shows the welcome page with only the workspace list loading', () => {
  rememberWelcomePage();
  const { container } = render(<GitHistoryPanel t={t} />);

  expectWelcomeHero(container);
  expect(screen.getByRole('status').textContent, 'only the workspace list shows the loading status').toBe(
    'Loading workspaces…',
  );
  expect(
    screen.queryByText('Loading Git History…'),
    'the whole welcome page no longer waits behind a loading page',
  ).toBe(null);
  expect(screen.queryByText('Cached commit subject')).toBe(null);
});

test('remembered welcome data paints the workspace list without a request', () => {
  rememberWelcomePage();
  rememberPluginState(state);
  const { container } = render(<GitHistoryPanel t={t} />);

  expectWelcomeHero(container);
  expect(
    screen.getByRole('button', { name: /Cached Repository/ }),
    'the remembered workspace list is painted without a request',
  ).toBeTruthy();
  expect(
    container.querySelector('[data-icon="folder-close"]'),
    'workspace rows use the shared DSH folder icon',
  ).not.toBeNull();
  expect(container.querySelector('svg.lucide-arrow-right'), 'workspace rows use the Lucide arrow icon').not.toBeNull();
  expect(container.textContent, 'the workspace hint no longer uses a text arrow').not.toContain('→');
  expect(screen.queryByText('Loading workspaces…'), 'the loading page is skipped when welcome data is remembered').toBe(
    null,
  );
  expect(screen.queryByText('Loading commits…')).toBe(null);
});

test('a selected workspace without history waits for its first request', () => {
  rememberPluginState(state);
  rememberWorkspace('workspace-1');
  render(<GitHistoryPanel t={t} />);

  expect(screen.getByText('Loading commits…')).toBeTruthy();
});

test('remembered history paints the workspace, commits, and counts immediately', () => {
  rememberPluginState(state);
  rememberWorkspace('workspace-1');
  rememberHistory(loadedHistory);
  render(<GitHistoryPanel t={t} />);

  expect(
    screen.getAllByText('Cached Repository').length,
    'the first render includes the remembered workspace header',
  ).toBeGreaterThan(0);
  expect(screen.getByText('Cached commit subject'), 'the first render includes the remembered commits').toBeTruthy();
  expect(
    screen.getByText('Second loaded commit subject'),
    'the first render includes every remembered commit',
  ).toBeTruthy();
  expect(
    screen.getAllByText(/2 \/ 2/).length,
    'the first render includes the remembered loaded and total counts',
  ).toBeGreaterThan(0);
  expect(screen.queryByText('Loading Git History…'), 'the loading page is skipped when history is remembered').toBe(
    null,
  );
  expect(
    screen.queryByText('Loading commits…'),
    'the commits loading state is skipped when history is remembered',
  ).toBe(null);
});

test('returning to the welcome page keeps remembered state and clears displayed history', () => {
  rememberPluginState(state);
  rememberWorkspace('workspace-1');
  rememberHistory(loadedHistory);
  rememberWelcomePage();
  render(<GitHistoryPanel t={t} />);

  expect(screen.getByText('Welcome to Git History'), 'returning to the welcome page keeps it').toBeTruthy();
  expect(
    screen.getAllByText('Cached Repository').length,
    'returning to the welcome page keeps the remembered workspaces',
  ).toBeGreaterThan(0);
  expect(screen.queryByText('Loading Git History…'), 'the welcome page does not fall back to loading').toBe(null);
  expect(screen.queryByText('Cached commit subject')).toBe(null);
  expect(viewMemory.state).toBe(state);
  expect(viewMemory.history, 'returning to the welcome page clears the history data').toBe(null);
});

test('the welcome page keeps its hero while the workspace list loads, fails, or is empty', () => {
  const onOpen = () => {};
  const onRetry = vi.fn();
  const view = render(<GitHistoryWelcome t={t} state={{ phase: 'loading' }} onOpen={onOpen} />);

  expectWelcomeHero(view.container);
  const loadingStatus = screen.getByRole('status');
  expect(loadingStatus.textContent, 'loading is announced in the workspace section').toBe('Loading workspaces…');
  expect(
    loadingStatus.parentElement?.classList.contains(welcomeStyles.homeLoading),
    'the loading status has its own area',
  ).toBe(true);
  expect(
    hasClass(view.container, welcomeStyles.homeState),
    'the loading area does not use the bordered state card',
  ).toBe(false);

  const failed: GitHistoryWelcomeState = { phase: 'error', error: new Error('State unavailable'), onRetry };
  view.rerender(<GitHistoryWelcome t={t} state={failed} onOpen={onOpen} />);
  expectWelcomeHero(view.container);
  expect(hasClass(view.container, welcomeStyles.homeState), 'the error keeps the bordered state card').toBe(true);
  expect(screen.getByRole('alert').textContent, 'the error replaces the loading status in the section').toContain(
    'State unavailable',
  );
  expect(screen.queryByText('Loading workspaces…')).toBe(null);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalledTimes(1);

  view.rerender(<GitHistoryWelcome t={t} state={{ phase: 'ready', workspaces: [] }} onOpen={onOpen} />);
  expectWelcomeHero(view.container);
  expect(
    screen.getByText('No workspaces yet'),
    'the empty workspace help is shown once the list is ready',
  ).toBeTruthy();
  expect(
    view.container.querySelector('[data-icon="folder-close"]'),
    'the empty state uses the shared DSH folder icon',
  ).not.toBeNull();
  expect(screen.getByText('Create a workspace in DSH, then come back to read its Git history.')).toBeTruthy();
  expect(screen.queryByRole('status')).toBe(null);
  expect(screen.queryByRole('alert')).toBe(null);
});
