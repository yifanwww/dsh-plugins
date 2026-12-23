import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';
import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';
import type {
  SubprocessHandle,
  SubprocessOutcome,
  SubprocessRuntime,
  SubprocessSpawnSpec,
} from '@deepseek-ai/dsh-subprocess';

import {
  GH_HOST,
  GH_MAX_OUTPUT_BYTES,
  GitHubError as ImportedGitHubError,
  createGhRunner,
  createGitHubClient,
  fetchItemDetail,
  fetchItems,
  fetchViewer,
  normalizeRepository,
  parseRepositories,
} from '../src/host/github.ts';
import { ROUTES, apply, configDirectory, readStoredRepositories, writeStoredRepositories } from '../src/host/index.ts';
import type {
  DetailData,
  FetchItemsResult,
  GhRunOutput,
  GhRunner,
  GitHubClient,
  GitHubRequestOptions,
} from '../src/host/github.ts';

type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

interface GitHubErrorOptions {
  code?: string;
  status?: number;
  resetAt?: string;
  invalid?: string[];
}

interface GitHubErrorValue extends Error {
  code: string;
  status?: number;
  resetAt?: string;
  invalid?: string[];
}

interface GitHubErrorConstructor {
  new (message: string, options?: GitHubErrorOptions): GitHubErrorValue;
}

const GitHubError = ImportedGitHubError as unknown as GitHubErrorConstructor;

interface StateBody {
  ok: boolean;
  configured: boolean;
  repositories: string[];
  gh: {
    status: string;
    message: string | null;
    signIn: string | null;
  };
}

interface ErrorBody {
  ok: boolean;
  error: {
    code: string;
    invalid?: string[];
  };
}

type ItemsBody = { ok: boolean; viewer: string | null } & FetchItemsResult;
type DetailBody = { ok: boolean } & DetailData;

interface FakeSpawnResult {
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  lossy?: boolean;
}

type FakeSubprocessHandler = (spec: SubprocessSpawnSpec) => FakeSpawnResult | undefined;

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

function routeOf(routes: Map<string, ConnectionFetchRoute>, path: string): ConnectionFetchRoute {
  const route = routes.get(path);
  assert.ok(route, `missing route ${path}`);
  return route;
}

async function withTemporaryDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-plugin-github-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

interface GhOutputOptions {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
}

function ghOutput({ exitCode = 0, stdout = '', stderr = '' }: GhOutputOptions = {}): GhRunOutput {
  return { exitCode, stdout, stderr };
}

function jsonOutput(value: unknown): GhRunOutput {
  return ghOutput({ stdout: JSON.stringify(value) });
}

function fakeProcessSubprocess(handler: FakeSubprocessHandler): {
  subprocess: SubprocessLike;
  spawned: SubprocessSpawnSpec[];
  resolved: string[];
} {
  const spawned: SubprocessSpawnSpec[] = [];
  const resolved: string[] = [];
  const subprocess: SubprocessLike = {
    async resolveExecutable(command: string) {
      resolved.push(command);
      return 'gh.exe';
    },
    spawn(spec: SubprocessSpawnSpec): SubprocessHandle {
      spawned.push(spec);
      const result = handler(spec) ?? {};
      const stdoutText = result.stdout ?? '';
      const stderrText = result.stderr ?? '';
      return {
        collected: {
          stdout: {
            readFrom: () => ({ text: stdoutText, nextOffset: stdoutText.length, lossy: result.lossy === true }),
          },
          stderr: {
            readFrom: () => ({ text: stderrText, nextOffset: stderrText.length, lossy: false }),
          },
        },
        done: Promise.resolve({ exitCode: result.exitCode ?? 0, signal: null }),
        terminate() {},
      } as unknown as SubprocessHandle;
    },
  };
  return { subprocess, spawned, resolved };
}

function endpointOf(spec: SubprocessSpawnSpec): string {
  const endpoint = spec.argv.at(-1);
  assert.ok(endpoint !== undefined, 'the spawned command has an endpoint argument');
  return endpoint;
}

