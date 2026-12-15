import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  API_ROOT,
  GitHubError,
  TOKEN_RECORD_KEY,
  createGitHubClient,
  environmentToken,
  fetchItemDetail,
  fetchItems,
  fetchViewer,
  normalizeRepository,
  parseRepositories,
  tokenFromRecord,
  validateToken,
} from '../src/github.js';
import { ROUTES, apply, configDirectory, readStoredRepositories, writeStoredRepositories } from '../src/index.js';

async function withTemporaryDirectory(run) {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-plugin-github-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function jsonResponse(value, init = {}) {
  return new Response(JSON.stringify(value), {
    status: init.status ?? 200,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
  });
}

function fakeClient(handler) {
  return {
    async request(path) {
      return handler(path);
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

test('token validation, environment fallback, and credential records follow the documented order', () => {
  assert.equal(TOKEN_RECORD_KEY, 'github/token');
  assert.equal(validateToken('  ghp_example  '), 'ghp_example');
  assert.equal(validateToken('has space'), undefined);
  assert.equal(validateToken('line\nbreak'), undefined);
  assert.equal(validateToken(''), undefined);

  assert.deepEqual(environmentToken({ GITHUB_TOKEN: 'first', GH_TOKEN: 'second' }), {
    token: 'first',
    source: 'GITHUB_TOKEN',
  });
  assert.deepEqual(environmentToken({ GITHUB_TOKEN: '   ', GH_TOKEN: 'second' }), {
    token: 'second',
    source: 'GH_TOKEN',
  });
  assert.equal(environmentToken({}), undefined);

  assert.equal(tokenFromRecord({ kind: 'api-key', key: 'stored' }), 'stored');
  assert.equal(tokenFromRecord({ kind: 'grant', payload: { token: 'stored' } }), undefined);
  assert.equal(tokenFromRecord({ kind: 'api-key', key: '  ' }), undefined);
});

test('createGitHubClient sends the expected headers and maps upstream failures', async () => {
  const calls = [];
  const success = createGitHubClient('token-example', {
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ login: 'viewer' });
    },
  });
  assert.deepEqual(await success.request('/user'), { login: 'viewer' });
  assert.equal(calls[0].url, `${API_ROOT}/user`);
  assert.equal(calls[0].init.headers.authorization, 'Bearer token-example');
  assert.equal(calls[0].init.headers['x-github-api-version'], '2022-11-28');
  assert.equal(calls[0].init.headers.accept, 'application/vnd.github+json');

  const errorFor = async (status, headers = {}, message = 'Upstream said no') => {
    const client = createGitHubClient('token-example', {
      fetchImpl: async () => jsonResponse({ message }, { status, headers }),
    });
    await assert.rejects(
      () => client.request('/repos/octo/demo'),
      (error) => {
        assert.ok(error instanceof GitHubError);
        return true;
      },
    );
    try {
      await client.request('/repos/octo/demo');
    } catch (error) {
      return error;
    }
  };

  assert.equal((await errorFor(401)).code, 'token-unauthenticated');
  assert.equal((await errorFor(403)).code, 'forbidden');
  const limited = await errorFor(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '2000000000' });
  assert.equal(limited.code, 'rate-limited');
  assert.equal(limited.resetAt, new Date(2_000_000_000_000).toISOString());
  const secondary = await errorFor(403, { 'retry-after': '60' });
  assert.equal(secondary.code, 'rate-limited');
  assert.ok(Date.parse(secondary.resetAt) > Date.now());
  const messageLimited = await errorFor(403, {}, 'You have exceeded a secondary rate limit.');
  assert.equal(messageLimited.code, 'rate-limited');
  assert.equal((await errorFor(404)).code, 'not-found');

  const network = createGitHubClient('token-example', {
    fetchImpl: async () => {
      throw new TypeError('socket closed');
    },
  });
  await assert.rejects(
    () => network.request('/user'),
    (error) => error.code === 'network',
  );
});

