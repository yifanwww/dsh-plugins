import type { Commit } from './types.js';

/** What the history view should do next for the commit the user asked to reach. */
export type CommitJumpAction = 'open' | 'load' | 'wait' | 'missing';

export interface CommitJumpInput {
  /** The loaded commits, in history order. */
  commits: readonly Commit[];
  /** Hash of the parent the user clicked. */
  target: string;
  /** Whether the first page has arrived and the list is rendered. */
  ready: boolean;
  /** A refresh or another page request is already in flight. */
  busy: boolean;
  /** Whether another page can be requested. */
  hasMore: boolean;
  /** The last page request failed and waits for the user's Retry. */
  loadFailed: boolean;
}

/**
 * Decide how to reach a clicked parent commit.
 *
 * A commit already in the loaded list opens at once, even while a page is
 * loading in the background. Otherwise older pages are requested one at a
 * time until the parent appears; when history runs out the commit is missing.
 * A failed page request waits for Retry before trying again.
 */
export function nextCommitJumpAction(input: CommitJumpInput): CommitJumpAction {
  if (!input.ready) return 'wait';
  if (input.commits.some((commit) => commit.hash === input.target)) return 'open';
  if (input.busy || input.loadFailed) return 'wait';
  return input.hasMore ? 'load' : 'missing';
}
