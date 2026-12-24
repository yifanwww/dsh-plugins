import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.ts';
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
  expectTruthy(route, `missing route ${path}`);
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
  expectTruthy(endpoint !== undefined, 'the spawned command has an endpoint argument');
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
  expect(normalizeRepository(' octo/demo ')).toBe('octo/demo');
  expect(normalizeRepository('octo/demo.git')).toBe('octo/demo');
  expect(normalizeRepository('octo/demo/')).toBe('octo/demo');
  expect(normalizeRepository('https://github.com/octo/demo')).toBe('octo/demo');
  expect(normalizeRepository('https://github.com/octo/demo/')).toBe('octo/demo');
  expect(normalizeRepository('https://github.com/octo/demo.git')).toBe('octo/demo');
  expect(normalizeRepository('git@github.com:octo/demo.git')).toBe('octo/demo');
});

test('normalizeRepository rejects other hosts, deeper URLs, and malformed names', () => {
  expect(normalizeRepository('')).toBe(undefined);
  expect(normalizeRepository(undefined)).toBe(undefined);
  expect(normalizeRepository('octo')).toBe(undefined);
  expect(normalizeRepository('octo/demo/issues/1')).toBe(undefined);
  expect(normalizeRepository('https://github.com/octo/demo/issues/1')).toBe(undefined);
  expect(normalizeRepository('https://gitlab.com/octo/demo')).toBe(undefined);
  expect(normalizeRepository('https://github.com/octo')).toBe(undefined);
  expect(normalizeRepository('../etc/passwd')).toBe(undefined);
  expect(normalizeRepository('octo/..')).toBe(undefined);
});

test('parseRepositories splits text, dedupes case-insensitively, and reports invalid entries', () => {
  const parsed = parseRepositories(
    'octo/demo, https://github.com/Octo/Demo\nnot-a-repo, octo/demo.git; github.com/other/demo',
  );
  expect(parsed.repositories).toStrictEqual(['octo/demo', 'other/demo']);
  expect(parsed.invalid).toStrictEqual(['not-a-repo']);
  expect(parsed.tooMany).toBe(false);

  const many = Array.from({ length: 21 }, (_, index) => `octo/repo-${index}`).join('\n');
  const capped = parseRepositories(many);
  expect(capped.repositories.length).toBe(20);
  expect(capped.tooMany).toBe(true);
});

