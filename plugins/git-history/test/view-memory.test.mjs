/**
 * Unit tests for the browser half's view memory: which workspace (or the
 * welcome page) the Git History panel last showed in this page session.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  forgetWorkspace,
  opensOnWelcomePage,
  rememberWelcomePage,
  rememberWorkspace,
  viewMemory,
} from '../src/view-memory.ts';

test('the view memory keeps the chosen workspace or the welcome page across mounts', () => {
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