function routeHarness(subprocess: SubprocessLike): {
  ctx: Context;
  routes: Map<string, ConnectionFetchRoute>;
} {
  const routes = new Map<string, ConnectionFetchRoute>();
  const ctx = {
    connection: {
      fetch: {
        register(route: ConnectionFetchRoute) {
          routes.set(route.path, route);
          return async () => {
            routes.delete(route.path);
          };
        },
      },
    },
    effect(run: () => void | (() => void)) {
      const dispose = run();
      return typeof dispose === 'function' ? dispose : () => {};
    },
    get(key: string): SubprocessLike | undefined {
      return key === 'subprocess' ? subprocess : undefined;
    },
    logger: { warn() {} },
  };
  return { ctx: ctx as unknown as Context, routes };
}

function fakeClient(handler: (path: string, options: GitHubRequestOptions | undefined) => unknown): GitHubClient {
  return {
    async request(path: string, options?: GitHubRequestOptions) {
      return handler(path, options);
    },
  };
}

test('normalizeRepository accepts plain, HTTPS, SSH, and .git forms', () => {
  assert.equal(normalizeRepository(' octo/demo '), 'octo/demo');
  assert.equal(normalizeRepository('octo/demo.git'), 'octo/demo');
  assert.equal(normalizeRepository('octo/demo/'), 'octo/demo');
  assert.equal(normalizeRepository('https://github.com/octo/demo'), 'octo/demo');
  assert.equal(normalizeRepository('https://github.com/octo/demo/'), 'octo/demo');
  assert.equal(normalizeRepository('https://github.com/octo/demo.git'), 'octo/demo');
  assert.equal(normalizeRepository('git@github.com:octo/demo.git'), 'octo/demo');
});

test('normalizeRepository rejects other hosts, deeper URLs, and malformed names', () => {
  assert.equal(normalizeRepository(''), undefined);
  assert.equal(normalizeRepository(undefined), undefined);
  assert.equal(normalizeRepository('octo'), undefined);
  assert.equal(normalizeRepository('octo/demo/issues/1'), undefined);
  assert.equal(normalizeRepository('https://github.com/octo/demo/issues/1'), undefined);
  assert.equal(normalizeRepository('https://gitlab.com/octo/demo'), undefined);
  assert.equal(normalizeRepository('https://github.com/octo'), undefined);
  assert.equal(normalizeRepository('../etc/passwd'), undefined);
  assert.equal(normalizeRepository('octo/..'), undefined);
});

test('parseRepositories splits text, dedupes case-insensitively, and reports invalid entries', () => {
  const parsed = parseRepositories(
    'octo/demo, https://github.com/Octo/Demo\nnot-a-repo, octo/demo.git; github.com/other/demo',
  );
  assert.deepEqual(parsed.repositories, ['octo/demo', 'other/demo']);
  assert.deepEqual(parsed.invalid, ['not-a-repo']);
  assert.equal(parsed.tooMany, false);

  const many = Array.from({ length: 21 }, (_, index) => `octo/repo-${index}`).join('\n');
  const capped = parseRepositories(many);
  assert.equal(capped.repositories.length, 20);
  assert.equal(capped.tooMany, true);
});

test('createGhRunner runs gh through the subprocess service with a non-interactive environment', async () => {
  const { subprocess, spawned, resolved } = fakeProcessSubprocess(() => ({
    exitCode: 0,
    stdout: '{"login":"viewer"}\n',
  }));
  const runner = createGhRunner(subprocess);

  const result = await runner(['api', '--hostname', GH_HOST, 'user'], undefined);
  assert.deepEqual(result, { exitCode: 0, stdout: '{"login":"viewer"}\n', stderr: '' });
  assert.deepEqual(resolved, ['gh']);
  assert.equal(spawned.length, 1);
  const spec = spawned[0];
  assert.deepEqual(spec.argv, ['gh.exe', 'api', '--hostname', GH_HOST, 'user']);
  assert.equal(spec.cwd, homedir());
  assert.equal(spec.stdio.stdin, 'ignore');
  assert.deepEqual(spec.stdio.stdout, { maxBytes: GH_MAX_OUTPUT_BYTES });
  assert.ok(spec.env);
  assert.equal(spec.env.GH_PROMPT_DISABLED, '1');
  assert.equal(spec.env.GH_NO_UPDATE_NOTIFIER, '1');
  assert.equal(spec.env.GH_PAGER, '');
  assert.equal(spec.env.NO_COLOR, '1');
  assert.equal(spec.env.CLICOLOR, '0');
  assert.equal(spec.env.GH_TOKEN, undefined);
  assert.equal(spec.env.GITHUB_TOKEN, undefined);
  assert.ok(spec.signal instanceof AbortSignal);
  assert.ok(spec.graceMs > 0);

  const withInput = createGhRunner(subprocess);
  await withInput(['api', 'graphql', '--input', '-'], undefined, '{"query":"x"}');
  assert.deepEqual(spawned[1].stdio.stdin, { data: '{"query":"x"}' });
});