test('createGhRunner runs gh through the subprocess service with a non-interactive environment', async () => {
  const { subprocess, spawned, resolved } = fakeProcessSubprocess(() => ({
    exitCode: 0,
    stdout: '{"login":"viewer"}\n',
  }));
  const runner = createGhRunner(subprocess);

  const result = await runner(['api', '--hostname', GH_HOST, 'user'], undefined);
  expect(result).toStrictEqual({ exitCode: 0, stdout: '{"login":"viewer"}\n', stderr: '' });
  expect(resolved).toStrictEqual(['gh']);
  expect(spawned.length).toBe(1);
  const spec = spawned[0];
  expect(spec.argv).toStrictEqual(['gh.exe', 'api', '--hostname', GH_HOST, 'user']);
  expect(spec.cwd).toBe(homedir());
  expect(spec.stdio.stdin).toBe('ignore');
  expect(spec.stdio.stdout).toStrictEqual({ maxBytes: GH_MAX_OUTPUT_BYTES });
  expectTruthy(spec.env);
  expect(spec.env.GH_PROMPT_DISABLED).toBe('1');
  expect(spec.env.GH_NO_UPDATE_NOTIFIER).toBe('1');
  expect(spec.env.GH_PAGER).toBe('');
  expect(spec.env.NO_COLOR).toBe('1');
  expect(spec.env.CLICOLOR).toBe('0');
  expect(spec.env.GH_TOKEN).toBe(undefined);
  expect(spec.env.GITHUB_TOKEN).toBe(undefined);
  expectTruthy(spec.signal instanceof AbortSignal);
  expectTruthy(spec.graceMs > 0);

  const withInput = createGhRunner(subprocess);
  await withInput(['api', 'graphql', '--input', '-'], undefined, '{"query":"x"}');
  expect(spawned[1].stdio.stdin).toStrictEqual({ data: '{"query":"x"}' });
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
  await expect(() => runner(['auth', 'status'], undefined)).rejects.toSatisfy(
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
  await expect(() => unavailable(['auth', 'status'], undefined)).rejects.toSatisfy(
    (error) => error instanceof GitHubError && error.code === 'gh-unavailable',
  );
  expect(() => createGhRunner(undefined)).toThrow(
    expect.toSatisfy((error) => error instanceof GitHubError && error.code === 'gh-unavailable'),
  );
});

test('createGhRunner classifies timeout, cancellation, and an oversized response', async () => {
  const pendingSubprocess: SubprocessLike = {
    async resolveExecutable() {
      return 'gh.exe';
    },
    spawn(spec: SubprocessSpawnSpec): SubprocessHandle {
      const signal = spec.signal;
      expectTruthy(signal);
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
  await expect(() => timed(['auth', 'status'], undefined)).rejects.toSatisfy(
    (error) => error instanceof GitHubError && error.code === 'gh-timeout',
  );

  const cancelled = createGhRunner(pendingSubprocess);
  const controller = new AbortController();
  const pending = cancelled(['auth', 'status'], controller.signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.abort();
  await expect(() => pending).rejects.toSatisfy((error) => error instanceof GitHubError && error.code === 'cancelled');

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
  await expect(() => oversized(['api', 'user'], undefined)).rejects.toSatisfy(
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
  expect(await client.request('/user')).toStrictEqual({ login: 'viewer' });
  expect(calls[0].args).toStrictEqual([
    'api',
    '--hostname',
    GH_HOST,
    '-H',
    'Accept: application/vnd.github+json',
    'user',
  ]);
  expect(calls[0].signal).toBe(controller.signal);

  expect(
    await client.request('/repos/octo/demo/issues/1', { accept: 'application/vnd.github.html+json' }),
  ).toStrictEqual({
    number: 1,
  });
  expect(calls[1].args).toStrictEqual([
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
      expectTruthy(error instanceof GitHubError);
      return error;
    }
    throw new Error('expected a failure');
  };
  expect((await failure('gh: Bad credentials (HTTP 401)')).code).toBe('gh-unauthenticated');
  expect((await failure('gh: API rate limit exceeded for user ID 1. (HTTP 403)')).code).toBe('rate-limited');
  expect((await failure('gh: Resource not accessible by integration (HTTP 403)')).code).toBe('forbidden');
  expect((await failure('gh: Not Found (HTTP 404)')).code).toBe('not-found');
  const server = await failure('gh: Server Error (HTTP 500)');
  expect(server.code).toBe('github-error');
  expect(server.status).toBe(500);
  expect((await failure('To get started with GitHub CLI, please run:  gh auth login')).code).toBe('gh-unauthenticated');

  const malformed = createGitHubClient(async () => ghOutput({ stdout: 'not json' }));
  await expect(() => malformed.request('/user')).rejects.toSatisfy(
    (error) => error instanceof GitHubError && error.code === 'github-error',
  );

  const cancelledClient = createGitHubClient(async () => {
    throw new GitHubError('The request was cancelled.', { code: 'cancelled' });
  });
  await expect(() => cancelledClient.request('/user')).rejects.toSatisfy(
    (error) => error instanceof GitHubError && error.code === 'cancelled',
  );
});

test('fetchViewer returns the login and rethrows CLI failures', async () => {
  expect(await fetchViewer(fakeClient(() => ({ login: 'viewer' })))).toStrictEqual({ login: 'viewer' });
  expect(await fetchViewer(fakeClient(() => ({ message: 'no login' })))).toBe(undefined);

  await expect(() =>
    fetchViewer(
      fakeClient(() => {
        throw new GitHubError('nope', { code: 'gh-unauthenticated', status: 401 });
      }),
    ),
  ).rejects.toSatisfy((error) => error instanceof GitHubError && error.code === 'gh-unauthenticated');

  expect(
    await fetchViewer(
      fakeClient(() => {
        throw new GitHubError('no access', { code: 'forbidden', status: 403 });
      }),
    ),
  ).toBe(undefined);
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
  expect(result.errors.length).toBe(0);
  expect(result.warnings.length).toBe(0);
  expect(result.truncated).toBe(false);
  expect(result.items.map((item) => item.number)).toStrictEqual([2, 1, 3]);
  const pull = result.items[0];
  expect(pull.kind).toBe('pull');
  expect(pull.draft).toBe(true);
  expect(pull.needsMe).toStrictEqual(['review']);
  const assigned = result.items[1];
  expect(assigned.kind).toBe('issue');
  expect(assigned.needsMe).toStrictEqual(['assigned']);
  expect(assigned.labels.map((label) => label.name)).toStrictEqual(['bug', 'priority']);
  expectTruthy(paths.some((path) => path.includes('/pulls?state=open&per_page=100')));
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
  expect(result.errors.length).toBe(1);
  expect(result.errors[0].repo).toBe('octo/fail');
  expect(result.errors[0].code).toBe('not-found');
  expect(result.warnings.length).toBe(1);
  expect(result.warnings[0].repo).toBe('octo/demo');
  expect(result.items.length).toBe(1);
  expect(result.items[0].kind).toBe('pull');
});

test('fetchItems aborts the read on authentication, missing CLI, and rate-limit failures', async () => {
  const unauthorized = fakeClient(() => {
    throw new GitHubError('Bad credentials', { code: 'gh-unauthenticated', status: 401 });
  });
  await expect(() => fetchItems(unauthorized, ['octo/demo'], 'open')).rejects.toSatisfy(
    (error) => error instanceof GitHubError && error.code === 'gh-unauthenticated',
  );

  const missingCli = fakeClient(() => {
    throw new GitHubError('gh was not found', { code: 'gh-missing' });
  });
  await expect(() => fetchItems(missingCli, ['octo/demo'], 'open')).rejects.toSatisfy(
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
  await expect(() => fetchItems(limitedPull, ['octo/demo'], 'open')).rejects.toSatisfy(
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
  expect(detail.issue.kind).toBe('issue');
  expect(detail.issue.bodyHtml).toBe('<p>Hello <strong>world</strong></p>');
  expect(detail.comments.length).toBe(1);
  expect(detail.comments[0].bodyHtml).toBe('<p>Looks good</p>');
  expect(detail.pull).toBe(null);
  expect(detail.commentsTruncated).toBe(false);
  expect(detail.warnings.length).toBe(0);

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
  expect(pullDetail.issue.kind).toBe('pull');
  expect(pullDetail.issue.state).toBe('merged');
  expectTruthy(pullDetail.pull);
  expect(pullDetail.pull.additions).toBe(12);
  expect(pullDetail.pull.baseRef).toBe('main');
  expect(pullDetail.pull.headRef).toBe('feature');
  expect(pullDetail.comments.length).toBe(0);
});

test('stored repositories normalize and round-trip', async () => {
  await withTemporaryDirectory(async (directory) => {
    const storage = configDirectory({ DSH_HOME: directory }, 'C:/fallback');
    expect(storage).toBe(join(directory, 'storages', 'dsh-plugin-github'));
    expect(await readStoredRepositories(storage)).toStrictEqual([]);

    await writeStoredRepositories(storage, ['Octo/Demo', 'octo/demo', 'https://github.com/octo/demo']);
    expect(await readStoredRepositories(storage)).toStrictEqual(['Octo/Demo']);
    const raw = JSON.parse(await readFile(join(storage, 'config.json'), 'utf8'));
    expect(raw).toStrictEqual({ repositories: ['Octo/Demo'] });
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
    expect([...routes.keys()].sort()).toStrictEqual(Object.values(ROUTES).sort());
    expectTruthy([...routes.values()].every((route) => route.requestBody === 'buffered'));

    const stateRoute = routeOf(routes, ROUTES.state);
    const initial = await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`));
    const initialBody = await readJson<StateBody>(initial);
    expect(initialBody.ok).toBe(true);
    expect(initialBody.configured).toBe(false);
    expect(initialBody.gh.status).toBe('ready');
    expect(initialBody.gh.message).toBe(null);
    expect(initialBody.gh.signIn).toBe(null);
    expect('token' in initialBody).toBe(false);

    const settingsRoute = routeOf(routes, ROUTES.settings);
    const saved = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo' }),
      }),
    );
    const savedBody = await readJson<StateBody>(saved);
    expect(savedBody.ok).toBe(true);
    expect(savedBody.configured).toBe(true);
    expect(savedBody.repositories[0]).toBe('octo/demo');
    expect(savedBody.gh.status).toBe('ready');
    expect('token' in savedBody).toBe(false);
    expect(
      JSON.parse(await readFile(join(directory, 'storages', 'dsh-plugin-github', 'config.json'), 'utf8')),
    ).toStrictEqual({ repositories: ['octo/demo'] });

    const invalid = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'not a repository' }),
      }),
    );
    expect(invalid.status).toBe(400);
    const invalidBody = await readJson<ErrorBody>(invalid);
    expect(invalidBody.ok).toBe(false);
    expect(invalidBody.error.code).toBe('invalid-repositories');
    expect(invalidBody.error.invalid).toStrictEqual(['not', 'a', 'repository']);

    const itemsRoute = routeOf(routes, ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    const itemsBody = await readJson<ItemsBody>(items);
    expect(itemsBody.ok).toBe(true);
    expect(itemsBody.viewer).toBe('viewer');
    expect(itemsBody.items.length).toBe(1);
    expect(itemsBody.items[0].title).toBe('Read-only first');
    expect(itemsBody.items[0].needsMe).toStrictEqual(['assigned']);

    const detailRoute = routeOf(routes, ROUTES.detail);
    const detail = await detailRoute.fetch(new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/demo&number=1`));
    expect(detail.status).toBe(200);
    const detailBody = await readJson<DetailBody>(detail);
    expect(detailBody.ok).toBe(true);
    expect(detailBody.issue.kind).toBe('issue');
    expect(detailBody.commentsLoaded).toBe(true);
    expect(detailBody.issue.bodyHtml).toBe('<p>Read-only first</p>');

    const unconfigured = await detailRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/other&number=1`),
    );
    expect(unconfigured.status).toBe(400);
    const unconfiguredBody = await readJson<ErrorBody>(unconfigured);
    expect(unconfiguredBody.error.code).toBe('invalid-repo');

    const invalidNumber = await detailRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/demo&number=0`),
    );
    expect(invalidNumber.status).toBe(400);
    const invalidNumberBody = await readJson<ErrorBody>(invalidNumber);
    expect(invalidNumberBody.error.code).toBe('invalid-number');

    expectTruthy(spawned.length > 0);
    expectTruthy(spawned.every((spec) => spec.env?.GH_PROMPT_DISABLED === '1'));
    expectTruthy(spawned.every((spec) => spec.env?.GH_TOKEN === undefined && spec.env?.GITHUB_TOKEN === undefined));
    expectTruthy(
      spawned.some((spec) => spec.argv.includes('auth') && spec.argv.includes('status') && spec.argv.includes(GH_HOST)),
    );
    const userCall = spawned.find((spec) => endpointOf(spec) === 'user');
    expectTruthy(userCall);
    expect(userCall.argv).toStrictEqual([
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
    expect(one.ok).toBe(true);
    expect(one.items.map((item) => item.key)).toStrictEqual(['octo/one#1']);
    expect(spawned.map(endpointOf).filter((endpoint) => endpoint.includes('/issues?'))).toStrictEqual([
      'repos/octo/one/issues?state=open&per_page=100&sort=updated&direction=desc',
    ]);

    const all = await readJson<ItemsBody>(
      await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`)),
    );
    expect(all.ok).toBe(true);
    expect(all.items.map((item) => item.key).sort()).toStrictEqual(['octo/one#1', 'octo/two#2']);

    const unconfigured = await itemsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.items}?state=open&repo=octo/three`),
    );
    expect(unconfigured.status).toBe(400);
    expect((await readJson<ErrorBody>(unconfigured)).error.code).toBe('invalid-repo');

    const malformed = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open&repo=not-a-repo`));
    expect(malformed.status).toBe(400);
    expect((await readJson<ErrorBody>(malformed)).error.code).toBe('invalid-repo');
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
    expect(stateBody.ok).toBe(true);
    expect(stateBody.configured).toBe(false);
    expect(stateBody.gh.status).toBe('unauthenticated');
    expect(stateBody.gh.signIn).toBe(`gh auth login --hostname ${GH_HOST}`);
    expect(stateBody.gh.message ?? '').toMatch(/not logged into any GitHub hosts/i);
    expect('token' in stateBody).toBe(false);

    const settingsRoute = routeOf(routes, ROUTES.settings);
    const saved = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo' }),
      }),
    );
    const savedBody = await readJson<StateBody>(saved);
    expect(savedBody.ok).toBe(true);
    expect(savedBody.configured).toBe(false);
    expect(savedBody.gh.status).toBe('unauthenticated');

    const itemsRoute = routeOf(routes, ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    expect(items.status).toBe(502);
    const itemsBody = await readJson<ErrorBody>(items);
    expect(itemsBody.ok).toBe(false);
    expect(itemsBody.error.code).toBe('gh-unauthenticated');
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
    expect(stateBody.gh.status).toBe('missing');
    expect(stateBody.configured).toBe(false);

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
    expect(items.status).toBe(502);
    const itemsBody = await readJson<ErrorBody>(items);
    expect(itemsBody.ok).toBe(false);
    expect(itemsBody.error.code).toBe('gh-missing');
  });
});
