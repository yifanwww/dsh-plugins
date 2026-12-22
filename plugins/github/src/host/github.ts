/**
 * Host-side GitHub access and helpers for @dshai/github.
 *
 * Everything here runs in the dsh Host. GitHub requests go through the GitHub
 * CLI (`gh`) on the host, using the sign-in that `gh auth login` stored; the
 * plugin never handles a token. Only repository Issues and Pull requests are
 * read, so the signed-in account's token needs read-only access to those two
 * kinds (and GitHub's mandatory Metadata read) and no other repository
 * permissions.
 */

import { homedir } from 'node:os';

import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';

/** GitHub host every request targets. */
export const GH_HOST = 'github.com';
/** GitHub CLI executable looked up on the Host. */
export const GH_COMMAND = 'gh';
/** Deadline in milliseconds for one GitHub CLI invocation. */
export const GH_TIMEOUT_MS = 30000;
/** Maximum captured bytes of one GitHub CLI output stream. */
export const GH_MAX_OUTPUT_BYTES = 8 * 1024 * 1024;
const GH_STDERR_BYTES = 256 * 1024;
const GH_GRACE_MS = 2000;
const GH_ENV = Object.freeze({
  GH_PROMPT_DISABLED: '1',
  GH_NO_UPDATE_NOTIFIER: '1',
  GH_PAGER: '',
  NO_COLOR: '1',
  CLICOLOR: '0',
});
const HTTP_STATUS = /\(HTTP (\d{3})\)/;
export const MAX_REPOSITORIES = 20;
export const ITEM_PAGE_SIZE = 100;

const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const STATES = new Set(['open', 'closed', 'all']);

export type ItemKind = 'issue' | 'pull';
export type ItemState = 'open' | 'closed' | 'merged';
export type ListState = 'open' | 'closed' | 'all';

export interface GitHubLabel {
  name: string;
  color?: string;
}

export interface ItemSummary {
  key: string;
  repo: string;
  number: number;
  kind: ItemKind;
  state: ItemState;
  draft: boolean;
  title: string;
  author: string;
  labels: GitHubLabel[];
  assignees: string[];
  comments: number;
  updatedAt: string | null;
  createdAt: string | null;
  url: string | null;
  needsMe: string[];
}

export interface DetailIssue extends ItemSummary {
  closedAt: string | null;
  body: string;
  bodyHtml: string | null;
}

export interface PullDetail {
  draft: boolean;
  merged: boolean;
  mergeableState: string | null;
  baseRef: string | null;
  headRef: string | null;
  commits: number | null;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  requestedReviewers: string[];
}

export interface GitHubComment {
  id?: number | string;
  author: string;
  createdAt: string | null;
  updatedAt: string | null;
  body: string;
  bodyHtml: string | null;
  url: string | null;
}

export interface ApiProblem {
  repo?: string;
  code: string;
  message: string;
  status?: number;
  resetAt?: string;
  invalid?: string[];
}

export interface DetailData {
  issue: DetailIssue;
  pull: PullDetail | null;
  comments: GitHubComment[];
  commentsTotal: number;
  commentsLoaded: boolean;
  commentsTruncated: boolean;
  warnings: ApiProblem[];
}

export interface FetchItemsResult {
  items: ItemSummary[];
  errors: ApiProblem[];
  warnings: ApiProblem[];
  truncated: boolean;
}

export interface GitHubViewer {
  login: string;
}

