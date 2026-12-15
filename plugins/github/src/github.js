/**
 * Host-side GitHub REST access and helpers for dsh-plugin-github.
 *
 * Everything here runs in the dsh Host. The browser half never sees the token:
 * it calls the plugin's authenticated routes, and those routes use these
 * functions. Only repository Issues and Pull requests are read, so a
 * fine-grained token needs read-only access to those two kinds (and GitHub's
 * mandatory Metadata read) and no other repository permissions.
 */

export const API_ROOT = 'https://api.github.com';
export const MAX_REPOSITORIES = 20;
export const ITEM_PAGE_SIZE = 100;

/** The credential record that holds the token. Its scope is the registered plugin name. */
export const TOKEN_RECORD_KEY = 'github/token';

const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const STATES = new Set(['open', 'closed', 'all']);

/** An error with a code the browser half maps to localized copy. */
export class GitHubError extends Error {
  /**
   * @param message - Diagnostic text; never includes a token.
   * @param options - Machine-readable code, upstream status, and extra fields.
   */
  constructor(message, { code = 'github-error', status, resetAt, invalid } = {}) {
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
export function publicError(error) {
  if (!(error instanceof GitHubError)) {
    return { code: 'internal', message: 'Unexpected github plugin error.' };
  }
  const shape = { code: error.code, message: error.message };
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
export function normalizeRepository(value) {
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
export function parseRepositories(input) {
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
 * Read the token out of a stored credential record.
 * @param record - value returned by `credentials.readRecord`.
 * @returns the token, or undefined when the record holds none.
 */
export function tokenFromRecord(record) {
  return record?.kind === 'api-key' && typeof record.key === 'string' && record.key.trim() !== ''
    ? record.key.trim()
    : undefined;
}

/**
 * Find a token in the host environment, in the order the plugin prefers.
 * @param env - environment object; defaults to `process.env`.
 * @returns the token and the variable name it came from.
 */
export function environmentToken(env = process.env) {
  for (const name of ['GITHUB_TOKEN', 'GH_TOKEN']) {
    const value = env?.[name];
    if (typeof value === 'string' && value.trim() !== '') return { token: value.trim(), source: name };
  }
  return undefined;
}

/**
 * Accept a single-line printable token, or return undefined when unusable.
 * @param value - candidate token.
 * @returns the trimmed token.
 */
export function validateToken(value) {
  if (typeof value !== 'string') return undefined;
  const token = value.trim();
  if (token === '' || token.length > 1024 || /\s/.test(token) || /[^\x21-\x7E]/.test(token)) return undefined;
  return token;
}

/**
 * Validate the list body's state value.
 * @param state - requested state filter.
 */
export function assertState(state) {
  if (typeof state !== 'string' || !STATES.has(state)) {
    throw new GitHubError('The state filter must be open, closed, or all.', { code: 'invalid-state' });
  }
}

function classifyRateLimit(status, headers, message) {
  const remaining = headers?.get?.('x-ratelimit-remaining');
  const reset = headers?.get?.('x-ratelimit-reset');
  const retryAfter = headers?.get?.('retry-after');
  const retryAfterSeconds =
    typeof retryAfter === 'string' && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter.trim()) : undefined;
  const rateLimited =
    status === 429 ||
    remaining === '0' ||
    retryAfterSeconds !== undefined ||
    /rate limit/i.test(typeof message === 'string' ? message : '');
  if (!rateLimited) return undefined;

  if (retryAfterSeconds !== undefined && retryAfterSeconds > 0) {
    return { resetAt: new Date(Date.now() + retryAfterSeconds * 1000).toISOString() };
  }
  if (remaining === '0' && typeof reset === 'string') {
    const seconds = Number(reset);
    if (Number.isFinite(seconds) && seconds > 0) {
      return { resetAt: new Date(seconds * 1000).toISOString() };
    }
  }
  return {};
}

function linkedSignal(signal) {
  const timeout = AbortSignal.timeout(20000);
  if (signal === undefined) return timeout;
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([signal, timeout]);
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  else signal.addEventListener('abort', abort, { once: true });
  timeout.addEventListener('abort', abort, { once: true });
  return controller.signal;
}

/**
 * Create the small REST client all reads share.
 * @param token - GitHub token used as a Bearer credential.
 * @param options - injectable fetch and the caller's cancellation signal.
 * @returns an object with one `request(path, { accept })` method.
 */
export function createGitHubClient(token, { fetchImpl = globalThis.fetch, signal } = {}) {
  const usable = validateToken(token);
  if (usable === undefined) {
    throw new GitHubError('No valid GitHub token is configured.', { code: 'token-missing' });
  }
  if (typeof fetchImpl !== 'function') {
    throw new GitHubError('Network fetch is unavailable in this host.', { code: 'network' });
  }

  async function request(path, { accept = 'application/vnd.github+json' } = {}) {
    let response;
    try {
      response = await fetchImpl(`${API_ROOT}${path}`, {
        method: 'GET',
        headers: {
          accept,
          authorization: `Bearer ${usable}`,
          'user-agent': 'dsh-plugin-github',
          'x-github-api-version': '2022-11-28',
        },
        signal: linkedSignal(signal),
      });
    } catch (error) {
      if (signal?.aborted) {
        throw new GitHubError('The request was cancelled.', { code: 'cancelled' });
      }
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        throw new GitHubError('GitHub did not answer in time.', { code: 'timeout' });
      }
      throw new GitHubError('Could not reach GitHub.', { code: 'network' });
    }

    if (!response.ok) {
      let body;
      try {
        body = await response.json();
      } catch {
        body = undefined;
      }
      const message =
        typeof body?.message === 'string' && body.message.trim() !== ''
          ? body.message.trim().slice(0, 500)
          : `GitHub returned HTTP ${response.status}.`;
      const limit = classifyRateLimit(response.status, response.headers, message);
      const code =
        response.status === 401
          ? 'token-unauthenticated'
          : limit !== undefined
            ? 'rate-limited'
            : response.status === 403
              ? 'forbidden'
              : response.status === 404
                ? 'not-found'
                : 'github-error';
      const resetAt = limit?.resetAt;
      throw new GitHubError(message, { code, status: response.status, resetAt });
    }

    if (response.status === 204) return null;
    try {
      return await response.json();
    } catch {
      throw new GitHubError('GitHub returned a response that was not JSON.', {
        code: 'github-error',
        status: response.status,
      });
    }
  }

  return { request };
}

/**
 * Read the signed-in user's login, when GitHub reports it.
 * @param client - a createGitHubClient result.
 * @returns `{ login }`, or undefined for non-fatal failures.
 */
export async function fetchViewer(client) {
  try {
    const user = await client.request('/user');
    return typeof user?.login === 'string' && user.login !== '' ? { login: user.login } : undefined;
  } catch (error) {
    if (
      error instanceof GitHubError &&
      ['token-unauthenticated', 'rate-limited', 'network', 'timeout'].includes(error.code)
    ) {
      throw error;
    }
    return undefined;
  }
}

function loginList(value) {
  return Array.isArray(value)
    ? value.map((entry) => entry?.login).filter((login) => typeof login === 'string' && login !== '')
    : [];
}

function mapLabels(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((label) => {
      if (typeof label === 'string') return { name: label };
      if (label !== null && typeof label === 'object' && typeof label.name === 'string') {
        return typeof label.color === 'string' ? { name: label.name, color: label.color } : { name: label.name };
      }
      return undefined;
    })
    .filter(Boolean);
}

function mapIssueSummary(issue, repo, { pull, viewerLogin } = {}) {
  const isPull = Boolean(issue.pull_request) || pull !== undefined;
  const requestedReviewers = loginList(pull?.requested_reviewers);
  const assignees = loginList(issue.assignees);
  const mergedAt = pull?.merged_at ?? issue.pull_request?.merged_at;
  const viewer = typeof viewerLogin === 'string' ? viewerLogin.toLowerCase() : undefined;
  const reasons = [];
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
    comments: Number.isFinite(issue.comments) ? issue.comments : 0,
    updatedAt: typeof issue.updated_at === 'string' ? issue.updated_at : null,
    createdAt: typeof issue.created_at === 'string' ? issue.created_at : null,
    url: typeof issue.html_url === 'string' ? issue.html_url : null,
    needsMe: reasons,
  };
}

function repoPath(repo) {
  return repo
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

const REPOSITORY_CONCURRENCY = 4;
const FATAL_READ_CODES = new Set(['token-unauthenticated', 'rate-limited']);

function isFatalReadError(error) {
  return error instanceof GitHubError && FATAL_READ_CODES.has(error.code);
}

async function mapWithConcurrency(values, limit, worker) {
  const results = new Array(values.length);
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
export async function fetchItems(client, repositories, state, viewer) {
  assertState(state);
  const viewerLogin = viewer?.login;
  let fatalError;

  const reports = await mapWithConcurrency(repositories, REPOSITORY_CONCURRENCY, async (repo) => {
    if (fatalError !== undefined) return { items: [], errors: [], warnings: [], truncated: false };
    try {
      const issues = await client.request(
        `/repos/${repoPath(repo)}/issues?state=${state}&per_page=${ITEM_PAGE_SIZE}&sort=updated&direction=desc`,
      );
      if (!Array.isArray(issues)) {
        throw new GitHubError('GitHub returned an unexpected issues list.', { code: 'github-error' });
      }

      let pulls = [];
      const repoWarnings = [];
      if (issues.some((issue) => issue?.pull_request !== undefined) && fatalError === undefined) {
        try {
          const response = await client.request(
            `/repos/${repoPath(repo)}/pulls?state=${state}&per_page=${ITEM_PAGE_SIZE}&sort=updated&direction=desc`,
          );
          if (Array.isArray(response)) pulls = response;
        } catch (error) {
          if (isFatalReadError(error)) {
            fatalError = error;
            return { items: [], errors: [], warnings: [], truncated: false };
          }
          repoWarnings.push({ repo, ...publicError(error) });
        }
      }

      const pullByNumber = new Map(pulls.map((pull) => [pull?.number, pull]));
      const repoItems = [];
      for (const issue of issues) {
        if (issue === null || typeof issue !== 'object') continue;
        repoItems.push(mapIssueSummary(issue, repo, { pull: pullByNumber.get(issue.number), viewerLogin }));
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
  });

  if (fatalError !== undefined) throw fatalError;

  const items = [];
  const errors = [];
  const warnings = [];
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

function mapComment(comment) {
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

function mapPull(pull) {
  if (pull === null || typeof pull !== 'object') return null;
  return {
    draft: Boolean(pull.draft),
    merged: pull.merged === true || typeof pull.merged_at === 'string',
    mergeableState: typeof pull.mergeable_state === 'string' ? pull.mergeable_state : null,
    baseRef: typeof pull.base?.ref === 'string' ? pull.base.ref : null,
    headRef: typeof pull.head?.ref === 'string' ? pull.head.ref : null,
    commits: Number.isFinite(pull.commits) ? pull.commits : null,
    additions: Number.isFinite(pull.additions) ? pull.additions : null,
    deletions: Number.isFinite(pull.deletions) ? pull.deletions : null,
    changedFiles: Number.isFinite(pull.changed_files) ? pull.changed_files : null,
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
export async function fetchItemDetail(client, repo, number) {
  const issue = await client.request(`/repos/${repoPath(repo)}/issues/${number}`, {
    accept: 'application/vnd.github.html+json',
  });
  if (issue === null || typeof issue !== 'object') {
    throw new GitHubError('GitHub returned an unexpected issue.', { code: 'github-error' });
  }

  const isPull = Boolean(issue.pull_request);
  const [commentsResult, pullResult] = await Promise.allSettled([
    client.request(`/repos/${repoPath(repo)}/issues/${number}/comments?per_page=${ITEM_PAGE_SIZE}`, {
      accept: 'application/vnd.github.html+json',
    }),
    isPull ? client.request(`/repos/${repoPath(repo)}/pulls/${number}`) : Promise.resolve(null),
  ]);

  const warnings = [];
  let comments = [];
  if (commentsResult.status === 'fulfilled') {
    if (Array.isArray(commentsResult.value)) {
      comments = commentsResult.value.map(mapComment);
    } else {
      warnings.push(
        publicError(new GitHubError('GitHub returned an unexpected comments list.', { code: 'github-error' })),
      );
    }
  } else {
    warnings.push(publicError(commentsResult.reason));
  }

  let pull = null;
  if (isPull) {
    if (pullResult.status === 'fulfilled' && pullResult.value !== null) {
      pull = mapPull(pullResult.value);
    } else if (pullResult.status === 'rejected') {
      warnings.push(publicError(pullResult.reason));
    }
  }

  const summary = mapIssueSummary(issue, repo, {
    pull: isPull ? (pullResult.status === 'fulfilled' ? pullResult.value : null) : undefined,
  });
  const commentsTotal = Number.isFinite(issue.comments) ? issue.comments : comments.length;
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
