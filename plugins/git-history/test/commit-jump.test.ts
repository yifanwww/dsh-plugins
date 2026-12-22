/**
 * Unit tests for the decision that drives a click on a parent hash: open an
 * already loaded commit, request another page, wait for work in flight, or
 * report a parent that the loaded history does not contain.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextCommitJumpAction, type CommitJumpInput } from '../src/commit-jump.ts';
import type { Commit } from '../src/types.ts';

const commit = (hash: string): Commit => ({
  hash,
  parents: [],
  authorName: 'Test',
  authorEmail: 'test@example.com',
  authorDate: 0,
  committerName: 'Test',
  committerEmail: 'test@example.com',
  commitDate: 0,
  subject: `Commit ${hash}`,
  body: '',
  refs: [],
});

const commits = [commit('a'), commit('b')];
const base: CommitJumpInput = { commits, target: 'b', ready: true, busy: false, hasMore: true, loadFailed: false };

test('a loaded parent opens at once, even while another page is loading', () => {
  assert.equal(nextCommitJumpAction(base), 'open');
  assert.equal(
    nextCommitJumpAction({ ...base, busy: true, hasMore: false, loadFailed: true }),
    'open',
    'an already loaded target does not wait for unrelated work',
  );
  assert.equal(
    nextCommitJumpAction({ ...base, ready: false }),
    'wait',
    'the list must be rendered before a target can be opened and scrolled into view',
  );
});

test('an unloaded parent requests older pages one at a time', () => {
  assert.equal(nextCommitJumpAction({ ...base, target: 'missing' }), 'load');
  assert.equal(nextCommitJumpAction({ ...base, target: 'missing', ready: false }), 'wait');
  assert.equal(nextCommitJumpAction({ ...base, target: 'missing', busy: true }), 'wait');
  assert.equal(
    nextCommitJumpAction({ ...base, target: 'missing', loadFailed: true }),
    'wait',
    'a failed page waits for Retry instead of requesting again immediately',
  );
});

test('an unloaded parent is missing once the loaded history runs out', () => {
  assert.equal(nextCommitJumpAction({ ...base, target: 'missing', hasMore: false }), 'missing');
  assert.equal(
    nextCommitJumpAction({ ...base, target: 'missing', hasMore: false, busy: true }),
    'wait',
    'the last page must settle before deciding that the parent is missing',
  );
});
