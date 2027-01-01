import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { expectTruthy } from '@dshai/test-support/assertions';
import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';
import type { SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess';

import { GH_HOST, GitHubError } from '../github.js';
import { ROUTES, apply, configDirectory, readStoredRepositories, writeStoredRepositories } from '../index.js';
import type { DetailData, FetchItemsResult, GhRunOutput } from '../github.js';
import { fakeProcessSubprocess, ghOutput } from './helpers.js';
import type { SubprocessLike } from './helpers.js';

const storage = vi.hoisted(() => {
  const files = new Map<string, unknown>();
  return {
    files,
    readSettingsFile: vi.fn(async (directory: string): Promise<unknown> => files.get(directory)),
    writeSettingsFile: vi.fn(async (directory: string, value: unknown): Promise<void> => {
      files.set(directory, value);
    }),
  };
});

vi.mock('@dshai/host/storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dshai/host/storage')>();
  return {
    ...actual,
    readSettingsFile: storage.readSettingsFile,
    writeSettingsFile: storage.writeSettingsFile,
  };
});

beforeEach(() => {
  storage.files.clear();
  storage.readSettingsFile.mockClear();
  storage.writeSettingsFile.mockClear();
});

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

interface ViewBody {
  ok: boolean;
  view: {
    repository: string | null;
    home: boolean;
  };
}

type ItemsBody = { ok: boolean } & FetchItemsResult;
type DetailBody = { ok: boolean } & DetailData;

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

function routeOf(routes: Map<string, ConnectionFetchRoute>, path: string): ConnectionFetchRoute {
  const route = routes.get(path);
  expectTruthy(route, `missing route ${path}`);
  return route;
}

function withVirtualHome<T>(run: (directory: string) => Promise<T>): Promise<T> {
  return run(join('virtual', 'dsh-plugin-github-test'));
}

function jsonOutput(value: unknown): GhRunOutput {
  return ghOutput({ stdout: JSON.stringify(value) });
}

function endpointOf(spec: SubprocessSpawnSpec): string {
  const endpoint = spec.argv.at(-1);
  expectTruthy(endpoint !== undefined, 'the spawned command has an endpoint argument');
  return endpoint;
}

function routeHarness(subprocess: SubprocessLike): {
  ctx: Context;
  routes: Map<string, ConnectionFetchRoute>;
  disposers: Array<() => unknown>;
} {
  const routes = new Map<string, ConnectionFetchRoute>();
  const disposers: Array<() => unknown> = [];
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
      if (typeof dispose === 'function') disposers.push(dispose);
      return typeof dispose === 'function' ? dispose : () => {};
    },
    get(key: string): SubprocessLike | undefined {
      return key === 'subprocess' ? subprocess : undefined;
    },
    logger: { warn() {} },
  };
  return { ctx: ctx as unknown as Context, routes, disposers };
}

describe('stored repositories', () => {
  test('normalize and round-trip', async () => {
    await withVirtualHome(async (directory) => {
      const storageDirectory = configDirectory({ DSH_HOME: directory }, 'C:/fallback');
      expect(storageDirectory).toBe(join(directory, 'storages', 'dsh-plugin-github'));
      expect(await readStoredRepositories(storageDirectory)).toStrictEqual([]);

      await writeStoredRepositories(storageDirectory, ['Octo/Demo', 'octo/demo', 'https://github.com/octo/demo']);
      expect(storage.files.get(storageDirectory)).toStrictEqual({ repositories: ['Octo/Demo'] });
      expect(storage.writeSettingsFile).toHaveBeenLastCalledWith(storageDirectory, { repositories: ['Octo/Demo'] });
      expect(await readStoredRepositories(storageDirectory)).toStrictEqual(['Octo/Demo']);
    });
  });

  test('maps a storage write failure to storage-error', async () => {
    await withVirtualHome(async (directory) => {
      storage.writeSettingsFile.mockRejectedValueOnce(new Error('disk full'));
      await expect(writeStoredRepositories(configDirectory({ DSH_HOME: directory }), ['octo/demo'])).rejects.toSatisfy(
        (error) => error instanceof GitHubError && error.code === 'storage-error',
      );
    });
  });
});

