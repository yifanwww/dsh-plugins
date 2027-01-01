import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { expectTruthy } from '@dshai/test-support/assertions';
import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';

import { ROUTES, apply, createRoutes } from '../index.js';
import { DEFAULT_SETTINGS, readSettings } from '../settings.js';
import type { RepositoryPage } from '../git.js';
import type { Settings } from '../settings.js';
import { HASH_A, REFS_OUTPUT, commitRecord, fakeSubprocess, logOutput } from './helpers.js';
import type { FakeGitHandler, SubprocessLike } from './helpers.js';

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

interface WorkspaceView {
  id: string;
  title: string;
  path: string;
}

interface WorkspaceRecord {
  id: string;
  title: string;
  defaultEnvironmentId: string;
}

interface WorkspaceEnvironment {
  mainDirectory(id: string): string;
}

interface StateBody {
  ok: boolean;
  settings: Settings;
  workspaces: Array<WorkspaceView & ({ isGitRepo: true; root: string } | { isGitRepo: false })>;
}

interface SettingsBody {
  ok: boolean;
  settings: Settings;
}

interface ViewBody {
  ok: boolean;
  view: {
    workspaceId: string | null;
    history: {
      workspaceId: string;
      commits: unknown[];
      hasMore: boolean;
      total: number | null;
      nextOffset: number;
    } | null;
    scrollTop: number;
  };
}

interface ErrorBody {
  ok: boolean;
  error: {
    code: string;
    message?: string;
  };
}

type CommitsBody = {
  ok: boolean;
  workspace: WorkspaceView;
  root: string;
  offset: number;
  limit: number;
  settings: Settings;
} & RepositoryPage;

function makeFakeRepo(
  workspacePath: string,
  { commits, refs = REFS_OUTPUT }: { commits: readonly string[]; refs?: string },
): FakeGitHandler {
  return (args: string[], cwd: string) => {
    if (cwd !== workspacePath) {
      if (args.includes('--is-inside-work-tree')) {
        return { exitCode: 128, stderr: 'fatal: not a git repository (or any of the parent directories): .git\n' };
      }
      return { exitCode: 1, stderr: 'unexpected cwd' };
    }
    if (args[0] === 'rev-parse' && args.includes('--is-inside-work-tree')) {
      return { stdout: `true\n${workspacePath.replaceAll('\\', '/')}\n` };
    }
    if (args[0] === 'for-each-ref') return { stdout: refs };
    if (args[0] === 'rev-parse' && args.includes('--verify')) return { stdout: `${HASH_A}\n` };
    if (args[0] === 'rev-list' && args.includes('--count')) return { stdout: `${commits.length}\n` };
    if (args.includes('log')) {
      const max = Number(args.find((arg) => arg.startsWith('--max-count='))?.split('=')[1] ?? '300');
      const skip = Number(args.find((arg) => arg.startsWith('--skip='))?.split('=')[1] ?? '0');
      return { stdout: logOutput(commits.slice(skip, skip + max)) };
    }
    return { exitCode: 1, stderr: `unexpected git args: ${args.join(' ')}` };
  };
}

function routeContext(
  subprocess: SubprocessLike,
  workspaces: WorkspaceRecord[],
  environments: WorkspaceEnvironment = { mainDirectory: () => '' },
): {
  ctx: Context;
  registered: Map<string, ConnectionFetchRoute>;
  warnings: string[];
  disposers: Array<() => unknown>;
} {
  const registered = new Map<string, ConnectionFetchRoute>();
  const warnings: string[] = [];
  const disposers: Array<() => unknown> = [];
  const ctx = {
    connection: {
      fetch: {
        register(route: ConnectionFetchRoute) {
          registered.set(route.path, route);
          return async () => {
            registered.delete(route.path);
          };
        },
      },
    },
    effect(run: () => void | (() => void)) {
      const dispose = run();
      if (typeof dispose === 'function') disposers.push(dispose);
      return typeof dispose === 'function' ? dispose : () => {};
    },
    get(key: string): unknown {
      if (key === 'subprocess') return subprocess;
      if (key === 'workspaceRegistry') return { list: () => workspaces, environments };
      return undefined;
    },
    logger: { warn: (message: string) => warnings.push(message) },
  };
  return { ctx: ctx as unknown as Context, registered, warnings, disposers };
}

function workspaceRegistryFixture(entries: readonly { id: string; title: string; path: string }[]): {
  workspaces: WorkspaceRecord[];
  environments: WorkspaceEnvironment;
} {
  const directories = new Map(entries.map((entry) => [`env-${entry.id}`, entry.path]));
  return {
    workspaces: entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      defaultEnvironmentId: `env-${entry.id}`,
    })),
    environments: {
      mainDirectory(id) {
        const path = directories.get(id);
        if (path === undefined) throw new Error(`unknown environment ${id}`);
        return path;
      },
    },
  };
}

function request(url: string, init?: RequestInit): Request {
  return new Request(`http://dsh.local${url}`, init);
}