test('createGhRunner reports a missing executable and a missing subprocess service', async () => {
  const subprocess = {
    async resolveExecutable() {
      throw Object.assign(new Error('not found'), { code: 'SUBPROCESS_EXECUTABLE_NOT_FOUND' });
    },
    spawn() {
      throw new Error('must not spawn');
    },
  };
  const runner = createGhRunner(subprocess);
  await assert.rejects(
    () => runner(['auth', 'status'], undefined),
    (error) => error instanceof GitHubError && error.code === 'gh-missing',
  );
  const unavailable = createGhRunner({
    async resolveExecutable() {
      throw Object.assign(new Error('runner failed'), { code: 'SUBPROCESS_RUNNER_FAILED' });
    },
    spawn() {
      throw new Error('must not spawn');
    },
  });
  await assert.rejects(
    () => unavailable(['auth', 'status'], undefined),
    (error) => error instanceof GitHubError && error.code === 'gh-unavailable',
  );
  assert.throws(
    () => createGhRunner(undefined),
    (error) => error instanceof GitHubError && error.code === 'gh-unavailable',
  );
});

test('createGhRunner classifies timeout, cancellation, and an oversized response', async () => {
  const pendingSubprocess: SubprocessLike = {
    async resolveExecutable() {
      return 'gh.exe';
    },
    spawn(spec: SubprocessSpawnSpec): SubprocessHandle {
      const signal = spec.signal;
      assert.ok(signal);
      return {
        collected: {
          stdout: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
          stderr: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
        },
        done: new Promise<SubprocessOutcome>((resolve) => {
          signal.addEventListener('abort', () => resolve({ exitCode: null, signal: 'SIGTERM' }));
        }),
        terminate() {},
      } as unknown as SubprocessHandle;
    },
  };

  const timed = createGhRunner(pendingSubprocess, { timeoutMs: 10 });
  await assert.rejects(
    () => timed(['auth', 'status'], undefined),
    (error) => error instanceof GitHubError && error.code === 'gh-timeout',
  );

  const cancelled = createGhRunner(pendingSubprocess);
  const controller = new AbortController();
  const pending = cancelled(['auth', 'status'], controller.signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.abort();
  await assert.rejects(
    () => pending,
    (error) => error instanceof GitHubError && error.code === 'cancelled',
  );

  const oversized = createGhRunner({
    async resolveExecutable() {
      return 'gh.exe';
    },
    spawn(): SubprocessHandle {
      return {
        collected: {
          stdout: { readFrom: () => ({ text: 'x', nextOffset: 1, lossy: true }) },
          stderr: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
        },
        done: Promise.resolve({ exitCode: 0, signal: null }),
        terminate() {},
      } as unknown as SubprocessHandle;
    },
  });
  await assert.rejects(
    () => oversized(['api', 'user'], undefined),
    (error) => error instanceof GitHubError && error.code === 'gh-output-too-large',
  );
});

test('createGitHubClient runs gh api with the host and maps exit failures', async () => {
  const calls: Array<{ args: readonly string[]; signal?: AbortSignal }> = [];
  const runner: GhRunner = async (args, signal) => {
    calls.push({ args, signal });
    if (args.at(-1) === 'user') return ghOutput({ stdout: '{"login":"viewer"}' });
    if (args.at(-1) === 'repos/octo/demo/issues/1') return ghOutput({ stdout: '{"number":1}' });
    throw new Error(`unexpected args ${args.join(' ')}`);
  };
  const controller = new AbortController();
  const client = createGitHubClient(runner, { signal: controller.signal });
  assert.deepEqual(await client.request('/user'), { login: 'viewer' });
  assert.deepEqual(calls[0].args, ['api', '--hostname', GH_HOST, '-H', 'Accept: application/vnd.github+json', 'user']);
  assert.equal(calls[0].signal, controller.signal);

  assert.deepEqual(await client.request('/repos/octo/demo/issues/1', { accept: 'application/vnd.github.html+json' }), {
    number: 1,
  });
  assert.deepEqual(calls[1].args, [
    'api',
    '--hostname',
    GH_HOST,
    '-H',
    'Accept: application/vnd.github.html+json',
    'repos/octo/demo/issues/1',
  ]);

  const failure = async (stderr: string, exitCode = 1): Promise<GitHubErrorValue> => {
    const failed = createGitHubClient(async () => ghOutput({ exitCode, stderr }));
    try {
      await failed.request('/user');
    } catch (error) {
      assert.ok(error instanceof GitHubError);
      return error;
    }
    throw new Error('expected a failure');
  };
  assert.equal((await failure('gh: Bad credentials (HTTP 401)')).code, 'gh-unauthenticated');
  assert.equal((await failure('gh: API rate limit exceeded for user ID 1. (HTTP 403)')).code, 'rate-limited');
  assert.equal((await failure('gh: Resource not accessible by integration (HTTP 403)')).code, 'forbidden');
  assert.equal((await failure('gh: Not Found (HTTP 404)')).code, 'not-found');
  const server = await failure('gh: Server Error (HTTP 500)');
  assert.equal(server.code, 'github-error');
  assert.equal(server.status, 500);
  assert.equal(
    (await failure('To get started with GitHub CLI, please run:  gh auth login')).code,
    'gh-unauthenticated',
  );

  const malformed = createGitHubClient(async () => ghOutput({ stdout: 'not json' }));
  await assert.rejects(
    () => malformed.request('/user'),
    (error) => error instanceof GitHubError && error.code === 'github-error',
  );

  const cancelledClient = createGitHubClient(async () => {
    throw new GitHubError('The request was cancelled.', { code: 'cancelled' });
  });
  await assert.rejects(
    () => cancelledClient.request('/user'),
    (error) => error instanceof GitHubError && error.code === 'cancelled',
  );
});

test('fetchViewer returns the login and rethrows CLI failures', async () => {
  assert.deepEqual(await fetchViewer(fakeClient(() => ({ login: 'viewer' }))), { login: 'viewer' });
  assert.equal(await fetchViewer(fakeClient(() => ({ message: 'no login' }))), undefined);

  await assert.rejects(
    () =>
      fetchViewer(
        fakeClient(() => {
          throw new GitHubError('nope', { code: 'gh-unauthenticated', status: 401 });
        }),
      ),
    (error) => error instanceof GitHubError && error.code === 'gh-unauthenticated',
  );

  assert.equal(
    await fetchViewer(
      fakeClient(() => {
        throw new GitHubError('no access', { code: 'forbidden', status: 403 });
      }),
    ),
    undefined,
  );
});

test('fetchItems merges issues and pull requests, marks needs-me reasons, and sorts by update time', async () => {
  const paths: string[] = [];
  const issue = (number: number, title: string, updatedAt: string, extra: Record<string, unknown> = {}) => ({
    number,
    title,
    state: 'open',
    user: { login: 'author' },
    labels: [],
    assignees: [],
    comments: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: updatedAt,
    html_url: `https://github.com/octo/demo/issues/${number}`,
    ...extra,
  });
  const client = fakeClient((path) => {
    paths.push(path);
    if (path.startsWith('/repos/octo/demo/issues?')) {
      return [
        issue(1, 'Fix the crash', '2026-01-02T00:00:00Z', {
          assignees: [{ login: 'Viewer' }],
          labels: ['bug', { name: 'priority', color: 'ff0000' }],
          comments: 2,
        }),
        {
          ...issue(2, 'Add the feature', '2026-01-03T00:00:00Z'),
          pull_request: { merged_at: null, html_url: 'https://github.com/octo/demo/pull/2' },
        },
        issue(3, 'Old issue', '2026-01-01T00:00:00Z', { state: 'closed' }),
      ];
    }
    if (path.startsWith('/repos/octo/demo/pulls?')) {
      return [{ number: 2, draft: true, requested_reviewers: [{ login: 'viewer' }], merged_at: null }];
    }
    throw new Error(`unexpected path ${path}`);
  });

  const result: FetchItemsResult = await fetchItems(client, ['octo/demo'], 'open', { login: 'viewer' });
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.truncated, false);
  assert.deepEqual(
    result.items.map((item) => item.number),
    [2, 1, 3],
  );
  const pull = result.items[0];
  assert.equal(pull.kind, 'pull');
  assert.equal(pull.draft, true);
  assert.deepEqual(pull.needsMe, ['review']);
  const assigned = result.items[1];
  assert.equal(assigned.kind, 'issue');
  assert.deepEqual(assigned.needsMe, ['assigned']);
  assert.deepEqual(
    assigned.labels.map((label) => label.name),
    ['bug', 'priority'],
  );
  assert.ok(paths.some((path) => path.includes('/pulls?state=open&per_page=100')));
});

