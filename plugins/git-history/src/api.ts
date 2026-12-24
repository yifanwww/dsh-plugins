import { DEFAULT_SETTINGS, SETTINGS_LIMITS } from './constants.js';
import { asObject, RequestError } from './errors.js';
import type {
  Commit,
  CommitPage,
  CommitRef,
  PluginState,
  RefsData,
  RefEntry,
  Settings,
  WorkspaceEntry,
} from './types.js';

const TIMEOUT_AVAILABLE = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function';

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      cache: 'no-store',
      ...(TIMEOUT_AVAILABLE ? { signal: AbortSignal.timeout(300000) } : {}),
      ...init,
      headers: {
        accept: 'application/json',
        ...(init?.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(init?.headers as Record<string, string> | undefined),
      },
    });
  } catch (error) {
    const details = asObject(error);
    const code = details.name === 'TimeoutError' || details.name === 'AbortError' ? 'timeout' : 'network';
    throw new RequestError(String(details.message ?? error), code);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const record = asObject(body);
  if (body === null || record.ok !== true) {
    const info = asObject(record.error);
    throw new RequestError(
      typeof info.message === 'string' && info.message !== '' ? info.message : `HTTP ${response.status}`,
      typeof info.code === 'string' ? info.code : undefined,
      typeof info.status === 'number' ? info.status : response.status,
    );
  }
  return body as T;
}

export function normalizeSettings(value: unknown): Settings {
  const record = asObject(value);
  const normalizeCount = (key: 'initialLoadSize' | 'loadMoreSize'): number => {
    const candidate = record[key];
    const limit = SETTINGS_LIMITS[key];
    return typeof candidate === 'number' &&
      Number.isInteger(candidate) &&
      candidate >= limit.min &&
      candidate <= limit.max
      ? candidate
      : DEFAULT_SETTINGS[key];
  };
  return {
    initialLoadSize: normalizeCount('initialLoadSize'),
    loadMoreSize: normalizeCount('loadMoreSize'),
  };
}

function normalizeWorkspace(value: unknown): WorkspaceEntry | null {
  const record = asObject(value);
  const id = typeof record.id === 'string' ? record.id : '';
  if (id === '') return null;
  const entry: WorkspaceEntry = {
    id,
    title: typeof record.title === 'string' ? record.title : '',
    path: typeof record.path === 'string' ? record.path : '',
    isGitRepo: record.isGitRepo === true,
  };
  if (typeof record.root === 'string' && record.root !== '') entry.root = record.root;
  return entry;
}

export function normalizeState(body: unknown): PluginState {
  const record = asObject(body);
  const workspaces = Array.isArray(record.workspaces)
    ? record.workspaces.map(normalizeWorkspace).filter((entry): entry is WorkspaceEntry => entry !== null)
    : [];
  return { settings: normalizeSettings(record.settings), workspaces };
}

function normalizeRefEntry(value: unknown): RefEntry | null {
  const record = asObject(value);
  const name = typeof record.name === 'string' ? record.name : '';
  const hash = typeof record.hash === 'string' ? record.hash : '';
  if (name === '' || hash === '') return null;
  const entry: RefEntry = { name, hash };
  if (record.current === true) entry.current = true;
  if (record.annotated === true) entry.annotated = true;
  return entry;
}

function normalizeRefList(value: unknown): RefEntry[] {
  return Array.isArray(value) ? value.map(normalizeRefEntry).filter((entry): entry is RefEntry => entry !== null) : [];
}

export function normalizeRefs(value: unknown): RefsData {
  const record = asObject(value);
  return {
    head: typeof record.head === 'string' && record.head !== '' ? record.head : null,
    branches: normalizeRefList(record.branches),
    remotes: normalizeRefList(record.remotes),
    tags: normalizeRefList(record.tags),
  };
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

export function normalizeCommitPage(body: unknown): CommitPage {
  const record = asObject(body);
  const workspace = asObject(record.workspace);
  const settings = normalizeSettings(record.settings);
  const offset =
    typeof record.offset === 'number' && Number.isInteger(record.offset) && record.offset >= 0 ? record.offset : 0;
  const limit =
    typeof record.limit === 'number' && Number.isInteger(record.limit) && record.limit > 0
      ? record.limit
      : offset === 0
        ? settings.initialLoadSize
        : settings.loadMoreSize;
  const commits = Array.isArray(record.commits)
    ? record.commits.map(normalizeCommit).filter((commit): commit is Commit => commit !== null)
    : [];
  const total =
    typeof record.total === 'number' && Number.isInteger(record.total) && record.total >= 0 ? record.total : null;
  return {
    workspace: {
      id: typeof workspace.id === 'string' ? workspace.id : '',
      title: typeof workspace.title === 'string' ? workspace.title : '',
      path: typeof workspace.path === 'string' ? workspace.path : '',
    },
    root: typeof record.root === 'string' && record.root !== '' ? record.root : null,
    settings,
    limit,
    offset,
    hasMore: record.hasMore === true,
    total,
    refs: normalizeRefs(record.refs),
    commits,
  };
}
