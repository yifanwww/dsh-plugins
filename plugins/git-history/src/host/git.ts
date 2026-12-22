/**
 * Host-side Git access for @dshai/git-history.
 *
 * Everything runs in the dsh Host through its subprocess service. The plugin
 * probes workspaces and reads refs and commits. It never modifies the
 * repository: no fetch, no configuration change, no working-tree write.
 */

import { homedir } from 'node:os';

import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';

/** Git executable looked up on the Host. */
export const GIT_COMMAND = 'git';
/** Deadline in milliseconds for one read-only Git invocation. */
export const GIT_TIMEOUT_MS = 30000;
/** Maximum captured bytes of one Git output stream. */
export const GIT_MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
const GIT_STDERR_BYTES = 256 * 1024;
const GIT_GRACE_MS = 2000;

// DSH starts the child from a scrubbed environment. Prompts are disabled so no
// Git command can wait for a password or open a credential-manager window.
const GIT_ENV = Object.freeze({
  GIT_TERMINAL_PROMPT: '0',
  GCM_INTERACTIVE: 'never',
  GIT_OPTIONAL_LOCKS: '0',
  GIT_PAGER: 'cat',
  NO_COLOR: '1',
  CLICOLOR: '0',
});

const REFS_FORMAT = '%(refname)%00%(objectname)%00%(*objectname)%00%(objecttype)%00%(symref)%00%(HEAD)';
const LOG_FORMAT = '%H%x00%P%x00%an%x00%ae%x00%at%x00%cn%x00%ce%x00%ct%x00%s%x00%b';
const LOG_FIELDS = 10;
const URL_CREDENTIALS = /([a-z][a-z0-9+.-]*:\/\/)[^/\s@]+@/gi;

export interface GitRunOutput {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface GitCommandOptions {
  cwd?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type GitRunner = (args: readonly string[], options?: GitCommandOptions) => Promise<GitRunOutput>;

export interface GitRunnerOptions {
  gitCommand?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export interface PublicGitError {
  code: string;
  message: string;
}

export interface RefEntry {
  name: string;
  hash: string;
  current?: boolean;
  annotated?: boolean;
}

export interface RefsData {
  head: string | null;
  branches: RefEntry[];
  remotes: RefEntry[];
  tags: RefEntry[];
}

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
}

export interface DecoratedCommit extends Commit {
  refs: CommitRef[];
  current?: true;
}

export type WorkspaceProbe = { isGitRepo: true; root: string } | { isGitRepo: false };

export interface RepositoryPage {
  refs: RefsData;
  commits: DecoratedCommit[];
  hasMore: boolean;
  total: number | null;
}

type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

interface GitErrorOptions {
  code?: string;
  exitCode?: number;
}

/** An error with a code the browser half maps to localized copy. */
export class GitError extends Error {
  declare readonly code: string;
  declare readonly exitCode: number | undefined;