test('fetchItems keeps a usable repository when another fails and warns when pull metadata is missing', async () => {
  const client = fakeClient((path) => {
    if (path.startsWith('/repos/octo/fail/')) throw new GitHubError('missing', { code: 'not-found', status: 404 });
    if (path.startsWith('/repos/octo/demo/issues?')) {
      return [
        {
          number: 7,
          title: 'A pull request',
          state: 'open',
          user: { login: 'author' },
          pull_request: {},
          labels: [],
          assignees: [],
          comments: 0,
          updated_at: '2026-01-01T00:00:00Z',
        },
      ];
    }
    if (path.startsWith('/repos/octo/demo/pulls?')) {
      throw new GitHubError('no permission', { code: 'forbidden', status: 403 });
    }
    throw new Error(`unexpected path ${path}`);
  });

  const result: FetchItemsResult = await fetchItems(client, ['octo/fail', 'octo/demo'], 'open');
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].repo, 'octo/fail');
  assert.equal(result.errors[0].code, 'not-found');
  assert.equal(result.warnings.length, 1);
  assert.equal(result.warnings[0].repo, 'octo/demo');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].kind, 'pull');
});

test('fetchItems aborts the read on authentication, missing CLI, and rate-limit failures', async () => {
  const unauthorized = fakeClient(() => {
    throw new GitHubError('Bad credentials', { code: 'gh-unauthenticated', status: 401 });
  });
  await assert.rejects(
    () => fetchItems(unauthorized, ['octo/demo'], 'open'),
    (error) => error instanceof GitHubError && error.code === 'gh-unauthenticated',
  );

  const missingCli = fakeClient(() => {
    throw new GitHubError('gh was not found', { code: 'gh-missing' });
  });
  await assert.rejects(
    () => fetchItems(missingCli, ['octo/demo'], 'open'),
    (error) => error instanceof GitHubError && error.code === 'gh-missing',
  );

  const limitedPull = fakeClient((path) => {
    if (path.startsWith('/repos/octo/demo/issues?')) {
      return [
        {
          number: 2,
          title: 'A pull request',
          state: 'open',
          user: { login: 'author' },
          pull_request: {},
          updated_at: '2026-01-01T00:00:00Z',
        },
      ];
    }
    if (path.startsWith('/repos/octo/demo/pulls?')) {
      throw new GitHubError('API rate limit exceeded', { code: 'rate-limited', status: 403 });
    }
    throw new Error(`unexpected path ${path}`);
  });
  await assert.rejects(
    () => fetchItems(limitedPull, ['octo/demo'], 'open'),
    (error) => error instanceof GitHubError && error.code === 'rate-limited',
  );
});