export interface GhRunOutput {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type GhRunner = (args: readonly string[], signal?: AbortSignal, input?: string) => Promise<GhRunOutput>;

export interface GhRunnerOptions {
  ghCommand?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export interface GitHubRequestOptions {
  accept?: string;
}

export interface GitHubClient {
  request(path: string, options?: GitHubRequestOptions): Promise<unknown>;
}

export interface RepositoryParseResult {
  repositories: string[];
  invalid: string[];
  tooMany: boolean;
}

type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

interface GitHubErrorOptions {
  code?: string;
  status?: number;
  resetAt?: string;
  invalid?: string[];
}

interface RawUser {
  login?: unknown;
}

interface RawIssue {
  number: number;
  state?: unknown;
  title?: unknown;
  user?: RawUser | null;
  labels?: unknown;
  assignees?: unknown;
  comments?: unknown;
  updated_at?: unknown;
  created_at?: unknown;
  html_url?: unknown;
  pull_request?: { merged_at?: unknown; html_url?: unknown } | null;
  closed_at?: unknown;
  body?: unknown;
  body_html?: unknown;
}

interface RawPull {
  number?: number;
  draft?: unknown;
  merged?: unknown;
  merged_at?: unknown;
  mergeable_state?: unknown;
  base?: { ref?: unknown } | null;
  head?: { ref?: unknown } | null;
  commits?: unknown;
  additions?: unknown;
  deletions?: unknown;
  changed_files?: unknown;
  requested_reviewers?: unknown;
}

interface RawComment {
  id?: number | string;
  user?: RawUser | null;
  created_at?: unknown;
  updated_at?: unknown;
  body?: unknown;
  body_html?: unknown;
  html_url?: unknown;
}

/** An error with a code the browser half maps to localized copy. */
export class GitHubError extends Error {
  declare readonly code: string;
  declare readonly status: number | undefined;
  declare readonly resetAt: string | undefined;
  declare readonly invalid: string[] | undefined;