test('createGitHubClient propagates the caller cancellation signal', async () => {
  const controller = new AbortController();
  const client = createGitHubClient('token-example', {
    fetchImpl: async (_url, init) => {
      init.signal.throwIfAborted();
      return jsonResponse({ login: 'viewer' });
    },
    signal: controller.signal,
  });
  controller.abort();
  await assert.rejects(
    () => client.request('/user'),
    (error) => {
      assert.ok(error instanceof GitHubError);
      return error.code === 'cancelled';
    },
  );
});

test('fetchViewer returns the login and rethrows transport or token failures', async () => {
  assert.deepEqual(await fetchViewer(fakeClient(() => ({ login: 'viewer' }))), { login: 'viewer' });
  assert.equal(await fetchViewer(fakeClient(() => ({ message: 'no login' }))), undefined);

  await assert.rejects(
    () =>
      fetchViewer(
        fakeClient(() => {
          throw new GitHubError('nope', { code: 'token-unauthenticated', status: 401 });
        }),
      ),
    (error) => error.code === 'token-unauthenticated',
  );
});

test('fetchItems merges issues and pull requests, marks needs-me reasons, and sorts by update time', async () => {
  const paths = [];
  const issue = (number, title, updatedAt, extra = {}) => ({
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

  const result = await fetchItems(client, ['octo/demo'], 'open', { login: 'viewer' });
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

  const result = await fetchItems(client, ['octo/fail', 'octo/demo'], 'open');
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].repo, 'octo/fail');
  assert.equal(result.errors[0].code, 'not-found');
  assert.equal(result.warnings.length, 1);
  assert.equal(result.warnings[0].repo, 'octo/demo');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].kind, 'pull');
});

