import { expect, test } from 'vitest';
import { mergeCommitRefs } from '../refs-merge.js';

test('folds a matching remote branch into its local branch label', () => {
  expect(
    mergeCommitRefs([
      { kind: 'branch', name: 'main', current: true },
      { kind: 'remote', name: 'origin/main' },
      { kind: 'tag', name: 'v1.0' },
    ]),
  ).toStrictEqual([
    { kind: 'branch', name: 'main', current: true, remotes: ['origin'] },
    { kind: 'tag', name: 'v1.0' },
  ]);
});

test('keeps remote branches whose branch name differs from the local branch', () => {
  expect(
    mergeCommitRefs([
      { kind: 'branch', name: 'main' },
      { kind: 'remote', name: 'origin/master' },
      { kind: 'remote', name: 'origin/topic' },
      { kind: 'remote', name: 'origin/main' },
    ]),
  ).toStrictEqual([
    { kind: 'branch', name: 'main', remotes: ['origin'] },
    { kind: 'remote', name: 'origin/master' },
    { kind: 'remote', name: 'origin/topic' },
  ]);
});

test('compares branch paths after the remote name', () => {
  expect(
    mergeCommitRefs([
      { kind: 'branch', name: 'feature/theme-palette' },
      { kind: 'remote', name: 'origin/feature/theme-palette' },
    ]),
  ).toStrictEqual([{ kind: 'branch', name: 'feature/theme-palette', remotes: ['origin'] }]);

  expect(
    mergeCommitRefs([
      { kind: 'branch', name: 'main' },
      { kind: 'remote', name: 'origin/team/main' },
    ]),
  ).toStrictEqual([
    { kind: 'branch', name: 'main' },
    { kind: 'remote', name: 'origin/team/main' },
  ]);
});

test('folds several remotes of the same branch into one label in remote order', () => {
  expect(
    mergeCommitRefs([
      { kind: 'branch', name: 'main' },
      { kind: 'remote', name: 'origin/main' },
      { kind: 'remote', name: 'upstream/main' },
    ]),
  ).toStrictEqual([{ kind: 'branch', name: 'main', remotes: ['origin', 'upstream'] }]);
});

test('leaves unmatched remote branches, branches without remotes, and malformed remotes alone', () => {
  expect(
    mergeCommitRefs([
      { kind: 'remote', name: 'origin/orphan' },
      { kind: 'remote', name: 'origin' },
      { kind: 'branch', name: 'feature' },
      { kind: 'tag', name: 'v1.0' },
    ]),
  ).toStrictEqual([
    { kind: 'remote', name: 'origin/orphan' },
    { kind: 'remote', name: 'origin' },
    { kind: 'branch', name: 'feature' },
    { kind: 'tag', name: 'v1.0' },
  ]);
  expect(mergeCommitRefs([])).toStrictEqual([]);
});