  /**
   * @param message - Diagnostic text; never includes a token.
   * @param options - Machine-readable code, upstream status, and extra fields.
   */
  constructor(message: string, { code = 'github-error', status, resetAt, invalid }: GitHubErrorOptions = {}) {
    super(message);
    this.name = 'GitHubError';
    this.code = code;
    this.status = status;
    this.resetAt = resetAt;
    this.invalid = invalid;
  }
}

/**
 * Convert an error to the JSON-safe object the routes return.
 * @param error - any thrown value.
 * @returns the public `{ code, message }` shape.
 */
export function publicError(error: unknown): ApiProblem {
  if (!(error instanceof GitHubError)) {
    return { code: 'internal', message: 'Unexpected github plugin error.' };
  }
  const shape: ApiProblem = { code: error.code, message: error.message };
  if (error.status !== undefined) shape.status = error.status;
  if (error.resetAt !== undefined) shape.resetAt = error.resetAt;
  if (error.invalid !== undefined) shape.invalid = error.invalid;
  return shape;
}

/**
 * Normalize one repository reference to `owner/name`.
 *
 * Accepts `owner/name`, an HTTPS github.com URL, an SSH `git@github.com:`
 * reference, and an optional `.git` suffix. Other hosts and deeper URLs are
 * rejected instead of guessing which repository they mean.
 *
 * @param value - user or stored value to normalize.
 * @returns the normalized repository, or undefined when unusable.
 */
export function normalizeRepository(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  let candidate = value.trim();
  if (candidate === '') return undefined;
  if (/^(?:www\.)?github\.com\//i.test(candidate)) candidate = `https://${candidate}`;

  if (/^https?:\/\//i.test(candidate)) {
    let url;
    try {
      url = new URL(candidate);
    } catch {
      return undefined;
    }
    if (url.hostname.toLowerCase() !== 'github.com') return undefined;
    const segments = url.pathname
      .replace(/^\/+|\/+$/g, '')
      .split('/')
      .filter(Boolean);
    if (segments.length !== 2) return undefined;
    candidate = `${segments[0]}/${segments[1].replace(/\.git$/i, '')}`;
  } else if (/^git@github\.com:/i.test(candidate)) {
    candidate = candidate
      .slice('git@github.com:'.length)
      .replace(/\/+$/, '')
      .replace(/\.git$/i, '');
  } else {
    candidate = candidate.replace(/\/+$/, '').replace(/\.git$/i, '');
  }

  if (!REPOSITORY_PATTERN.test(candidate)) return undefined;
  const [owner, name] = candidate.split('/');
  if (owner === '.' || owner === '..' || name === '.' || name === '..') return undefined;
  return `${owner}/${name}`;
}

/**
 * Parse a settings value into a deduplicated repository list.
 *
 * A string is split on whitespace, commas, and semicolons, so one text field
 * can hold one repository per line. An array is treated as already split.
 *
 * @param input - settings text or stored array.
 * @returns kept repositories, rejected entries, and whether the cap was exceeded.
 */
export function parseRepositories(input: unknown): RepositoryParseResult {
  const raw = Array.isArray(input) ? input.map((item) => String(item)) : String(input ?? '').split(/[\s,;]+/);
  const repositories = [];
  const invalid = [];
  const seen = new Set();
  for (const entry of raw) {
    const text = entry.trim();
    if (text === '') continue;
    const normalized = normalizeRepository(text);
    if (normalized === undefined) {
      invalid.push(text);
      continue;
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    repositories.push(normalized);
  }
  return {
    repositories: repositories.slice(0, MAX_REPOSITORIES),
    invalid,
    tooMany: repositories.length > MAX_REPOSITORIES,
  };
}

/**
 * Validate the list body's state value.
 * @param state - requested state filter.
 */
export function assertState(state: unknown): asserts state is ListState {
  if (typeof state !== 'string' || !STATES.has(state)) {
    throw new GitHubError('The state filter must be open, closed, or all.', { code: 'invalid-state' });
  }
}

function diagnosticLines(text: unknown): string[] {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*gh:\s*/i, '').trim())
    .filter((line) => line !== '');
}

/**
 * First diagnostic line a failed GitHub CLI run printed.
 * @param output - exit code and output of one run.
 * @returns the line, or undefined when the run printed none.
 */
export function firstGhDiagnostic(output: Partial<GhRunOutput> | null | undefined): string | undefined {
  const stderr = diagnosticLines(output?.stderr);
  return (stderr.length > 0 ? stderr : diagnosticLines(output?.stdout))[0];
}

function ghFailure(output: GhRunOutput): GitHubError {
  const stderr = diagnosticLines(output.stderr);
  const lines = stderr.length > 0 ? stderr : diagnosticLines(output.stdout);
  const message = lines.at(-1) ?? `The GitHub CLI exited with status ${output.exitCode}.`;
  const text = lines.join('\n');
  const statusText = HTTP_STATUS.exec(output.stderr)?.[1] ?? HTTP_STATUS.exec(output.stdout)?.[1];
  const status = statusText === undefined ? undefined : Number(statusText);
  const code =
    /rate limit/i.test(text) || status === 429
      ? 'rate-limited'
      : status === 401 || /bad credentials|not logged in|gh auth login|authentication/i.test(text)
        ? 'gh-unauthenticated'
        : status === 403
          ? 'forbidden'
          : status === 404
            ? 'not-found'
            : 'github-error';
  return new GitHubError(message, { code, status });
}

function errorCode(error: unknown): unknown {
  return (error as { readonly code?: unknown } | null | undefined)?.code;
}

/**
 * Build a runner for the GitHub CLI on the Host.
 *
 * The DSH subprocess service starts the child from a scrubbed environment, so
 * `GH_TOKEN`, `GITHUB_TOKEN`, and the other secrets in the Host environment
 * never reach it; `gh` authenticates from its own credential store. Prompts,
 * update notices, pagers, and colors are disabled, and the child runs from
 * the user's home directory so a checkout's remotes cannot choose a
 * repository.
 *
 * @param subprocess - DSH subprocess service.
 * @param options - executable and limits.
 * @returns a runner for literal `gh` arguments.
 */
export function createGhRunner(
  subprocess: SubprocessLike | null | undefined,
  { ghCommand = GH_COMMAND, timeoutMs = GH_TIMEOUT_MS, maxOutputBytes = GH_MAX_OUTPUT_BYTES }: GhRunnerOptions = {},
): GhRunner {
  if (
    subprocess === undefined ||
    subprocess === null ||
    typeof subprocess.resolveExecutable !== 'function' ||
    typeof subprocess.spawn !== 'function'
  ) {
    throw new GitHubError('The DSH subprocess service is unavailable.', { code: 'gh-unavailable' });
  }

  return async (args, signal, input) => {
    let executable;
    try {
      executable = await subprocess.resolveExecutable(ghCommand);
    } catch (error) {
      if (errorCode(error) === 'SUBPROCESS_EXECUTABLE_NOT_FOUND' || errorCode(error) === 'ENOENT') {
        throw new GitHubError(`The GitHub CLI (${ghCommand}) is not installed or is not on PATH.`, {
          code: 'gh-missing',
        });
      }
      throw new GitHubError(`The GitHub CLI (${ghCommand}) could not be resolved.`, { code: 'gh-unavailable' });
    }
    if (signal?.aborted) throw new GitHubError('The request was cancelled.', { code: 'cancelled' });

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
      controller.abort(new GitHubError('The GitHub CLI did not finish in time.', { code: 'gh-timeout' }));
    }, timeoutMs);