test('fetchItems aborts the read on authentication and rate-limit failures', async () => {
  const unauthorized = fakeClient(() => {
    throw new GitHubError('Bad credentials', { code: 'token-unauthenticated', status: 401 });
  });
  await assert.rejects(
    () => fetchItems(unauthorized, ['octo/demo'], 'open'),
    (error) => error instanceof GitHubError && error.code === 'token-unauthenticated',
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

  const detail = await fetchItemDetail(client, 'octo/demo', 5);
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

  const pullDetail = await fetchItemDetail(pullClient, 'octo/demo', 6);
  assert.equal(pullDetail.issue.kind, 'pull');
  assert.equal(pullDetail.issue.state, 'merged');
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

test('the Host routes save settings and serve items without disclosing the token', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const originalFetch = globalThis.fetch;
    const originalDshHome = process.env.DSH_HOME;
    const records = new Map();
    const routes = new Map();
    let failTokenWrite = false;
    const credentials = {
      async readRecord(key) {
        return records.get(key);
      },
      async modifyRecord(key, mutate) {
        if (failTokenWrite) throw new Error('credential store is read-only');
        const current = records.get(key);
        const next = await mutate(current);
        if (next !== undefined) records.set(key, next);
        return records.get(key);
      },
      async deleteRecord(key) {
        records.delete(key);
      },
    };
    const ctx = {
      connection: {
        fetch: {
          register(route) {
            routes.set(route.path, route);
            return () => routes.delete(route.path);
          },
        },
      },
      effect(run) {
        const dispose = run();
        return typeof dispose === 'function' ? dispose : () => {};
      },
      get(key) {
        return key === 'credentials' ? credentials : undefined;
      },
      logger: { warn() {} },
    };
    const issuedToken = 'github_pat_test_only_not_a_secret';

    const remote = {
      user: { login: 'viewer' },
      issues: [
        {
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
        },
      ],
      pulls: [],
    };
    globalThis.fetch = async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname === '/user') return jsonResponse(remote.user);
      if (parsed.pathname === '/repos/octo/demo/issues') return jsonResponse(remote.issues);
      if (parsed.pathname === '/repos/octo/demo/issues/1') return jsonResponse(remote.issues[0]);
      if (parsed.pathname === '/repos/octo/demo/issues/1/comments') return jsonResponse([]);
      if (parsed.pathname === '/repos/octo/demo/pulls') return jsonResponse(remote.pulls);
      return jsonResponse({ message: 'not found' }, { status: 404 });
    };
    process.env.DSH_HOME = directory;
    t.after(() => {
      globalThis.fetch = originalFetch;
      if (originalDshHome === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = originalDshHome;
    });

    apply(ctx);
    assert.deepEqual([...routes.keys()].sort(), Object.values(ROUTES).sort());
    assert.ok([...routes.values()].every((route) => route.requestBody === 'buffered'));

    const stateRoute = routes.get(ROUTES.state);
    const initial = await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`));
    const initialBody = await initial.json();
    assert.equal(initialBody.ok, true);
    assert.equal(initialBody.configured, false);
    assert.equal(initialBody.token.canStore, true);

    const settingsRoute = routes.get(ROUTES.settings);
    const saved = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo', token: issuedToken }),
      }),
    );
    const savedBody = await saved.json();
    assert.equal(savedBody.ok, true);
    assert.equal(savedBody.configured, true);
    assert.equal(savedBody.token.source, 'stored');
    assert.equal(JSON.stringify(savedBody).includes(issuedToken), false);
    assert.equal(records.get(TOKEN_RECORD_KEY).key, issuedToken);
    assert.deepEqual(
      JSON.parse(await readFile(join(directory, 'storages', 'dsh-plugin-github', 'config.json'), 'utf8')),
      {
        repositories: ['octo/demo'],
      },
    );

    failTokenWrite = true;
    const failedSave = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/other', token: 'github_pat_new_not_a_secret' }),
      }),
    );
    assert.equal(failedSave.status, 500);
    const failedSaveBody = await failedSave.json();
    assert.equal(failedSaveBody.ok, false);
    assert.equal(failedSaveBody.error.code, 'credentials-error');
    assert.equal(records.get(TOKEN_RECORD_KEY).key, issuedToken);
    assert.deepEqual(
      JSON.parse(await readFile(join(directory, 'storages', 'dsh-plugin-github', 'config.json'), 'utf8')),
      {
        repositories: ['octo/demo'],
      },
    );
    failTokenWrite = false;

    const invalid = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'not a repository' }),
      }),
    );
    assert.equal(invalid.status, 400);
    const invalidBody = await invalid.json();
    assert.equal(invalidBody.ok, false);
    assert.equal(invalidBody.error.code, 'invalid-repositories');
    assert.deepEqual(invalidBody.error.invalid, ['not', 'a', 'repository']);

    const itemsRoute = routes.get(ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    const itemsBody = await items.json();
    assert.equal(itemsBody.ok, true);
    assert.equal(itemsBody.viewer, 'viewer');
    assert.equal(itemsBody.items.length, 1);
    assert.equal(itemsBody.items[0].title, 'Read-only first');
    assert.deepEqual(itemsBody.items[0].needsMe, ['assigned']);

    const detailRoute = routes.get(ROUTES.detail);
    const detail = await detailRoute.fetch(new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/demo&number=1`));
    assert.equal(detail.status, 200);
    const detailBody = await detail.json();
    assert.equal(detailBody.ok, true);
    assert.equal(detailBody.issue.kind, 'issue');
    assert.equal(detailBody.commentsLoaded, true);
    assert.equal(detailBody.issue.bodyHtml, '<p>Read-only first</p>');

    const unconfigured = await detailRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/other&number=1`),
    );
    assert.equal(unconfigured.status, 400);
    const unconfiguredBody = await unconfigured.json();
    assert.equal(unconfiguredBody.error.code, 'invalid-repo');

    const invalidNumber = await detailRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.detail}?repo=octo/demo&number=0`),
    );
    assert.equal(invalidNumber.status, 400);
    const invalidNumberBody = await invalidNumber.json();
    assert.equal(invalidNumberBody.error.code, 'invalid-number');
  });
});