test('fetchItemDetail includes rendered bodies, comments, and pull-request facts', async () => {
  const issue = {
    number: 5,
    title: 'Document the flow',
    state: 'open',
    user: { login: 'author' },
    labels: [{ name: 'docs' }],
    assignees: [],
    comments: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    body: 'Hello **world**',
    body_html: '<p>Hello <strong>world</strong></p>',
    html_url: 'https://github.com/octo/demo/issues/5',
  };
  const client = fakeClient((path) => {
    if (path === '/repos/octo/demo/issues/5') return issue;
    if (path.startsWith('/repos/octo/demo/issues/5/comments')) {
      return [
        {
          id: 1,
          user: { login: 'commenter' },
          created_at: '2026-01-02T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
          body: 'Looks good',
          body_html: '<p>Looks good</p>',
          html_url: 'https://github.com/octo/demo/issues/5#issuecomment-1',
        },
      ];
    }
    throw new Error(`unexpected path ${path}`);
  });

  const detail = (await fetchItemDetail(client, 'octo/demo', 5)) as DetailData;
  assert.equal(detail.issue.kind, 'issue');
  assert.equal(detail.issue.bodyHtml, '<p>Hello <strong>world</strong></p>');
  assert.equal(detail.comments.length, 1);
  assert.equal(detail.comments[0].bodyHtml, '<p>Looks good</p>');
  assert.equal(detail.pull, null);
  assert.equal(detail.commentsTruncated, false);
  assert.equal(detail.warnings.length, 0);

  const pullIssue = {
    ...issue,
    number: 6,
    state: 'closed',
    pull_request: { merged_at: '2026-01-03T00:00:00Z' },
  };
  const pullClient = fakeClient((path) => {
    if (path === '/repos/octo/demo/issues/6') return pullIssue;
    if (path.startsWith('/repos/octo/demo/issues/6/comments')) return [];
    if (path === '/repos/octo/demo/pulls/6') {
      return {
        number: 6,
        merged: true,
        merged_at: '2026-01-03T00:00:00Z',
        draft: false,
        additions: 12,
        deletions: 3,
        changed_files: 2,
        commits: 4,
        base: { ref: 'main' },
        head: { ref: 'feature' },
        requested_reviewers: [],
      };
    }
    throw new Error(`unexpected path ${path}`);
  });

  const pullDetail = (await fetchItemDetail(pullClient, 'octo/demo', 6)) as DetailData;
  assert.equal(pullDetail.issue.kind, 'pull');
  assert.equal(pullDetail.issue.state, 'merged');
  assert.ok(pullDetail.pull);
  assert.equal(pullDetail.pull.additions, 12);
  assert.equal(pullDetail.pull.baseRef, 'main');
  assert.equal(pullDetail.pull.headRef, 'feature');
  assert.equal(pullDetail.comments.length, 0);
});

