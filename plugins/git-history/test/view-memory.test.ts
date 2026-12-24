/**
 * Unit tests for the browser half's view memory: which workspace (or the
 * welcome page) the Git History panel last showed in this page session, the
 * plugin state remembered for both pages, and the history data remembered
 * only while a workspace stays selected.
 */
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.ts';
import {
  forgetWorkspace,
  opensOnWelcomePage,
  recallHistory,
  recallScrollTop,
  rememberHistory,
  rememberPluginState,
  rememberScrollTop,
  rememberWelcomePage,
  rememberWorkspace,
  viewMemory,
} from '../src/view-memory.ts';
import type { GitHistoryMemory } from '../src/view-memory.ts';
import type { PluginState, WorkspaceEntry } from '../src/types.ts';

const workspace = (id: string, isGitRepo = true): WorkspaceEntry => ({
  id,
  title: id,
  path: `/repos/${id}`,
  isGitRepo,
});

const state: PluginState = {
  settings: { initialLoadSize: 300, loadMoreSize: 300 },
  workspaces: [workspace('workspace-1'), workspace('workspace-2'), workspace('not-a-repo', false)],
};

const history = (workspaceId: string, count = 3): GitHistoryMemory => ({
  workspaceId,
  commits: Array.from({ length: count }, (_, index) => ({
    hash: `${workspaceId === 'workspace-1' ? 'a' : 'b'}${String(index).padStart(3, '0')}`.padEnd(40, '0'),
    parents: [],
    authorName: 'Ada',
    authorEmail: 'ada@example.com',
    authorDate: 1,
    committerName: 'Ada',
    committerEmail: 'ada@example.com',
    commitDate: 1,
    subject: `commit ${index} in ${workspaceId}`,
    body: '',
    refs: [],
  })),
  hasMore: true,
  total: 10,
  nextOffset: count,
});

function resetMemory() {
  viewMemory.workspaceId = null;
  viewMemory.state = null;
  viewMemory.history = null;
  viewMemory.scrollTop = 0;
}

test('the view memory keeps the chosen workspace or the welcome page across mounts', () => {
  resetMemory();
  expect(opensOnWelcomePage(), 'a fresh module starts on the welcome page').toBe(true);
  expect(viewMemory.workspaceId).toBe(null);

  rememberWorkspace('workspace-1');
  expect(viewMemory.workspaceId).toBe('workspace-1');
  expect(opensOnWelcomePage(), 'the opened workspace is shown on the next mount').toBe(false);

  rememberWelcomePage();
  expect(viewMemory.workspaceId).toBe(null);
  expect(opensOnWelcomePage(), 'no workspace selected stays the welcome page').toBe(true);

  rememberWorkspace('workspace-2');
  forgetWorkspace('workspace-1');
  expect(viewMemory.workspaceId, 'forgetting another workspace keeps the selection').toBe('workspace-2');

  forgetWorkspace('workspace-2');
  expect(viewMemory.workspaceId).toBe(null);
  expect(opensOnWelcomePage(), 'a workspace that is gone returns to the welcome page').toBe(true);
});

test('the welcome page remembers the plugin state but never history data', () => {
  resetMemory();
  rememberWelcomePage();
  rememberPluginState(state);
  expect(viewMemory.state, 'the workspace list and settings are remembered on the welcome page').toBe(state);

  rememberHistory(history('workspace-1'));
  rememberScrollTop('workspace-1', 240);
  expect(viewMemory.history, 'the loaded history is not remembered on the welcome page').toBe(null);
  expect(viewMemory.scrollTop, 'the scroll position is not remembered on the welcome page').toBe(0);
  expect(recallHistory('workspace-1')).toBe(null);
  expect(recallScrollTop('workspace-1')).toBe(0);

  const refreshedState = { ...state, settings: { initialLoadSize: 100, loadMoreSize: 50 } };
  rememberPluginState(refreshedState);
  expect(viewMemory.state, 'a refreshed workspace list replaces the remembered state').toBe(refreshedState);
  rememberWelcomePage();
  expect(viewMemory.state, 'returning to the welcome page keeps its remembered data').toBe(refreshedState);
});