test('the Host uses the signed-in gh CLI token when no stored or environment token exists', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    const originalFetch = globalThis.fetch;
    const originalDshHome = process.env.DSH_HOME;
    const originalGithubToken = process.env.GITHUB_TOKEN;
    const originalGhToken = process.env.GH_TOKEN;
    const routes = new Map();
    const requests = [];
    const spawned = [];
    const ghToken = 'github_pat_from_gh_not_a_secret';
    const subprocess = {
      async resolveExecutable(command) {
        assert.equal(command, 'gh');
        return 'gh.exe';
      },
      spawn(spec) {
        spawned.push(spec);
        return {
          collected: {
            stdout: {
              readFrom: () => ({ text: `${ghToken}\n`, nextOffset: ghToken.length + 1, lossy: false }),
            },
            stderr: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
          },
          done: Promise.resolve({ exitCode: 0, signal: null }),
        };
      },
    };
    const credentials = {
      async readRecord() {
        return undefined;
      },
      async modifyRecord() {
        throw new Error('not used');
      },
      async deleteRecord() {},
    };
    const ctx = {
      connection: {
        fetch: {
          register(route) {
            routes.set(route.path, route);
            return () => routes.delete(route.path);
          },
        },
      },
      effect(run) {
        const dispose = run();
        return typeof dispose === 'function' ? dispose : () => {};
      },
      get(key) {
        if (key === 'credentials') return credentials;
        if (key === 'subprocess') return subprocess;
        return undefined;
      },
      logger: { warn() {} },
    };
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), init });
      const parsed = new URL(url);
      if (parsed.pathname === '/user') return jsonResponse({ login: 'viewer' });
      if (parsed.pathname === '/repos/octo/demo/issues') return jsonResponse([]);
      return jsonResponse({ message: 'not found' }, { status: 404 });
    };
    process.env.DSH_HOME = directory;
    delete process.env.GITHUB_TOKEN;
    delete process.env.GH_TOKEN;
    t.after(() => {
      globalThis.fetch = originalFetch;
      if (originalDshHome === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = originalDshHome;
      if (originalGithubToken === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = originalGithubToken;
      if (originalGhToken === undefined) delete process.env.GH_TOKEN;
      else process.env.GH_TOKEN = originalGhToken;
    });

    apply(ctx);
    const stateRoute = routes.get(ROUTES.state);
    const state = await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`));
    const stateBody = await state.json();
    assert.equal(stateBody.ok, true);
    assert.equal(stateBody.configured, false);
    assert.equal(stateBody.token.configured, true);
    assert.equal(stateBody.token.source, 'gh');
    assert.equal(JSON.stringify(stateBody).includes(ghToken), false);

    const settingsRoute = routes.get(ROUTES.settings);
    const saved = await settingsRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.settings}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repositories: 'octo/demo' }),
      }),
    );
    const savedBody = await saved.json();
    assert.equal(savedBody.ok, true);
    assert.equal(savedBody.configured, true);
    assert.equal(savedBody.token.source, 'gh');

    const itemsRoute = routes.get(ROUTES.items);
    const items = await itemsRoute.fetch(new Request(`http://127.0.0.1${ROUTES.items}?state=open`));
    const itemsBody = await items.json();
    assert.equal(itemsBody.ok, true);
    assert.equal(itemsBody.viewer, 'viewer');
    const userRequest = requests.find((request) => new URL(request.url).pathname === '/user');
    assert.equal(userRequest.init.headers.authorization, `Bearer ${ghToken}`);
    assert.ok(spawned.length >= 1);
    assert.deepEqual(spawned[0].argv.slice(1), ['auth', 'token', '--hostname', 'github.com']);
    assert.equal(spawned[0].stdio.stdin, 'ignore');
  });
});