describe('Host routes', () => {
  test('keep the remembered view per activation and reject invalid values', async () => {
    const { subprocess } = fakeProcessSubprocess(() => ghOutput());
    const { ctx, routes, disposers } = routeHarness(subprocess);
    apply(ctx);

    const viewRoute = routeOf(routes, ROUTES.view);
    const initial = await readJson<ViewBody>(await viewRoute.fetch(new Request(`http://127.0.0.1${ROUTES.view}`)));
    expect(initial.view).toStrictEqual({ repository: null, home: true });

    const saved = { repository: 'octo/demo', home: false };
    const saveResponse = await viewRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.view}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ view: saved }),
      }),
    );
    expect((await readJson<ViewBody>(saveResponse)).view).toStrictEqual(saved);
    expect(
      (await readJson<ViewBody>(await viewRoute.fetch(new Request(`http://127.0.0.1${ROUTES.view}`)))).view,
      'the view is remembered while the activation lives',
    ).toStrictEqual(saved);

    const invalid = await viewRoute.fetch(
      new Request(`http://127.0.0.1${ROUTES.view}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ view: { repository: '', home: false } }),
      }),
    );
    expect(invalid.status).toBe(400);
    expect((await readJson<ErrorBody>(invalid)).error.code).toBe('invalid-request');
    expect(
      (await readJson<ViewBody>(await viewRoute.fetch(new Request(`http://127.0.0.1${ROUTES.view}`)))).view,
      'an invalid save keeps the previous view',
    ).toStrictEqual(saved);

    for (const dispose of [...disposers]) await dispose();
    expect(routes.size).toBe(0);
    apply(ctx);
    expect(
      (
        await readJson<ViewBody>(
          await routeOf(routes, ROUTES.view).fetch(new Request(`http://127.0.0.1${ROUTES.view}`)),
        )
      ).view,
      'a new activation starts with no remembered view',
    ).toStrictEqual({ repository: null, home: true });
  });

  test('save repositories and serve items through the gh CLI', async (t) => {
    await withVirtualHome(async (directory) => {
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
      const storageDirectory = configDirectory({ DSH_HOME: directory });
      expect(storage.files.get(storageDirectory)).toStrictEqual({ repositories: ['octo/demo'] });
      expect(storage.writeSettingsFile).toHaveBeenLastCalledWith(storageDirectory, {
        repositories: ['octo/demo'],
      });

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
      expect('viewer' in itemsBody).toBe(false);
      expect(itemsBody.items.length).toBe(1);
      expect(itemsBody.items[0].title).toBe('Read-only first');
      expect('needsMe' in itemsBody.items[0]).toBe(false);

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
        spawned.some(
          (spec) => spec.argv.includes('auth') && spec.argv.includes('status') && spec.argv.includes(GH_HOST),
        ),
      );
    });
  });

  test('scope an items read to one configured repository', async (t) => {
    await withVirtualHome(async (directory) => {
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

      const malformed = await itemsRoute.fetch(
        new Request(`http://127.0.0.1${ROUTES.items}?state=open&repo=not-a-repo`),
      );
      expect(malformed.status).toBe(400);
      expect((await readJson<ErrorBody>(malformed)).error.code).toBe('invalid-repo');
    });
  });

  test('report an unsigned-in gh CLI and do not ask for a token', async (t) => {
    await withVirtualHome(async (directory) => {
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
      const stateBody = await readJson<StateBody>(
        await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`)),
      );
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

  test('report a missing gh executable', async (t) => {
    await withVirtualHome(async (directory) => {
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
      const stateBody = await readJson<StateBody>(
        await stateRoute.fetch(new Request(`http://127.0.0.1${ROUTES.state}`)),
      );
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
});