test('a selected workspace remembers its state, all loaded commits, and scroll position', () => {
  resetMemory();
  rememberWelcomePage();
  rememberWorkspace('workspace-1');
  rememberPluginState(state);
  expect(viewMemory.state, 'the plugin state is remembered for the selected workspace').toBe(state);

  const loaded = history('workspace-1');
  rememberHistory(loaded);
  expect(recallHistory('workspace-1')).toBe(loaded);
  const recalled = recallHistory('workspace-1');
  expectTruthy(recalled);
  expect(recalled.commits.length, 'every loaded commit is remembered, not only one page').toBe(3);
  expect(recallHistory('workspace-2'), 'another workspace cannot recall the history').toBe(null);

  rememberScrollTop('workspace-1', 640);
  expect(recallScrollTop('workspace-1'), 'the scroll position is remembered for the selected workspace').toBe(640);
  expect(recallScrollTop('workspace-2'), 'another workspace cannot recall the scroll position').toBe(0);
  rememberScrollTop('workspace-2', 10);
  expect(recallScrollTop('workspace-1'), 'a scroll position for another workspace is ignored').toBe(640);
  rememberScrollTop('workspace-1', -20);
  expect(recallScrollTop('workspace-1'), 'a negative scroll position is stored as the top').toBe(0);
  rememberScrollTop('workspace-1', 640);

  rememberHistory(history('workspace-2'));
  expect(recallHistory('workspace-1'), 'history for another workspace is ignored').toBe(loaded);

  rememberWorkspace('workspace-2');
  expect(viewMemory.workspaceId).toBe('workspace-2');
  expect(viewMemory.state, 'switching workspaces keeps the welcome page state').toBe(state);
  expect(viewMemory.history, 'switching workspaces forgets the previous loaded history').toBe(null);
  expect(viewMemory.scrollTop, 'switching workspaces forgets the previous scroll position').toBe(0);
  expect(recallHistory('workspace-1')).toBe(null);
  expect(recallScrollTop('workspace-1')).toBe(0);

  rememberHistory(history('workspace-2'));
  rememberScrollTop('workspace-2', 120);
  forgetWorkspace('workspace-1');
  expect(viewMemory.workspaceId, 'forgetting another workspace keeps the selection').toBe('workspace-2');
  expect(viewMemory.state, 'forgetting another workspace keeps the plugin state').toBe(state);
  expect(viewMemory.history, 'forgetting another workspace keeps its loaded history').not.toBe(null);
  expect(viewMemory.scrollTop, 'forgetting another workspace keeps its scroll position').toBe(120);

  forgetWorkspace('workspace-2');
  expect(viewMemory.workspaceId).toBe(null);
  expect(viewMemory.state, 'forgetting the selected workspace keeps the welcome page state').toBe(state);
  expect(viewMemory.history, 'forgetting the selected workspace clears its loaded history').toBe(null);
  expect(viewMemory.scrollTop, 'forgetting the selected workspace clears its scroll position').toBe(0);
});

test('the welcome page forgets the selected workspace history and keeps its state', () => {
  resetMemory();
  rememberWorkspace('workspace-1');
  rememberPluginState(state);
  rememberHistory(history('workspace-1'));
  rememberScrollTop('workspace-1', 300);
  expect(viewMemory.history).not.toBe(null);
  expect(viewMemory.scrollTop).toBe(300);

  rememberWelcomePage();
  expect(viewMemory.workspaceId).toBe(null);
  expect(viewMemory.state, 'the remembered welcome data stays when the history is cleared').toBe(state);
  expect(viewMemory.history).toBe(null);
  expect(viewMemory.scrollTop).toBe(0);
  expect(recallHistory('workspace-1')).toBe(null);
  expect(recallScrollTop('workspace-1')).toBe(0);
});
