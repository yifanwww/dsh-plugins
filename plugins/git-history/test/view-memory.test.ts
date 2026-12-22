/**
 * Unit tests for the browser half's view memory: which workspace (or the
 * welcome page) the Git History panel last showed in this page session, the
 * plugin state remembered for both pages, and the history data remembered
 * only while a workspace stays selected.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  assert.equal(opensOnWelcomePage(), true, 'a fresh module starts on the welcome page');
  assert.equal(viewMemory.workspaceId, null);

  rememberWorkspace('workspace-1');
  assert.equal(viewMemory.workspaceId, 'workspace-1');
  assert.equal(opensOnWelcomePage(), false, 'the opened workspace is shown on the next mount');

  rememberWelcomePage();
  assert.equal(viewMemory.workspaceId, null);
  assert.equal(opensOnWelcomePage(), true, 'no workspace selected stays the welcome page');

  rememberWorkspace('workspace-2');
  forgetWorkspace('workspace-1');
  assert.equal(viewMemory.workspaceId, 'workspace-2', 'forgetting another workspace keeps the selection');

  forgetWorkspace('workspace-2');
  assert.equal(viewMemory.workspaceId, null);
  assert.equal(opensOnWelcomePage(), true, 'a workspace that is gone returns to the welcome page');
});

test('the welcome page remembers the plugin state but never history data', () => {
  resetMemory();
  rememberWelcomePage();
  rememberPluginState(state);
  assert.equal(viewMemory.state, state, 'the workspace list and settings are remembered on the welcome page');

  rememberHistory(history('workspace-1'));
  rememberScrollTop('workspace-1', 240);
  assert.equal(viewMemory.history, null, 'the loaded history is not remembered on the welcome page');
  assert.equal(viewMemory.scrollTop, 0, 'the scroll position is not remembered on the welcome page');
  assert.equal(recallHistory('workspace-1'), null);
  assert.equal(recallScrollTop('workspace-1'), 0);

  const refreshedState = { ...state, settings: { initialLoadSize: 100, loadMoreSize: 50 } };
  rememberPluginState(refreshedState);
  assert.equal(viewMemory.state, refreshedState, 'a refreshed workspace list replaces the remembered state');
  rememberWelcomePage();
  assert.equal(viewMemory.state, refreshedState, 'returning to the welcome page keeps its remembered data');
});

test('a selected workspace remembers its state, all loaded commits, and scroll position', () => {
  resetMemory();
  rememberWelcomePage();
  rememberWorkspace('workspace-1');
  rememberPluginState(state);
  assert.equal(viewMemory.state, state, 'the plugin state is remembered for the selected workspace');

  const loaded = history('workspace-1');
  rememberHistory(loaded);
  assert.equal(recallHistory('workspace-1'), loaded);
  const recalled = recallHistory('workspace-1');
  assert.ok(recalled);
  assert.equal(recalled.commits.length, 3, 'every loaded commit is remembered, not only one page');
  assert.equal(recallHistory('workspace-2'), null, 'another workspace cannot recall the history');

  rememberScrollTop('workspace-1', 640);
  assert.equal(recallScrollTop('workspace-1'), 640, 'the scroll position is remembered for the selected workspace');
  assert.equal(recallScrollTop('workspace-2'), 0, 'another workspace cannot recall the scroll position');
  rememberScrollTop('workspace-2', 10);
  assert.equal(recallScrollTop('workspace-1'), 640, 'a scroll position for another workspace is ignored');
  rememberScrollTop('workspace-1', -20);
  assert.equal(recallScrollTop('workspace-1'), 0, 'a negative scroll position is stored as the top');
  rememberScrollTop('workspace-1', 640);

  rememberHistory(history('workspace-2'));
  assert.equal(recallHistory('workspace-1'), loaded, 'history for another workspace is ignored');

  rememberWorkspace('workspace-2');
  assert.equal(viewMemory.workspaceId, 'workspace-2');
  assert.equal(viewMemory.state, state, 'switching workspaces keeps the welcome page state');
  assert.equal(viewMemory.history, null, 'switching workspaces forgets the previous loaded history');
  assert.equal(viewMemory.scrollTop, 0, 'switching workspaces forgets the previous scroll position');
  assert.equal(recallHistory('workspace-1'), null);
  assert.equal(recallScrollTop('workspace-1'), 0);

  rememberHistory(history('workspace-2'));
  rememberScrollTop('workspace-2', 120);
  forgetWorkspace('workspace-1');
  assert.equal(viewMemory.workspaceId, 'workspace-2', 'forgetting another workspace keeps the selection');
  assert.equal(viewMemory.state, state, 'forgetting another workspace keeps the plugin state');
  assert.notEqual(viewMemory.history, null, 'forgetting another workspace keeps its loaded history');
  assert.equal(viewMemory.scrollTop, 120, 'forgetting another workspace keeps its scroll position');

  forgetWorkspace('workspace-2');
  assert.equal(viewMemory.workspaceId, null);
  assert.equal(viewMemory.state, state, 'forgetting the selected workspace keeps the welcome page state');
  assert.equal(viewMemory.history, null, 'forgetting the selected workspace clears its loaded history');
  assert.equal(viewMemory.scrollTop, 0, 'forgetting the selected workspace clears its scroll position');
});

test('the welcome page forgets the selected workspace history and keeps its state', () => {
  resetMemory();
  rememberWorkspace('workspace-1');
  rememberPluginState(state);
  rememberHistory(history('workspace-1'));
  rememberScrollTop('workspace-1', 300);
  assert.notEqual(viewMemory.history, null);
  assert.equal(viewMemory.scrollTop, 300);

  rememberWelcomePage();
  assert.equal(viewMemory.workspaceId, null);
  assert.equal(viewMemory.state, state, 'the remembered welcome data stays when the history is cleared');
  assert.equal(viewMemory.history, null);
  assert.equal(viewMemory.scrollTop, 0);
  assert.equal(recallHistory('workspace-1'), null);
  assert.equal(recallScrollTop('workspace-1'), 0);
});