    try {
      let handle;
      try {
        handle = subprocess.spawn({
          argv: [executable, ...args],
          cwd: homedir(),
          stdio: {
            stdin: input === undefined ? 'ignore' : { data: input },
            stdout: { maxBytes: maxOutputBytes },
            stderr: { maxBytes: GH_STDERR_BYTES },
          },
          graceMs: GH_GRACE_MS,
          env: GH_ENV,
          signal: controller.signal,
        });
      } catch (error) {
        if (cancelled) throw new GitHubError('The request was cancelled.', { code: 'cancelled' });
        if (timedOut) throw new GitHubError('The GitHub CLI did not finish in time.', { code: 'gh-timeout' });
        if (errorCode(error) === 'ENOENT' || errorCode(error) === 'SUBPROCESS_EXECUTABLE_NOT_FOUND') {
          throw new GitHubError(`The GitHub CLI (${ghCommand}) is not installed or is not on PATH.`, {
            code: 'gh-missing',
          });
        }
        throw new GitHubError('The GitHub CLI could not be started.', { code: 'gh-unavailable' });
      }

      let outcome;
      try {
        outcome = await handle.done;
      } catch (error) {
        if (cancelled) throw new GitHubError('The request was cancelled.', { code: 'cancelled' });
        if (timedOut) throw new GitHubError('The GitHub CLI did not finish in time.', { code: 'gh-timeout' });
        if (errorCode(error) === 'ENOENT' || errorCode(error) === 'SUBPROCESS_EXECUTABLE_NOT_FOUND') {
          throw new GitHubError(`The GitHub CLI (${ghCommand}) is not installed or is not on PATH.`, {
            code: 'gh-missing',
          });
        }
        throw new GitHubError('The GitHub CLI could not be started.', { code: 'gh-unavailable' });
      }
      if (cancelled) throw new GitHubError('The request was cancelled.', { code: 'cancelled' });
      if (timedOut) throw new GitHubError('The GitHub CLI did not finish in time.', { code: 'gh-timeout' });

      const stdout = handle.collected?.stdout?.readFrom(0);
      const stderr = handle.collected?.stderr?.readFrom(0);
      if (stdout?.lossy === true || stderr?.lossy === true) {
        throw new GitHubError('The GitHub CLI output exceeded the limit.', { code: 'gh-output-too-large' });
      }
      if (outcome?.exitCode === null || outcome?.exitCode === undefined) {
        throw new GitHubError('The GitHub CLI was terminated.', { code: 'gh-unavailable' });
      }
      return { exitCode: outcome.exitCode, stdout: stdout?.text ?? '', stderr: stderr?.text ?? '' };
    } finally {
      clearTimeout(timer);
      if (signal !== undefined) signal.removeEventListener('abort', onAbort);
    }
  };
}

/**
 * Create the small GitHub client all reads share.
 * @param runner - runner from createGhRunner.
 * @param options - the caller's cancellation signal.
 * @returns an object with one `request(path, { accept })` method.
 */
export function createGitHubClient(
  runner: GhRunner | undefined,
  { signal }: { signal?: AbortSignal | undefined } = {},
): GitHubClient {
  if (typeof runner !== 'function') {
    throw new GitHubError('The GitHub CLI is unavailable.', { code: 'gh-unavailable' });
  }
  const run = runner;

  async function request(
    path: string,
    { accept = 'application/vnd.github+json' }: GitHubRequestOptions = {},
  ): Promise<unknown> {
    if (typeof path !== 'string' || path === '') {
      throw new GitHubError('The GitHub API path is invalid.', { code: 'invalid-request' });
    }
    const args = ['api', '--hostname', GH_HOST];
    if (typeof accept === 'string' && accept !== '') args.push('-H', `Accept: ${accept}`);
    args.push(path.replace(/^\/+/, ''));

    let output: GhRunOutput;
    try {
      output = await run(args, signal);
    } catch (error) {
      if (error instanceof GitHubError) throw error;
      throw new GitHubError('The GitHub CLI could not be started.', { code: 'gh-unavailable' });
    }
    if (output.exitCode !== 0) throw ghFailure(output);
    try {
      return JSON.parse(output.stdout);
    } catch {
      throw new GitHubError('GitHub returned a response that was not JSON.', { code: 'github-error' });
    }
  }

  return { request };
}