test('stored repositories normalize and round-trip', async () => {
  await withTemporaryDirectory(async (directory) => {
    const storage = configDirectory({ DSH_HOME: directory }, 'C:/fallback');
    assert.equal(storage, join(directory, 'storages', 'dsh-plugin-github'));
    assert.deepEqual(await readStoredRepositories(storage), []);

    await writeStoredRepositories(storage, ['Octo/Demo', 'octo/demo', 'https://github.com/octo/demo']);
    assert.deepEqual(await readStoredRepositories(storage), ['Octo/Demo']);
    const raw = JSON.parse(await readFile(join(storage, 'config.json'), 'utf8'));
    assert.deepEqual(raw, { repositories: ['Octo/Demo'] });
  });
});

test('the Host routes save repositories and serve items through the gh CLI', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const originalFetch = globalThis.fetch;
    const originalDshHome = process.env.DSH_HOME;
    const issue = {
      number: 1,
      title: 'Read-only first',
      state: 'open',
      user: { login: 'author' },
      labels: [],
      assignees: [{ login: 'viewer' }],
      comments: 0,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      body: 'Read-only first',
      body_html: '<p>Read-only first</p>',
      html_url: 'https://github.com/octo/demo/issues/1',
    };
    const { subprocess, spawned } = fakeProcessSubprocess((spec) => {
      if (spec.argv.includes('auth') && spec.argv.includes('status')) return ghOutput();
      if (spec.argv.includes('api')) {
        const endpoint = endpointOf(spec);
        if (endpoint === 'user') return jsonOutput({ login: 'viewer' });
        if (endpoint.startsWith('repos/octo/demo/issues?')) return jsonOutput([issue]);
        if (endpoint === 'repos/octo/demo/issues/1') return jsonOutput(issue);
        if (endpoint.startsWith('repos/octo/demo/issues/1/comments')) return jsonOutput([]);
      }
      return ghOutput({ exitCode: 1, stderr: 'gh: Not Found (HTTP 404)' });
    });
    process.env.DSH_HOME = directory;
    globalThis.fetch = async () => {
      throw new Error('the Host must not call fetch directly');
    };
    t.onTestFinished(() => {
      globalThis.fetch = originalFetch;
      if (originalDshHome === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = originalDshHome;
    });

    const { ctx, routes } = routeHarness(subprocess);
    apply(ctx);
    assert.deepEqual([...routes.keys()].sort(), Object.values(ROUTES).sort());
    assert.ok([...routes.values()].every((route) => route.requestBody === 'buffered'));

    const stateRoute = routeOf(routes, ROUTES.state);
    const initial = await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`));
    const initialBody = await readJson<StateBody>(initial);
    assert.equal(initialBody.ok, true);
    assert.equal(initialBody.configured, false);
    assert.equal(initialBody.gh.status, 'ready');
    assert.equal(initialBody.gh.message, null);
    assert.equal(initialBody.gh.signIn, null);
    assert.equal('token' in initialBody, false);

    const settingsRoute = routeOf(routes, ROUTES.settings);
    const saved = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo' }),
      }),
    );
    const savedBody = await readJson<StateBody>(saved);
    assert.equal(savedBody.ok, true);
    assert.equal(savedBody.configured, true);
    assert.equal(savedBody.repositories[0], 'octo/demo');
    assert.equal(savedBody.gh.status, 'ready');
    assert.equal('token' in savedBody, false);
    assert.deepEqual(
      JSON.parse(await readFile(join(directory, 'storages', 'dsh-plugin-github', 'config.json'), 'utf8')),
      { repositories: ['octo/demo'] },
    );

    const invalid = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'not a repository' }),
      }),
    );
    assert.equal(invalid.status, 400);
    const invalidBody = await readJson<ErrorBody>(invalid);
    assert.equal(invalidBody.ok, false);
    assert.equal(invalidBody.error.code, 'invalid-repositories');
    assert.deepEqual(invalidBody.error.invalid, ['not', 'a', 'repository']);

    const itemsRoute = routeOf(routes, ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    const itemsBody = await readJson<ItemsBody>(items);
    assert.equal(itemsBody.ok, true);
    assert.equal(itemsBody.viewer, 'viewer');
    assert.equal(itemsBody.items.length, 1);
    assert.equal(itemsBody.items[0].title, 'Read-only first');
    assert.deepEqual(itemsBody.items[0].needsMe, ['assigned']);

    const detailRoute = routeOf(routes, ROUTES.detail);
    const detail = await detailRoute.fetch(new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/demo&number=1`));
    assert.equal(detail.status, 200);
    const detailBody = await readJson<DetailBody>(detail);
    assert.equal(detailBody.ok, true);
    assert.equal(detailBody.issue.kind, 'issue');
    assert.equal(detailBody.commentsLoaded, true);
    assert.equal(detailBody.issue.bodyHtml, '<p>Read-only first</p>');

    const unconfigured = await detailRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/other&number=1`),
    );
    assert.equal(unconfigured.status, 400);
    const unconfiguredBody = await readJson<ErrorBody>(unconfigured);
    assert.equal(unconfiguredBody.error.code, 'invalid-repo');

    const invalidNumber = await detailRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/demo&number=0`),
    );
    assert.equal(invalidNumber.status, 400);
    const invalidNumberBody = await readJson<ErrorBody>(invalidNumber);
    assert.equal(invalidNumberBody.error.code, 'invalid-number');

    assert.ok(spawned.length > 0);
    assert.ok(spawned.every((spec) => spec.env?.GH_PROMPT_DISABLED === '1'));
    assert.ok(spawned.every((spec) => spec.env?.GH_TOKEN === undefined && spec.env?.GITHUB_TOKEN === undefined));
    assert.ok(
      spawned.some((spec) => spec.argv.includes('auth') && spec.argv.includes('status') && spec.argv.includes(GH_HOST)),
    );
    const userCall = spawned.find((spec) => endpointOf(spec) === 'user');
    assert.ok(userCall);
    assert.deepEqual(userCall.argv, [
      'gh.exe',
      'api',
      '--hostname',
      GH_HOST,
      '-H',
      'Accept: application/vnd.github+json',
      'user',
    ]);
  });
});