async function readJson<T>(response: Response): Promise<{ status: number; body: T }> {
  return { status: response.status, body: (await response.json()) as T };
}

function routeOf(routes: Map<string, ConnectionFetchRoute>, path: string): ConnectionFetchRoute {
  const route = routes.get(path);
  expectTruthy(route, `missing route ${path}`);
  return route;
}

function withVirtualStorage<T>(run: (directory: string) => Promise<T>): Promise<T> {
  return run(join('virtual', 'dsh-plugin-git-history-host'));
}

function fixtureCommits() {
  const hashes = ['1', '2', '3'].map((digit) => digit.repeat(40));
  return [
    commitRecord({ hash: hashes[0], parents: hashes[1], subject: 'Newest commit', at: 1700000300 }),
    commitRecord({ hash: hashes[1], parents: hashes[2], subject: 'Middle commit', at: 1700000200 }),
    commitRecord({ hash: hashes[2], subject: 'First commit', at: 1700000100 }),
  ];
}

describe('Host routes', () => {
  test('state, settings, and commits against a fake Git', async () => {
    await withVirtualStorage(async (directory) => {
      const workspacePath = 'C:\\work\\repo';
      const plainPath = 'C:\\work\\plain';
      const commits = fixtureCommits();
      const handler = makeFakeRepo(workspacePath, { commits });
      const { subprocess } = fakeSubprocess(handler);
      const { workspaces, environments } = workspaceRegistryFixture([
        { id: 'ws-git', title: 'Repo', path: workspacePath },
        { id: 'ws-plain', title: 'Plain folder', path: plainPath },
      ]);
      const { ctx, warnings } = routeContext(subprocess, workspaces, environments);
      const routes = new Map(createRoutes(ctx, directory).map((route) => [route.path, route]));

      const state = await readJson<StateBody>(await routeOf(routes, ROUTES.state).fetch(request(ROUTES.state)));
      expect(state.status).toBe(200);
      expect(state.body.ok).toBe(true);
      expect(state.body.settings).toStrictEqual(DEFAULT_SETTINGS);
      expect(state.body.workspaces).toStrictEqual([
        {
          id: 'ws-git',
          title: 'Repo',
          path: workspacePath,
          isGitRepo: true,
          root: workspacePath.replaceAll('\\', '/'),
        },
        { id: 'ws-plain', title: 'Plain folder', path: plainPath, isGitRepo: false },
      ]);

      const loaded = await readJson<SettingsBody>(
        await routeOf(routes, ROUTES.settings).fetch(request(ROUTES.settings)),
      );
      expect(loaded.body.settings).toStrictEqual(DEFAULT_SETTINGS);

      const saved = await readJson<SettingsBody>(
        await routeOf(routes, ROUTES.settings).fetch(
          request(ROUTES.settings, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ settings: { initialLoadSize: 2, loadMoreSize: 1 } }),
          }),
        ),
      );
      expect(saved.status).toBe(200);
      expect(saved.body.settings).toStrictEqual({ initialLoadSize: 2, loadMoreSize: 1 });
      expect(await readSettings(directory)).toStrictEqual({ initialLoadSize: 2, loadMoreSize: 1 });
      expect(warnings.length).toBe(0);

      const invalid = await readJson<ErrorBody>(
        await routeOf(routes, ROUTES.settings).fetch(
          request(ROUTES.settings, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ settings: { initialLoadSize: 0, loadMoreSize: 1 } }),
          }),
        ),
      );
      expect(invalid.status).toBe(400);
      expect(invalid.body.error.code).toBe('invalid-settings');
      expect(await readSettings(directory)).toStrictEqual({ initialLoadSize: 2, loadMoreSize: 1 });

      const invalidMore = await readJson<ErrorBody>(
        await routeOf(routes, ROUTES.settings).fetch(
          request(ROUTES.settings, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ settings: { initialLoadSize: 2, loadMoreSize: 5001 } }),
          }),
        ),
      );
      expect(invalidMore.status).toBe(400);
      expect(invalidMore.body.error.code).toBe('invalid-settings');
      expect(await readSettings(directory)).toStrictEqual({ initialLoadSize: 2, loadMoreSize: 1 });

      const first = await readJson<CommitsBody>(
        await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-git&offset=0`)),
      );
      expect(first.status).toBe(200);
      expect(first.body.offset).toBe(0);
      expect(first.body.limit).toBe(2);
      expect(first.body.hasMore).toBe(true);
      expect(first.body.total).toBe(3);
      expect(first.body.commits.length).toBe(2);
      expect(first.body.commits[0].subject).toBe('Newest commit');
      expect(first.body.workspace.id).toBe('ws-git');
      expect(first.body.root).toBe(workspacePath.replaceAll('\\', '/'));
      expect(first.body.settings).toStrictEqual({ initialLoadSize: 2, loadMoreSize: 1 });

      const second = await readJson<CommitsBody>(
        await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-git&offset=2`)),
      );
      expect(second.status).toBe(200);
      expect(second.body.offset).toBe(2);
      expect(second.body.limit).toBe(1);
      expect(second.body.settings).toStrictEqual({ initialLoadSize: 2, loadMoreSize: 1 });
      expect(second.body.hasMore).toBe(false);
      expect(second.body.total).toBe(null);
      expect(second.body.commits.length).toBe(1);
      expect(second.body.commits[0].subject).toBe('First commit');

      const badOffset = await readJson<ErrorBody>(
        await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-git&offset=-1`)),
      );
      expect(badOffset.status).toBe(400);
      expect(badOffset.body.error.code).toBe('invalid-offset');

      const missing = await readJson<ErrorBody>(
        await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=missing`)),
      );
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('workspace-not-found');

      const plain = await readJson<ErrorBody>(
        await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-plain`)),
      );
      expect(plain.status).toBe(400);
      expect(plain.body.error.code).toBe('not-a-repository');
    });
  });

  test('fail clearly when Git is missing and apply registers all four routes', async () => {
    const { subprocess } = fakeSubprocess(() => ({}));
    subprocess.resolveExecutable = async () => {
      throw Object.assign(new Error('missing'), { code: 'ENOENT' });
    };
    await withVirtualStorage(async (directory) => {
      const { workspaces, environments } = workspaceRegistryFixture([
        { id: 'ws-git', title: 'Repo', path: 'C:\\work\\repo' },
      ]);
      const { ctx, warnings } = routeContext(subprocess, workspaces, environments);
      const routes = new Map(createRoutes(ctx, directory).map((route) => [route.path, route]));
      const state = await readJson<ErrorBody>(await routeOf(routes, ROUTES.state).fetch(request(ROUTES.state)));
      expect(state.status).toBe(502);
      expect(state.body.error.code).toBe('git-missing');
      expect(warnings.length).toBe(0);
    });

    const { subprocess: okSubprocess } = fakeSubprocess(makeFakeRepo('C:\\work\\repo', { commits: fixtureCommits() }));
    const { ctx, registered, disposers } = routeContext(okSubprocess, []);
    apply(ctx);
    expect([...registered.keys()].sort()).toStrictEqual(Object.values(ROUTES).sort());
    expect(routeOf(registered, ROUTES.commits).methods).toStrictEqual(['GET']);
    expect(routeOf(registered, ROUTES.settings).methods).toStrictEqual(['GET', 'POST']);
    expect(routeOf(registered, ROUTES.view).methods).toStrictEqual(['GET', 'POST']);

    const saved = {
      workspaceId: 'ws-git',
      history: { workspaceId: 'ws-git', commits: [], hasMore: false, total: 0, nextOffset: 0 },
      scrollTop: 42,
    };
    const viewRoute = routeOf(registered, ROUTES.view);
    const saveResponse = await viewRoute.fetch(
      request(ROUTES.view, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ view: saved }),
      }),
    );
    expect((await readJson<ViewBody>(saveResponse)).body.view).toStrictEqual(saved);
    expect(
      (await readJson<ViewBody>(await viewRoute.fetch(request(ROUTES.view)))).body.view,
      'the view is remembered while the activation lives',
    ).toStrictEqual(saved);

    const invalid = await readJson<ErrorBody>(
      await viewRoute.fetch(
        request(ROUTES.view, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ view: { workspaceId: 7 } }),
        }),
      ),
    );
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('invalid-request');
    expect(
      (await readJson<ViewBody>(await viewRoute.fetch(request(ROUTES.view)))).body.view,
      'an invalid save keeps the previous view',
    ).toStrictEqual(saved);

    for (const dispose of [...disposers]) await dispose();
    expect(registered.size).toBe(0);
    apply(ctx);
    expect(
      (await readJson<ViewBody>(await routeOf(registered, ROUTES.view).fetch(request(ROUTES.view)))).body.view,
      'a new activation starts with no remembered view',
    ).toStrictEqual({ workspaceId: null, history: null, scrollTop: 0 });
  });

  test('reports a workspace whose default environment has no readable directory', async () => {
    const { subprocess } = fakeSubprocess(() => ({}));
    await withVirtualStorage(async (directory) => {
      const { ctx } = routeContext(
        subprocess,
        [{ id: 'ws-missing', title: 'Missing folder', defaultEnvironmentId: 'env-missing' }],
        {
          mainDirectory() {
            throw new Error('environment record is missing');
          },
        },
      );
      const routes = new Map(createRoutes(ctx, directory).map((route) => [route.path, route]));
      const state = await readJson<StateBody>(await routeOf(routes, ROUTES.state).fetch(request(ROUTES.state)));
      expect(state.status).toBe(200);
      expect(state.body.workspaces).toStrictEqual([
        { id: 'ws-missing', title: 'Missing folder', path: '', isGitRepo: false },
      ]);
    });
  });
});