const FATAL_READ_CODES = new Set([
  'gh-missing',
  'gh-unavailable',
  'gh-unauthenticated',
  'gh-timeout',
  'gh-output-too-large',
  'rate-limited',
  'cancelled',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Read the signed-in user's login, when GitHub reports it.
 * @param client - a createGitHubClient result.
 * @returns `{ login }`, or undefined for non-fatal failures.
 */
export async function fetchViewer(client: GitHubClient): Promise<GitHubViewer | undefined> {
  try {
    const user = await client.request('/user');
    return isRecord(user) && typeof user.login === 'string' && user.login !== '' ? { login: user.login } : undefined;
  } catch (error) {
    if (error instanceof GitHubError && FATAL_READ_CODES.has(error.code)) throw error;
    return undefined;
  }
}

function loginList(value: unknown): string[] {
  return Array.isArray(value)
    ? value
        .map((entry) => (isRecord(entry) ? entry.login : undefined))
        .filter((login): login is string => typeof login === 'string' && login !== '')
    : [];
}

function mapLabels(value: unknown): GitHubLabel[] {
  if (!Array.isArray(value)) return [];
  const labels: GitHubLabel[] = [];
  for (const label of value) {
    if (typeof label === 'string') {
      labels.push({ name: label });
    } else if (isRecord(label) && typeof label.name === 'string') {
      labels.push(typeof label.color === 'string' ? { name: label.name, color: label.color } : { name: label.name });
    }
  }
  return labels;
}

interface IssueSummaryOptions {
  pull?: RawPull | null | undefined;
  viewerLogin?: string | undefined;
}

function mapIssueSummary(issue: RawIssue, repo: string, { pull, viewerLogin }: IssueSummaryOptions = {}): ItemSummary {
  const isPull = Boolean(issue.pull_request) || pull !== undefined;
  const requestedReviewers = loginList(pull?.requested_reviewers);
  const assignees = loginList(issue.assignees);
  const mergedAt = pull?.merged_at ?? issue.pull_request?.merged_at;
  const viewer = typeof viewerLogin === 'string' ? viewerLogin.toLowerCase() : undefined;
  const reasons: string[] = [];
  if (viewer !== undefined) {
    if (assignees.some((login) => login.toLowerCase() === viewer)) reasons.push('assigned');
    if (requestedReviewers.some((login) => login.toLowerCase() === viewer)) reasons.push('review');
  }
  return {
    key: `${repo}#${issue.number}`,
    repo,
    number: issue.number,
    kind: isPull ? 'pull' : 'issue',
    state: issue.state === 'closed' ? (mergedAt ? 'merged' : 'closed') : 'open',
    draft: Boolean(pull?.draft),
    title: typeof issue.title === 'string' ? issue.title : '',
    author: typeof issue.user?.login === 'string' ? issue.user.login : 'ghost',
    labels: mapLabels(issue.labels),
    assignees,
    comments: typeof issue.comments === 'number' && Number.isFinite(issue.comments) ? issue.comments : 0,
    updatedAt: typeof issue.updated_at === 'string' ? issue.updated_at : null,
    createdAt: typeof issue.created_at === 'string' ? issue.created_at : null,
    url: typeof issue.html_url === 'string' ? issue.html_url : null,
    needsMe: reasons,
  };
}

function repoPath(repo: string): string {
  return repo
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

const REPOSITORY_CONCURRENCY = 4;

function isFatalReadError(error: unknown): error is GitHubError {
  return error instanceof GitHubError && FATAL_READ_CODES.has(error.code);
}

async function mapWithConcurrency<T, R>(
  values: readonly T[],
  limit: number,
  worker: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(values.length);
  let next = 0;
  const run = async () => {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await worker(values[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, run));
  return results;
}

/**
 * List issues and pull requests across repositories.
 *
 * Repositories are read at most four at a time. A repository that fails is
 * reported in `errors` and does not hide the other repositories. A failed Pull
 * requests metadata read is only a warning: the issues list already includes
 * pull requests, so the rows remain visible, but `needsMe` review requests may
 * be incomplete for that repository. An authentication or rate-limit failure
 * aborts the whole read, because every later request would fail the same way.
 *
 * @param client - GitHub REST client.
 * @param repositories - normalized repositories.
 * @param state - open, closed, or all.
 * @param viewer - `{ login }` from fetchViewer, when available.
 * @returns flattened items, per-repository errors, warnings, and truncation.
 */
export async function fetchItems(
  client: GitHubClient,
  repositories: readonly string[],
  state: unknown,
  viewer?: GitHubViewer,
): Promise<FetchItemsResult> {
  assertState(state);
  const viewerLogin = viewer?.login;
  let fatalError: GitHubError | undefined;

  const reports = await mapWithConcurrency<string, FetchItemsResult>(
    repositories,
    REPOSITORY_CONCURRENCY,
    async (repo) => {
      if (fatalError !== undefined) return { items: [], errors: [], warnings: [], truncated: false };
      try {
        const issuesResponse = await client.request(
          `/repos/${repoPath(repo)}/issues?state=${state}&per_page=${ITEM_PAGE_SIZE}&sort=updated&direction=desc`,
        );
        if (!Array.isArray(issuesResponse)) {
          throw new GitHubError('GitHub returned an unexpected issues list.', { code: 'github-error' });
        }
        const issues = issuesResponse as RawIssue[];

        let pulls: RawPull[] = [];
        const repoWarnings: ApiProblem[] = [];
        if (issues.some((issue) => issue?.pull_request !== undefined) && fatalError === undefined) {
          try {
            const response = await client.request(
              `/repos/${repoPath(repo)}/pulls?state=${state}&per_page=${ITEM_PAGE_SIZE}&sort=updated&direction=desc`,
            );
            if (Array.isArray(response)) pulls = response as RawPull[];
          } catch (error) {
            if (isFatalReadError(error)) {
              fatalError = error;
              return { items: [], errors: [], warnings: [], truncated: false };
            }
            repoWarnings.push({ repo, ...publicError(error) });
          }
        }

        const pullByNumber = new Map(pulls.map((pull) => [pull?.number, pull]));
        const repoItems: ItemSummary[] = [];
        for (const issue of issues) {
          if (issue === null || typeof issue !== 'object') continue;
          repoItems.push(
            mapIssueSummary(issue as RawIssue, repo, { pull: pullByNumber.get(issue.number), viewerLogin }),
          );
        }
        return {
          items: repoItems,
          errors: [],
          warnings: repoWarnings,
          truncated: issues.length >= ITEM_PAGE_SIZE || pulls.length >= ITEM_PAGE_SIZE,
        };
      } catch (error) {
        if (isFatalReadError(error)) {
          fatalError = error;
          return { items: [], errors: [], warnings: [], truncated: false };
        }
        return { items: [], errors: [{ repo, ...publicError(error) }], warnings: [], truncated: false };
      }
    },
  );

  if (fatalError !== undefined) throw fatalError;

  const items: ItemSummary[] = [];
  const errors: ApiProblem[] = [];
  const warnings: ApiProblem[] = [];
  let truncated = false;
  for (const report of reports) {
    items.push(...report.items);
    errors.push(...report.errors);
    warnings.push(...report.warnings);
    if (report.truncated) truncated = true;
  }

  items.sort((left, right) => {
    const leftTime = Date.parse(left.updatedAt ?? '');
    const rightTime = Date.parse(right.updatedAt ?? '');
    if (!Number.isFinite(leftTime) && !Number.isFinite(rightTime)) return 0;
    if (!Number.isFinite(leftTime)) return 1;
    if (!Number.isFinite(rightTime)) return -1;
    return rightTime - leftTime;
  });
  return { items, errors, warnings, truncated };
}

function mapComment(comment: RawComment | null | undefined): GitHubComment {
  return {
    id: comment?.id,
    author: typeof comment?.user?.login === 'string' ? comment.user.login : 'ghost',
    createdAt: typeof comment?.created_at === 'string' ? comment.created_at : null,
    updatedAt: typeof comment?.updated_at === 'string' ? comment.updated_at : null,
    body: typeof comment?.body === 'string' ? comment.body : '',
    bodyHtml: typeof comment?.body_html === 'string' ? comment.body_html : null,
    url: typeof comment?.html_url === 'string' ? comment.html_url : null,
  };
}

function mapPull(pull: RawPull | null | undefined): PullDetail | null {
  if (pull === null || typeof pull !== 'object') return null;
  return {
    draft: Boolean(pull.draft),
    merged: pull.merged === true || typeof pull.merged_at === 'string',
    mergeableState: typeof pull.mergeable_state === 'string' ? pull.mergeable_state : null,
    baseRef: typeof pull.base?.ref === 'string' ? pull.base.ref : null,
    headRef: typeof pull.head?.ref === 'string' ? pull.head.ref : null,
    commits: finiteOrNull(pull.commits),
    additions: finiteOrNull(pull.additions),
    deletions: finiteOrNull(pull.deletions),
    changedFiles: finiteOrNull(pull.changed_files),
    requestedReviewers: loginList(pull.requested_reviewers),
  };
}

/**
 * Read one issue or pull request with its comments and pull-request facts.
 * Comments and pull-request metadata are best-effort: a failure there is a
 * warning while the issue itself still renders.
 *
 * @param client - GitHub REST client.
 * @param repo - normalized repository (also verified by the route).
 * @param number - issue or pull request number.
 * @returns the detail payload.
 */
export async function fetchItemDetail(client: GitHubClient, repo: string, number: number): Promise<DetailData> {
  const issueResponse = await client.request(`/repos/${repoPath(repo)}/issues/${number}`, {
    accept: 'application/vnd.github.html+json',
  });
  if (issueResponse === null || typeof issueResponse !== 'object') {
    throw new GitHubError('GitHub returned an unexpected issue.', { code: 'github-error' });
  }
  const issue = issueResponse as RawIssue;

  const isPull = Boolean(issue.pull_request);
  const [commentsResult, pullResult] = await Promise.allSettled([
    client.request(`/repos/${repoPath(repo)}/issues/${number}/comments?per_page=${ITEM_PAGE_SIZE}`, {
      accept: 'application/vnd.github.html+json',
    }),
    isPull ? client.request(`/repos/${repoPath(repo)}/pulls/${number}`) : Promise.resolve(null),
  ]);

  const warnings: ApiProblem[] = [];
  let comments: GitHubComment[] = [];
  if (commentsResult.status === 'fulfilled') {
    if (Array.isArray(commentsResult.value)) {
      comments = (commentsResult.value as (RawComment | null | undefined)[]).map(mapComment);
    } else {
      warnings.push(
        publicError(new GitHubError('GitHub returned an unexpected comments list.', { code: 'github-error' })),
      );
    }
  } else {
    warnings.push(publicError(commentsResult.reason));
  }

  let pull: PullDetail | null = null;
  if (isPull) {
    if (pullResult.status === 'fulfilled' && pullResult.value !== null) {
      pull = mapPull(pullResult.value as RawPull);
    } else if (pullResult.status === 'rejected') {
      warnings.push(publicError(pullResult.reason));
    }
  }

  const summary = mapIssueSummary(issue, repo, {
    pull: isPull ? (pullResult.status === 'fulfilled' ? (pullResult.value as RawPull | null) : null) : undefined,
  });
  const commentsTotal =
    typeof issue.comments === 'number' && Number.isFinite(issue.comments) ? issue.comments : comments.length;
  return {
    issue: {
      ...summary,
      closedAt: typeof issue.closed_at === 'string' ? issue.closed_at : null,
      body: typeof issue.body === 'string' ? issue.body : '',
      bodyHtml: typeof issue.body_html === 'string' ? issue.body_html : null,
    },
    pull,
    comments,
    commentsTotal,
    commentsLoaded: commentsResult.status === 'fulfilled',
    commentsTruncated:
      commentsResult.status === 'fulfilled' && comments.length >= ITEM_PAGE_SIZE && commentsTotal > comments.length,
    warnings,
  };
}
