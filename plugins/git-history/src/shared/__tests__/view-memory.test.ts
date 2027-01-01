import { expect, test } from 'vitest';
import { emptyStoredView, normalizeStoredView } from '../view-memory.js';
import type { Commit, GitHistoryStoredView } from '../view-memory.js';

const commit: Commit = {
  hash: 'a'.repeat(40),
  parents: [],
  authorName: 'Ada',
  authorEmail: 'ada@example.com',
  authorDate: 1,
  committerName: 'Ada',
  committerEmail: 'ada@example.com',
  commitDate: 1,
  subject: 'Initial commit',
  body: '',
  refs: [{ kind: 'branch', name: 'main', current: true }],
  current: true,
};

const stored: GitHistoryStoredView = {
  workspaceId: 'workspace-1',
  history: {
    workspaceId: 'workspace-1',
    commits: [commit],
    hasMore: true,
    total: 3,
    nextOffset: 1,
  },
  scrollTop: 120,
};

test('normalizeStoredView accepts a workspace view and a fresh welcome view', () => {
  expect(emptyStoredView()).toStrictEqual({ workspaceId: null, history: null, scrollTop: 0 });
  expect(normalizeStoredView(emptyStoredView())).toStrictEqual(emptyStoredView());
  expect(normalizeStoredView(stored)).toStrictEqual(stored);
  expect(normalizeStoredView({ workspaceId: null, history: null, scrollTop: 80 })).toStrictEqual({
    workspaceId: null,
    history: null,
    scrollTop: 0,
  });
});

test('normalizeStoredView rejects malformed views and mismatched history', () => {
  expect(normalizeStoredView(null)).toBe(null);
  expect(normalizeStoredView({})).toBe(null);
  expect(normalizeStoredView({ ...emptyStoredView(), workspaceId: '' })).toBe(null);
  expect(normalizeStoredView({ ...emptyStoredView(), scrollTop: -1 })).toBe(null);
  expect(normalizeStoredView({ workspaceId: 'workspace-1', scrollTop: 0 })).toBe(null);
  expect(
    normalizeStoredView({
      ...stored,
      history: { ...stored.history, workspaceId: 'workspace-2' },
    }),
  ).toBe(null);
  expect(
    normalizeStoredView({
      ...stored,
      history: { ...stored.history, total: -1 },
    }),
  ).toBe(null);
  expect(
    normalizeStoredView({
      workspaceId: null,
      history: stored.history,
      scrollTop: 0,
    }),
  ).toBe(null);
});

test('normalizeStoredView drops malformed commit entries from a remembered page', () => {
  const normalized = normalizeStoredView({
    ...stored,
    history: {
      ...stored.history,
      commits: [commit, { hash: '' }],
    },
  });
  expect(normalized?.history?.commits).toStrictEqual([commit]);
});