  /**
   * @param message - Diagnostic text; never includes credentials.
   * @param options - Machine-readable code and the child's exit status.
   */
  constructor(message: string, { code = 'git-failed', exitCode }: GitErrorOptions = {}) {
    super(message);
    this.name = 'GitError';
    this.code = code;
    this.exitCode = exitCode;
  }
}

/**
 * Convert an error to the JSON-safe object the routes return.
 * @param error - any thrown value.
 * @returns the public `{ code, message }` shape.
 */
export function publicError(error: unknown): PublicGitError {
  if (!(error instanceof GitError)) {
    return { code: 'internal', message: 'Unexpected git-history plugin error.' };
  }
  return { code: error.code, message: error.message };
}

/** Remove embedded URL credentials and cap the text for display. */
export function cleanDiagnostic(text: unknown, maxLength: number = 400): string {
  const cleaned = String(text ?? '')
    .replace(URL_CREDENTIALS, '$1***@')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}…` : cleaned;
}

/** Last non-empty diagnostic line of a failed Git run, credentials removed. */
export function gitDiagnostic(output: Partial<GitRunOutput> | null | undefined): string {
  const lines = String(output?.stderr ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const fallback = String(output?.stdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const line = lines.at(-1) ?? fallback.at(-1) ?? '';
  return cleanDiagnostic(line);
}

function errorCode(error: unknown): unknown {
  return (error as { readonly code?: unknown } | null | undefined)?.code;
}

/**
 * Build a runner for Git on the Host.
 *
 * @param subprocess - DSH subprocess service.
 * @param options - executable and limits.
 * @returns a runner for literal Git arguments and a working directory.
 */
export function createGitRunner(
  subprocess: SubprocessLike | null | undefined,
  {
    gitCommand = GIT_COMMAND,
    timeoutMs = GIT_TIMEOUT_MS,
    maxOutputBytes = GIT_MAX_OUTPUT_BYTES,
  }: GitRunnerOptions = {},
): GitRunner {
  if (
    subprocess === undefined ||
    subprocess === null ||
    typeof subprocess.resolveExecutable !== 'function' ||
    typeof subprocess.spawn !== 'function'
  ) {
    throw new GitError('The DSH subprocess service is unavailable.', { code: 'git-unavailable' });
  }

  return async (args, { cwd, signal, timeoutMs: callTimeoutMs = timeoutMs } = {}) => {
    let executable;
    try {
      executable = await subprocess.resolveExecutable(gitCommand);
    } catch (error) {
      if (errorCode(error) === 'SUBPROCESS_EXECUTABLE_NOT_FOUND' || errorCode(error) === 'ENOENT') {
        throw new GitError(`Git (${gitCommand}) is not installed on the host, or it is not on PATH.`, {
          code: 'git-missing',
        });
      }
      throw new GitError(`Git (${gitCommand}) could not be resolved.`, { code: 'git-unavailable' });
    }
    if (signal?.aborted) throw new GitError('The request was cancelled.', { code: 'cancelled' });

    const controller = new AbortController();
    let timedOut = false;
    let cancelled = false;
    const onAbort = () => {
      cancelled = true;
      controller.abort(signal?.reason);
    };
    if (signal !== undefined) signal.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new GitError('Git did not finish in time.', { code: 'git-timeout' }));
    }, callTimeoutMs);

    try {
      let handle;
      try {
        // Target the repository with `-C` instead of the child's working
        // directory, so a workspace whose directory disappeared is an
        // ordinary Git failure rather than a spawn error.
        const prefix = cwd === undefined ? [] : ['-C', cwd];
        handle = subprocess.spawn({
          argv: [executable, ...prefix, ...args],
          cwd: homedir(),
          stdio: {
            stdin: 'ignore',
            stdout: { maxBytes: maxOutputBytes },
            stderr: { maxBytes: GIT_STDERR_BYTES },
          },
          graceMs: GIT_GRACE_MS,
          env: GIT_ENV,
          signal: controller.signal,
        });
      } catch (error) {
        if (cancelled) throw new GitError('The request was cancelled.', { code: 'cancelled' });
        if (timedOut) throw new GitError('Git did not finish in time.', { code: 'git-timeout' });
        if (errorCode(error) === 'ENOENT' || errorCode(error) === 'SUBPROCESS_EXECUTABLE_NOT_FOUND') {
          throw new GitError(`Git (${gitCommand}) is not installed on the host, or it is not on PATH.`, {
            code: 'git-missing',
          });
        }
        throw new GitError('Git could not be started.', { code: 'git-unavailable' });
      }

      let outcome;
      try {
        outcome = await handle.done;
      } catch (error) {
        if (cancelled) throw new GitError('The request was cancelled.', { code: 'cancelled' });
        if (timedOut) throw new GitError('Git did not finish in time.', { code: 'git-timeout' });
        if (errorCode(error) === 'ENOENT' || errorCode(error) === 'SUBPROCESS_EXECUTABLE_NOT_FOUND') {
          throw new GitError(`Git (${gitCommand}) is not installed on the host, or it is not on PATH.`, {
            code: 'git-missing',
          });
        }
        throw new GitError('Git could not be started.', { code: 'git-unavailable' });
      }
      if (cancelled) throw new GitError('The request was cancelled.', { code: 'cancelled' });
      if (timedOut) throw new GitError('Git did not finish in time.', { code: 'git-timeout' });

      const stdout = handle.collected?.stdout?.readFrom(0);
      const stderr = handle.collected?.stderr?.readFrom(0);
      if (stdout?.lossy === true || stderr?.lossy === true) {
        throw new GitError('Git returned more data than the plugin can read.', { code: 'git-output-too-large' });
      }
      if (outcome?.exitCode === null || outcome?.exitCode === undefined) {
        throw new GitError('Git was terminated before it finished.', { code: 'git-unavailable' });
      }
      return { exitCode: outcome.exitCode, stdout: stdout?.text ?? '', stderr: stderr?.text ?? '' };
    } finally {
      clearTimeout(timer);
      if (signal !== undefined) signal.removeEventListener('abort', onAbort);
    }
  };
}

/** Create the GitError for a run that exited non-zero. */
function gitFailure(action: string, output: GitRunOutput, code: string = 'git-failed'): GitError {
  const detail = gitDiagnostic(output);
  const message = detail === '' ? `${action}.` : `${action}: ${detail}`;
  return new GitError(message, { code, exitCode: output.exitCode });
}

/**
 * Probe one workspace directory.
 *
 * Uses Git itself so a worktree, a linked worktree, or a workspace that is a
 * subdirectory of a repository all count, and the canonical repository root
 * is known. A non-zero exit means "not a repository"; missing Git is fatal
 * and throws.
 *
 * @param runner - runner from createGitRunner.
 * @param workspacePath - directory owned by the workspace.
 * @param options - cancellation.
 * @returns `{ isGitRepo: true, root }` or `{ isGitRepo: false }`.
 */
export async function probeWorkspace(
  runner: GitRunner,
  workspacePath: string,
  { signal }: Pick<GitCommandOptions, 'signal'> = {},
): Promise<WorkspaceProbe> {
  const output = await runner(['rev-parse', '--is-inside-work-tree', '--show-toplevel'], {
    cwd: workspacePath,
    signal,
  });
  if (output.exitCode !== 0) return { isGitRepo: false };
  const lines = output.stdout.split(/\r?\n/);
  if ((lines[0] ?? '').trim() !== 'true') return { isGitRepo: false };
  const root = lines.slice(1).join('\n').trim() || workspacePath;
  return { isGitRepo: true, root };
}

/**
 * Parse `for-each-ref` output into local branches, remote branches, and tags.
 *
 * The peeled object name is the commit an annotated tag points at, so tags
 * join their commit rather than the tag object. Symbolic refs such as
 * `origin/HEAD` are not branches and are skipped.
 *
 * @param stdout - NUL-separated for-each-ref output.
 * @returns `{ head, branches, remotes, tags }`.
 */
export function parseRefs(stdout: unknown): RefsData {
  const refs: RefsData = { head: null, branches: [], remotes: [], tags: [] };
  for (const line of String(stdout ?? '').split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const fields = line.split('\0');
    if (fields.length < 6) continue;
    const [refname, objectname, peeled, objecttype, symref, head] = fields;
    if (refname === undefined || objectname === undefined || symref === undefined) continue;
    if (symref !== '') continue;
    const current = head.trim() === '*';
    if (refname.startsWith('refs/heads/')) {
      const name = refname.slice('refs/heads/'.length);
      refs.branches.push({ name, hash: objectname, current });
      if (current) refs.head = name;
    } else if (refname.startsWith('refs/remotes/')) {
      refs.remotes.push({ name: refname.slice('refs/remotes/'.length), hash: objectname });
    } else if (refname.startsWith('refs/tags/')) {
      const annotated = objecttype === 'tag';
      refs.tags.push({
        name: refname.slice('refs/tags/'.length),
        hash: annotated && peeled !== '' ? peeled : objectname,
        annotated,
      });
    }
  }
  return refs;
}

/**
 * Parse `git log -z` output (ten NUL-separated fields per commit).
 * @param stdout - output of the format built by LOG_FORMAT.
 * @returns commit records without decorations.
 */
export function parseLog(stdout: unknown): Commit[] {
  const text = String(stdout ?? '');
  if (text === '') return [];
  const fields = text.split('\0');
  if (fields.at(-1) === '') fields.pop();
  const commits: Commit[] = [];
  for (let index = 0; index + LOG_FIELDS <= fields.length; index += LOG_FIELDS) {
    const [
      hash,
      parentsText,
      authorName,
      authorEmail,
      authorAt,
      committerName,
      committerEmail,
      committedAt,
      subject,
      body,
    ] = fields.slice(index, index + LOG_FIELDS);
    commits.push({
      hash,
      parents: parentsText.trim() === '' ? [] : parentsText.trim().split(' '),
      authorName,
      authorEmail,
      authorDate: Number(authorAt) || 0,
      committerName,
      committerEmail,
      commitDate: Number(committedAt) || 0,
      subject,
      body: body.replace(/\s+$/, ''),
    });
  }
  return commits;
}

/**
 * Attach the refs that point at each commit, in branch, remote, tag order.
 * @param commits - parsed commits.
 * @param refs - parsed refs.
 * @param headHash - the commit `HEAD` resolves to; defaults to the current branch's tip.
 * @returns new commit records carrying a `refs` list and the `current` flag for `HEAD`.
 */
export function decorateCommits<T extends { hash: string }>(
  commits: readonly T[],
  refs: RefsData,
  headHash: string | undefined = refs.branches.find((branch) => branch.current)?.hash,
): (T & { refs: CommitRef[]; current?: true })[] {
  const byHash = new Map<string, CommitRef[]>();
  const add = (hash: string, ref: CommitRef): void => {
    const list = byHash.get(hash);
    if (list === undefined) byHash.set(hash, [ref]);
    else list.push(ref);
  };
  for (const branch of refs.branches) {
    add(
      branch.hash,
      branch.current ? { kind: 'branch', name: branch.name, current: true } : { kind: 'branch', name: branch.name },
    );
  }
  for (const remote of refs.remotes) add(remote.hash, { kind: 'remote', name: remote.name });
  for (const tag of refs.tags) add(tag.hash, { kind: 'tag', name: tag.name });
  return commits.map((commit) => ({
    ...commit,
    refs: byHash.get(commit.hash) ?? [],
    ...(commit.hash === headHash ? { current: true } : {}),
  }));
}

/**
 * Read one page of commit history across local branches, remote branches,
 * tags, and HEAD, with the total number of commits in that same scope.
 *
 * Fetching `limit + 1` commits answers `hasMore` directly. On the first page
 * (offset 0), a `rev-list --count` pass over the same revisions supplies
 * `total` so the browser can show how much of the whole history is loaded.
 * Later pages return `total: null` and leave the first page's count in place,
 * so Load more does not repeat the full-history traversal. `offset` is in
 * commits of the same ordering. `--date-order` guarantees that no parent is
 * shown before all of its children, which is what lets the browser half lay
 * out the graph from the loaded page.
 *
 * @param runner - runner from createGitRunner.
 * @param repositoryPath - workspace directory inside the repository.
 * @param options - page offset, page size, and cancellation.
 * @returns `{ refs, commits, hasMore, total }`; `total` is counted only when `offset` is 0.
 */
export async function readRepository(
  runner: GitRunner,
  repositoryPath: string,
  { offset = 0, limit = 300, signal }: { offset?: number; limit?: number; signal?: AbortSignal | undefined } = {},
): Promise<RepositoryPage> {
  const options: GitCommandOptions = { cwd: repositoryPath, signal };
  const [refsOutput, headOutput] = await Promise.all([
    runner(['for-each-ref', `--format=${REFS_FORMAT}`, 'refs/heads', 'refs/remotes', 'refs/tags'], options),
    runner(['rev-parse', '--verify', '--quiet', 'HEAD'], options),
  ]);
  if (refsOutput.exitCode !== 0) throw gitFailure('Could not read the repository references', refsOutput);

  const refs = parseRefs(refsOutput.stdout);
  const headHash = headOutput.exitCode === 0 ? headOutput.stdout.trim() : '';
  const hasHead = headHash !== '';
  const historySelection = ['--branches', '--tags', '--remotes', ...(hasHead ? ['HEAD'] : []), '--'];
  const [logOutput, countOutput] = await Promise.all([
    runner(
      [
        '-c',
        'log.showSignature=false',
        'log',
        '-z',
        '--date-order',
        `--max-count=${limit + 1}`,
        `--skip=${offset}`,
        `--format=${LOG_FORMAT}`,
        ...historySelection,
      ],
      options,
    ),
    offset === 0 ? runner(['rev-list', '--count', ...historySelection], options) : null,
  ]);
  if (logOutput.exitCode !== 0) throw gitFailure('Could not read the commit history', logOutput);
  let total: number | null = null;
  if (countOutput !== null) {
    if (countOutput.exitCode !== 0) throw gitFailure('Could not count the commit history', countOutput);
    const totalText = countOutput.stdout.trim();
    if (!/^(0|[1-9][0-9]*)$/.test(totalText) || !Number.isSafeInteger(Number(totalText))) {
      throw new GitError('Git returned an invalid commit count.', { code: 'git-failed' });
    }
    total = Number(totalText);
  }

  const parsed = parseLog(logOutput.stdout);
  const hasMore = parsed.length > limit;
  const page = hasMore ? parsed.slice(0, limit) : parsed;
  return { refs, commits: decorateCommits(page, refs, headHash), hasMore, total };
}
