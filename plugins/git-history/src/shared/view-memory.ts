/**
 * View state kept by the Git History Host activation so replacing or reloading
 * the browser module does not lose the selected workspace and its loaded history.
 */

export type CommitRefKind = 'branch' | 'remote' | 'tag';

export interface CommitRef {
  kind: CommitRefKind;
  name: string;
  current?: boolean;
}

export interface Commit {
  hash: string;
  parents: string[];
  authorName: string;
  authorEmail: string;
  authorDate: number;
  committerName: string;
  committerEmail: string;
  commitDate: number;
  subject: string;
  body: string;
  refs: CommitRef[];
  /** True for the commit `HEAD` resolves to, including a detached `HEAD`. */
  current?: boolean;
}

/** Commits and pagination the page loaded for its selected workspace. */
export interface GitHistoryMemory {
  workspaceId: string;
  commits: Commit[];
  hasMore: boolean;
  total: number | null;
  nextOffset: number;
}

/** Remembered view: one workspace with its loaded history, or the welcome page. */
export interface GitHistoryStoredView {
  workspaceId: string | null;
  history: GitHistoryMemory | null;
  scrollTop: number;
}

/** A fresh welcome-page view with no selected workspace or loaded history. */
export function emptyStoredView(): GitHistoryStoredView {
  return { workspaceId: null, history: null, scrollTop: 0 };
}

function asObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function normalizeCommitRef(value: unknown): CommitRef | null {
  const record = asObject(value);
  const kind = record.kind;
  const name = typeof record.name === 'string' ? record.name : '';
  if ((kind !== 'branch' && kind !== 'remote' && kind !== 'tag') || name === '') return null;
  const ref: CommitRef = { kind, name };
  if (record.current === true) ref.current = true;
  return ref;
}

function normalizeCommit(value: unknown): Commit | null {
  const record = asObject(value);
  const hash = typeof record.hash === 'string' ? record.hash : '';
  if (hash === '') return null;
  const parents = Array.isArray(record.parents)
    ? record.parents.filter((parent): parent is string => typeof parent === 'string')
    : [];
  const refs = Array.isArray(record.refs)
    ? record.refs.map(normalizeCommitRef).filter((ref): ref is CommitRef => ref !== null)
    : [];
  const commit: Commit = {
    hash,
    parents,
    authorName: typeof record.authorName === 'string' ? record.authorName : '',
    authorEmail: typeof record.authorEmail === 'string' ? record.authorEmail : '',
    authorDate: typeof record.authorDate === 'number' ? record.authorDate : 0,
    committerName: typeof record.committerName === 'string' ? record.committerName : '',
    committerEmail: typeof record.committerEmail === 'string' ? record.committerEmail : '',
    commitDate: typeof record.commitDate === 'number' ? record.commitDate : 0,
    subject: typeof record.subject === 'string' ? record.subject : '',
    body: typeof record.body === 'string' ? record.body : '',
    refs,
  };
  if (record.current === true) commit.current = true;
  return commit;
}

/**
 * Validate and normalize a stored view received from the browser or the Host.
 * A welcome-page view carries no history or scroll position; history must
 * belong to the selected workspace.
 * @param value - Decoded view value.
 * @returns The normalized view, or null when the value is not a valid view.
 */
export function normalizeStoredView(value: unknown): GitHistoryStoredView | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  let workspaceId: string | null;
  if (record.workspaceId === null) workspaceId = null;
  else if (typeof record.workspaceId === 'string' && record.workspaceId !== '') workspaceId = record.workspaceId;
  else return null;
  if (
    typeof record.scrollTop !== 'number' ||
    !Number.isFinite(record.scrollTop) ||
    record.scrollTop < 0 ||
    record.history === undefined
  ) {
    return null;
  }
  if (record.history === null) {
    return { workspaceId, history: null, scrollTop: workspaceId === null ? 0 : record.scrollTop };
  }
  if (workspaceId === null || typeof record.history !== 'object' || Array.isArray(record.history)) {
    return null;
  }
  const history = record.history as Record<string, unknown>;
  if (
    history.workspaceId !== workspaceId ||
    !Array.isArray(history.commits) ||
    typeof history.hasMore !== 'boolean' ||
    typeof history.nextOffset !== 'number' ||
    !Number.isInteger(history.nextOffset) ||
    history.nextOffset < 0
  ) {
    return null;
  }
  let total: number | null;
  if (history.total === null) total = null;
  else if (typeof history.total === 'number' && Number.isInteger(history.total) && history.total >= 0)
    total = history.total;
  else return null;
  return {
    workspaceId,
    history: {
      workspaceId,
      commits: history.commits.map(normalizeCommit).filter((commit): commit is Commit => commit !== null),
      hasMore: history.hasMore,
      total,
      nextOffset: history.nextOffset,
    },
    scrollTop: record.scrollTop,
  };
}