test('the items route scopes a read to one configured repository', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const originalDshHome = process.env.DSH_HOME;
    process.env.DSH_HOME = directory;
    t.onTestFinished(() => {
      if (originalDshHome === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = originalDshHome;
    });

    const issueFor = (repo: string, number: number, title: string) => ({
      number,
      title,
      state: 'open',
      user: { login: 'author' },
      labels: [],
      assignees: [],
      comments: 0,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      html_url: `https://github.com/${repo}/issues/${number}`,
    });
    const { subprocess, spawned } = fakeProcessSubprocess((spec) => {
      if (spec.argv.includes('auth')) return ghOutput();
      const endpoint = endpointOf(spec);
      if (endpoint === 'user') return jsonOutput({ login: 'viewer' });
      if (endpoint.startsWith('repos/octo/one/issues?')) return jsonOutput([issueFor('octo/one', 1, 'One')]);
      if (endpoint.startsWith('repos/octo/two/issues?')) return jsonOutput([issueFor('octo/two', 2, 'Two')]);
      return ghOutput({ exitCode: 1, stderr: 'gh: Not Found (HTTP 404)' });
    });

    const { ctx, routes } = routeHarness(subprocess);
    apply(ctx);
    await writeStoredRepositories(configDirectory({ DSH_HOME: directory }), ['octo/one', 'octo/two']);

    const itemsRoute = routeOf(routes, ROUTES.items);
    const one = await readJson<ItemsBody>(
      await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open&repo=octo/one`)),
    );
    assert.equal(one.ok, true);
    assert.deepEqual(
      one.items.map((item) => item.key),
      ['octo/one#1'],
    );
    assert.deepEqual(
      spawned.map(endpointOf).filter((endpoint) => endpoint.includes('/issues?')),
      ['repos/octo/one/issues?state=open&per_page=100&sort=updated&direction=desc'],
    );

    const all = await readJson<ItemsBody>(
      await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`)),
    );
    assert.equal(all.ok, true);
    assert.deepEqual(all.items.map((item) => item.key).sort(), ['octo/one#1', 'octo/two#2']);

    const unconfigured = await itemsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.items}?state=open&repo=octo/three`),
    );
    assert.equal(unconfigured.status, 400);
    assert.equal((await readJson<ErrorBody>(unconfigured)).error.code, 'invalid-repo');

    const malformed = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open&repo=not-a-repo`));
    assert.equal(malformed.status, 400);
    assert.equal((await readJson<ErrorBody>(malformed)).error.code, 'invalid-repo');
  });
});

test('the Host reports an unsigned-in gh CLI and does not ask for a token', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const originalDshHome = process.env.DSH_HOME;
    const { subprocess } = fakeProcessSubprocess((spec) => {
      if (spec.argv.includes('auth')) {
        return ghOutput({
          exitCode: 1,
          stderr: 'You are not logged into any GitHub hosts. To log in, run: gh auth login',
        });
      }
      return ghOutput({ exitCode: 1, stderr: 'To get started with GitHub CLI, please run:  gh auth login' });
    });
    process.env.DSH_HOME = directory;
    t.onTestFinished(() => {
      if (originalDshHome === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = originalDshHome;
    });

    const { ctx, routes } = routeHarness(subprocess);
    apply(ctx);

    const stateRoute = routeOf(routes, ROUTES.state);
    const stateBody = await readJson<StateBody>(await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`)));
    assert.equal(stateBody.ok, true);
    assert.equal(stateBody.configured, false);
    assert.equal(stateBody.gh.status, 'unauthenticated');
    assert.equal(stateBody.gh.signIn, `gh auth login --hostname ${GH_HOST}`);
    assert.match(stateBody.gh.message ?? '', /not logged into any GitHub hosts/i);
    assert.equal('token' in stateBody, false);

    const settingsRoute = routeOf(routes, ROUTES.settings);
    const saved = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo' }),
      }),
    );
    const savedBody = await readJson<StateBody>(saved);
    assert.equal(savedBody.ok, true);
    assert.equal(savedBody.configured, false);
    assert.equal(savedBody.gh.status, 'unauthenticated');

    const itemsRoute = routeOf(routes, ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    assert.equal(items.status, 502);
    const itemsBody = await readJson<ErrorBody>(items);
    assert.equal(itemsBody.ok, false);
    assert.equal(itemsBody.error.code, 'gh-unauthenticated');
  });
});

test('the Host reports a missing gh executable', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const originalDshHome = process.env.DSH_HOME;
    const subprocess = {
      async resolveExecutable() {
        throw Object.assign(new Error('not found'), { code: 'SUBPROCESS_EXECUTABLE_NOT_FOUND' });
      },
      spawn() {
        throw new Error('must not spawn');
      },
    };
    process.env.DSH_HOME = directory;
    t.onTestFinished(() => {
      if (originalDshHome === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = originalDshHome;
    });

    const { ctx, routes } = routeHarness(subprocess);
    apply(ctx);

    const stateRoute = routeOf(routes, ROUTES.state);
    const stateBody = await readJson<StateBody>(await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`)));
    assert.equal(stateBody.gh.status, 'missing');
    assert.equal(stateBody.configured, false);

    const settingsRoute = routeOf(routes, ROUTES.settings);
    await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo' }),
      }),
    );

    const itemsRoute = routeOf(routes, ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    assert.equal(items.status, 502);
    const itemsBody = await readJson<ErrorBody>(items);
    assert.equal(itemsBody.ok, false);
    assert.equal(itemsBody.error.code, 'gh-missing');
  });
});
