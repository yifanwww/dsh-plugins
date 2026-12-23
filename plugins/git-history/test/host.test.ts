/**
 * Host-half tests for @dshai/git-history.
 *
 * The unit tests use a fake subprocess service (or a plain fake runner) to
 * pin command arguments, parsing, settings, and the route contract. The last
 * group runs the same readers against temporary Git repositories on this
 * machine when Git is available.
 */
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'vitest';
import { promisify } from 'node:util';
import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';
import type {
  SubprocessHandle,
  SubprocessOutcome,
  SubprocessRuntime,
  SubprocessSpawnSpec,
} from '@deepseek-ai/dsh-subprocess';

import * as importedGit from '../src/host/git.ts';
import * as importedIndex from '../src/host/index.ts';
import * as importedSettings from '../src/host/settings.ts';
import type { GitCommandOptions, GitRunner, GitRunOutput, RepositoryPage } from '../src/host/git.ts';
import type { Settings } from '../src/host/settings.ts';

const {
  GitError,
  cleanDiagnostic,
  createGitRunner,
  decorateCommits,
  parseLog,
  parseRefs,
  probeWorkspace,
  readRepository,
} = importedGit as unknown as typeof import('../src/host/git.ts');
const { ROUTES, apply, createRoutes } = importedIndex as unknown as typeof import('../src/host/index.ts');
const {
  DEFAULT_SETTINGS,
  normalizeStoredSettings,
  readSettings,
  settingsDirectory,
  updateSettings,
  validateSettingsPatch,
} = importedSettings as unknown as typeof import('../src/host/settings.ts');

type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

interface WorkspaceView {
  id: string;
  title: string;
  path: string;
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

interface FakeGitResult {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  lossy?: boolean;
}

type FakeGitHandler = (args: string[], cwd: string) => FakeGitResult;

const execFileAsync = promisify(execFile);
const HAS_GIT = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;

async function withTemporaryDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-plugin-git-history-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}

function refLine({
  name,
  hash,
  peeled = '',
  type = 'commit',
  symref = '',
  head = ' ',
}: {
  name: string;
  hash: string;
  peeled?: string;
  type?: string;
  symref?: string;
  head?: string;
}): string {
  return [name, hash, peeled, type, symref, head].join('\0');
}

const HASH_A = 'a'.repeat(40);
const HASH_B = 'b'.repeat(40);
const HASH_C = 'c'.repeat(40);
const HASH_D = 'd'.repeat(40);
const HASH_E = 'e'.repeat(40);
const HASH_F = 'f'.repeat(40);

const REFS_OUTPUT = `${[
  refLine({ name: 'refs/heads/main', hash: HASH_A, head: '*' }),
  refLine({ name: 'refs/heads/feature', hash: HASH_B }),
  refLine({ name: 'refs/remotes/origin/main', hash: HASH_A }),
  refLine({ name: 'refs/remotes/origin/HEAD', hash: HASH_A, symref: 'refs/remotes/origin/main' }),
  refLine({ name: 'refs/tags/v1.0', hash: HASH_C }),
  refLine({ name: 'refs/tags/v2.0', hash: HASH_D, peeled: HASH_E, type: 'tag' }),
].join('\n')}\n`;

function commitRecord({
  hash,
  parents = '',
  author = 'Alice A',
  email = 'alice@example.com',
  at = 1700000000,
  committer = author,
  commitEmail = email,
  committedAt = at,
  subject = 'Subject',
  body = '',
}: {
  hash: string;
  parents?: string;
  author?: string;
  email?: string;
  at?: number;
  committer?: string;
  commitEmail?: string;
  committedAt?: number;
  subject?: string;
  body?: string;
}): string {
  return [hash, parents, author, email, String(at), committer, commitEmail, String(committedAt), subject, body].join(
    '\0',
  );
}

function logOutput(records: readonly string[]): string {
  return records.length === 0 ? '' : `${records.join('\0')}\0`;
}

function fakeSubprocess(handler: FakeGitHandler): {
  subprocess: SubprocessLike;
  calls: SubprocessSpawnSpec[];
} {
  const calls: SubprocessSpawnSpec[] = [];
  const subprocess: SubprocessLike = {
    async resolveExecutable(command: string) {
      return command === 'git' ? 'git.exe' : command;
    },
    spawn(spec: SubprocessSpawnSpec): SubprocessHandle {
      calls.push(spec);
      let args = spec.argv.slice(1);
      let cwd = spec.cwd;
      if (args[0] === '-C') {
        cwd = args[1];
        args = args.slice(2);
      }
      const result = handler(args, cwd) ?? {};
      const stdout = result.stdout ?? '';
      const stderr = result.stderr ?? '';
      return {
        collected: {
          stdout: {
            readFrom: () => ({ text: stdout, nextOffset: stdout.length, lossy: result.lossy === true }),
          },
          stderr: {
            readFrom: () => ({ text: stderr, nextOffset: stderr.length, lossy: false }),
          },
        },
        done: Promise.resolve({ exitCode: result.exitCode ?? 0, signal: null }),
        terminate() {},
      } as unknown as SubprocessHandle;
    },
  };
  return { subprocess, calls };
}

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
  workspaces: WorkspaceView[],
): {
  ctx: Context;
  registered: Map<string, ConnectionFetchRoute>;
  warnings: string[];
} {
  const registered = new Map<string, ConnectionFetchRoute>();
  const warnings: string[] = [];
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
      return typeof dispose === 'function' ? dispose : () => {};
    },
    get(key: string): unknown {
      if (key === 'subprocess') return subprocess;
      if (key === 'workspaceRegistry') return { list: () => workspaces };
      return undefined;
    },
    logger: { warn: (message: string) => warnings.push(message) },
  };
  return { ctx: ctx as unknown as Context, registered, warnings };
}

function request(url: string, init?: RequestInit): Request {
  return new Request(`http://dsh.local${url}`, init);
}

async function readJson<T>(response: Response): Promise<{ status: number; body: T }> {
  return { status: response.status, body: (await response.json()) as T };
}

function routeOf(routes: Map<string, ConnectionFetchRoute>, path: string): ConnectionFetchRoute {
  const route = routes.get(path);
  assert.ok(route, `missing route ${path}`);
  return route;
}

function defined<T>(value: T | undefined, message: string): T {
  assert.ok(value, message);
  return value;
}

test('settings normalize, validate, and persist atomically', async () => {
  assert.deepEqual(DEFAULT_SETTINGS, { initialLoadSize: 300, loadMoreSize: 300 });
  assert.deepEqual(normalizeStoredSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeStoredSettings({ initialLoadSize: 0, loadMoreSize: 0 }), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeStoredSettings({ initialLoadSize: 120, fetchIntervalMinutes: 0 }), {
    initialLoadSize: 120,
    loadMoreSize: 300,
  });
  assert.deepEqual(normalizeStoredSettings({ initialLoadSize: 120, loadMoreSize: 40 }), {
    initialLoadSize: 120,
    loadMoreSize: 40,
  });
  assert.deepEqual(normalizeStoredSettings({ pageSize: 120, fetchIntervalMinutes: 0 }), {
    initialLoadSize: 120,
    loadMoreSize: 120,
  });
  assert.deepEqual(normalizeStoredSettings({ pageSize: 120, initialLoadSize: 50 }), {
    initialLoadSize: 50,
    loadMoreSize: 120,
  });
  assert.deepEqual(normalizeStoredSettings({ pageSize: 120, loadMoreSize: 0 }), {
    initialLoadSize: 120,
    loadMoreSize: 300,
  });
  assert.deepEqual(normalizeStoredSettings({ pageSize: 6000 }), DEFAULT_SETTINGS);

  assert.deepEqual(validateSettingsPatch({ initialLoadSize: 50 }, DEFAULT_SETTINGS), {
    initialLoadSize: 50,
    loadMoreSize: 300,
  });
  assert.deepEqual(validateSettingsPatch({ loadMoreSize: 25, pageSize: 50 }, DEFAULT_SETTINGS), {
    initialLoadSize: 300,
    loadMoreSize: 25,
  });
  assert.deepEqual(validateSettingsPatch({ fetchIntervalMinutes: 0 }, DEFAULT_SETTINGS), DEFAULT_SETTINGS);
  for (const bad of [
    { initialLoadSize: 0 },
    { initialLoadSize: 1.5 },
    { initialLoadSize: '300' },
    { initialLoadSize: 5001 },
    { loadMoreSize: 0 },
    { loadMoreSize: 1.5 },
    { loadMoreSize: '100' },
    { loadMoreSize: 5001 },
  ]) {
    assert.throws(
      () => validateSettingsPatch(bad, DEFAULT_SETTINGS),
      (error) => error instanceof GitError && error.code === 'invalid-settings',
    );
  }
  assert.throws(
    () => validateSettingsPatch(null, DEFAULT_SETTINGS),
    (error) => error instanceof GitError && error.code === 'invalid-settings',
  );

  await withTemporaryDirectory(async (directory) => {
    assert.deepEqual(await readSettings(directory), DEFAULT_SETTINGS);
    await writeFile(join(directory, 'config.json'), JSON.stringify({ pageSize: 120 }));
    assert.deepEqual(await readSettings(directory), { initialLoadSize: 120, loadMoreSize: 120 });
    const saved = await updateSettings(directory, { initialLoadSize: 25 });
    assert.deepEqual(saved, { initialLoadSize: 25, loadMoreSize: 120 });
    assert.deepEqual(JSON.parse(await readFile(join(directory, 'config.json'), 'utf8')), saved);
    assert.deepEqual(await readSettings(directory), saved);
    const updated = await updateSettings(directory, { loadMoreSize: 40 });
    assert.deepEqual(updated, { initialLoadSize: 25, loadMoreSize: 40 });
    await assert.rejects(
      () => updateSettings(directory, { loadMoreSize: 6000 }),
      (error) => error instanceof GitError && error.code === 'invalid-settings',
    );
    assert.deepEqual(await readSettings(directory), updated, 'an invalid patch does not overwrite stored settings');
  });

  assert.match(settingsDirectory({ DSH_HOME: '/custom/dsh' }, '/home/user'), /dsh-plugin-git-history$/);
  assert.equal(
    settingsDirectory({ DSH_HOME: '  ' }, '/home/user'),
    join('/home/user', '.dsh', 'storages', 'dsh-plugin-git-history'),
  );
});

test('parseRefs separates branches, remote branches, and tags and skips symbolic refs', () => {
  const refs = parseRefs(REFS_OUTPUT);
  assert.equal(refs.head, 'main');
  assert.deepEqual(refs.branches, [
    { name: 'main', hash: HASH_A, current: true },
    { name: 'feature', hash: HASH_B, current: false },
  ]);
  assert.deepEqual(refs.remotes, [{ name: 'origin/main', hash: HASH_A }]);
  assert.deepEqual(refs.tags, [
    { name: 'v1.0', hash: HASH_C, annotated: false },
    { name: 'v2.0', hash: HASH_E, annotated: true },
  ]);
  assert.deepEqual(parseRefs(''), { head: null, branches: [], remotes: [], tags: [] });
  assert.equal(parseRefs(`${refLine({ name: 'refs/heads/crlf', hash: HASH_F })}\r\n`).branches[0].name, 'crlf');
});

test('parseLog reads ten NUL-separated fields per commit', () => {
  const first = commitRecord({
    hash: HASH_A,
    parents: `${HASH_B} ${HASH_C}`,
    subject: 'Merge feature',
    body: 'Line one\nLine two\n',
    at: 1700000001,
  });
  const second = commitRecord({ hash: HASH_B, subject: 'Root', body: '' });
  const commits = parseLog(logOutput([first, second]));
  assert.equal(commits.length, 2);
  assert.deepEqual(commits[0].parents, [HASH_B, HASH_C]);
  assert.equal(commits[0].hash, HASH_A);
  assert.equal(commits[0].authorName, 'Alice A');
  assert.equal(commits[0].authorEmail, 'alice@example.com');
  assert.equal(commits[0].authorDate, 1700000001);
  assert.equal(commits[0].subject, 'Merge feature');
  assert.equal(commits[0].body, 'Line one\nLine two');
  assert.deepEqual(commits[1].parents, []);
  assert.equal(commits[1].body, '');
  assert.deepEqual(parseLog(''), []);
});

test('decorateCommits attaches refs and marks the HEAD commit as current', () => {
  const refs = parseRefs(REFS_OUTPUT);
  const [commit, feature, tagged] = decorateCommits([{ hash: HASH_A }, { hash: HASH_B }, { hash: HASH_E }], refs);
  assert.deepEqual(commit.refs, [
    { kind: 'branch', name: 'main', current: true },
    { kind: 'remote', name: 'origin/main' },
  ]);
  assert.deepEqual(feature.refs, [{ kind: 'branch', name: 'feature' }]);
  assert.deepEqual(tagged.refs, [{ kind: 'tag', name: 'v2.0' }]);
  assert.equal(commit.current, true);
  assert.equal(feature.current, undefined);
  assert.equal(tagged.current, undefined);
  const [other, head] = decorateCommits([{ hash: HASH_A }, { hash: HASH_B }], refs, HASH_B);
  assert.equal(head.current, true, 'an explicit HEAD hash wins over the checked-out branch tip');
  assert.equal(other.current, undefined);
  const empty = decorateCommits([{ hash: HASH_F }], refs);
  assert.deepEqual(empty[0].refs, []);
  assert.equal(empty[0].current, undefined);
});

test('createGitRunner runs Git through the subprocess service with prompts disabled', async () => {
  const { subprocess, calls } = fakeSubprocess(() => ({ stdout: 'ok\n' }));
  const runner = createGitRunner(subprocess);
  const output = await runner(['status', '--short'], { cwd: 'C:\\work\\repo' });
  assert.deepEqual(output, { exitCode: 0, stdout: 'ok\n', stderr: '' });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].argv, ['git.exe', '-C', 'C:\\work\\repo', 'status', '--short']);
  assert.equal(calls[0].cwd, homedir());
  assert.equal(calls[0].stdio.stdin, 'ignore');
  const env = calls[0].env;
  assert.ok(env);
  assert.equal(env.GIT_TERMINAL_PROMPT, '0');
  assert.equal(env.GCM_INTERACTIVE, 'never');
  assert.equal(env.GIT_OPTIONAL_LOCKS, '0');
  const stdout = calls[0].stdio.stdout;
  assert.ok(typeof stdout === 'object');
  assert.ok(stdout.maxBytes >= 1024 * 1024);
  assert.ok(calls[0].signal instanceof AbortSignal);

  assert.throws(
    () => createGitRunner(undefined),
    (error) => error instanceof GitError && error.code === 'git-unavailable',
  );
  await assert.rejects(
    () =>
      createGitRunner({
        resolveExecutable: async () => 'git.exe',
        spawn: () => undefined as unknown as SubprocessHandle,
      })(['status']),
    (error) => error instanceof GitError && error.code === 'git-unavailable',
  );
  const missing = {
    resolveExecutable: async () => {
      throw Object.assign(new Error('missing'), { code: 'ENOENT' });
    },
    spawn() {
      throw new Error('must not spawn');
    },
  };
  await assert.rejects(
    () => createGitRunner(missing)(['status']),
    (error) => error instanceof GitError && error.code === 'git-missing',
  );
});

test('cleanDiagnostic removes URL credentials and caps long text', () => {
  const text = cleanDiagnostic("fatal: unable to access 'https://alice:secret@example.com/repo.git/': timeout");
  assert.ok(!text.includes('secret'));
  assert.ok(!text.includes('alice:'));
  assert.match(text, /https:\/\/\*\*\*@example\.com/);
  assert.equal(cleanDiagnostic('x'.repeat(500)).length, 400);
  assert.equal(cleanDiagnostic('  a \n b  '), 'a b');
});

test('probeWorkspace uses rev-parse and recognizes work trees', async () => {
  const calls: Array<{ args: readonly string[]; options?: GitCommandOptions }> = [];
  const runner: GitRunner = async (args, options) => {
    calls.push({ args, options });
    return { exitCode: 0, stdout: 'true\nC:/work/repo\n', stderr: '' };
  };
  assert.deepEqual(await probeWorkspace(runner, 'C:\\work\\repo'), { isGitRepo: true, root: 'C:/work/repo' });
  assert.deepEqual(calls[0].args, ['rev-parse', '--is-inside-work-tree', '--show-toplevel']);
  assert.equal(calls[0].options?.cwd, 'C:\\work\\repo');

  const notRepo = async () => ({ exitCode: 128, stdout: '', stderr: 'fatal: not a git repository' });
  assert.deepEqual(await probeWorkspace(notRepo, 'C:\\work\\plain'), { isGitRepo: false });
  const bare = async () => ({ exitCode: 0, stdout: 'false\n', stderr: '' });
  assert.deepEqual(await probeWorkspace(bare, 'C:\\work\\bare.git'), { isGitRepo: false });
});

test('readRepository counts the total on the first page and skips counting on later pages', async () => {
  const commits = [
    commitRecord({ hash: HASH_A, parents: HASH_B, subject: 'Newest commit' }),
    commitRecord({ hash: HASH_B, parents: HASH_C, subject: 'Middle commit' }),
    commitRecord({ hash: HASH_C, subject: 'Oldest commit' }),
  ];
  let logArgs: readonly string[] | undefined;
  const countCalls: Array<readonly string[]> = [];
  let headArgs: readonly string[] | undefined;
  const runner: GitRunner = async (args) => {
    if (args[0] === 'for-each-ref') return { exitCode: 0, stdout: REFS_OUTPUT, stderr: '' };
    if (args[0] === 'rev-parse' && args.includes('--verify')) {
      headArgs = args;
      return { exitCode: 0, stdout: `${HASH_A}\n`, stderr: '' };
    }
    if (args[0] === 'rev-list' && args.includes('--count')) {
      countCalls.push(args);
      return { exitCode: 0, stdout: '7\n', stderr: '' };
    }
    if (args.includes('log')) {
      logArgs = args;
      return { exitCode: 0, stdout: logOutput(commits), stderr: '' };
    }
    throw new Error(`unexpected ${args.join(' ')}`);
  };
  const page = await readRepository(runner, 'C:/repo', { offset: 0, limit: 2 });
  const logged = defined(logArgs, 'git log was called');
  assert.deepEqual(headArgs, ['rev-parse', '--verify', '--quiet', 'HEAD']);
  assert.ok(logged.includes('--max-count=3'));
  assert.ok(logged.includes('--skip=0'));
  assert.ok(logged.includes('--date-order'), 'parents must follow all of their children');
  assert.ok(logged.includes('--branches'));
  assert.ok(logged.includes('--tags'));
  assert.ok(logged.includes('--remotes'));
  assert.ok(logged.includes('HEAD'));
  assert.equal(logged.includes('--all'), false);
  assert.equal(countCalls.length, 1);
  assert.ok(countCalls[0].includes('--count'));
  assert.ok(countCalls[0].includes('--branches'));
  assert.ok(countCalls[0].includes('--tags'));
  assert.ok(countCalls[0].includes('--remotes'));
  assert.ok(countCalls[0].includes('HEAD'));
  assert.equal(countCalls[0].includes('--all'), false);
  assert.equal(page.hasMore, true);
  assert.equal(page.total, 7);
  assert.equal(page.commits.length, 2);
  assert.equal(page.commits[0].hash, HASH_A);
  assert.equal(page.commits[0].current, true);
  assert.deepEqual(page.commits[0].refs, [
    { kind: 'branch', name: 'main', current: true },
    { kind: 'remote', name: 'origin/main' },
  ]);
  assert.equal(page.commits[1].hash, HASH_B);
  assert.equal(page.commits[1].current, undefined);
  assert.deepEqual(page.commits[1].refs, [{ kind: 'branch', name: 'feature' }]);
  assert.deepEqual(
    page.refs.branches.map((branch) => branch.name),
    ['main', 'feature'],
  );

  const later = await readRepository(runner, 'C:/repo', { offset: 2, limit: 2 });
  assert.ok(defined(logArgs, 'git log was called again').includes('--skip=2'));
  assert.equal(countCalls.length, 1, 'later pages do not repeat the full-history count');
  assert.equal(later.total, null);
  assert.equal(later.hasMore, true);
  assert.equal(later.commits.length, 2);
});

test('readRepository handles a repository without HEAD or refs', async () => {
  let logArgs: readonly string[] | undefined;
  let countArgs: readonly string[] | undefined;
  const runner: GitRunner = async (args) => {
    if (args[0] === 'for-each-ref') return { exitCode: 0, stdout: '', stderr: '' };
    if (args[0] === 'rev-parse') return { exitCode: 1, stdout: '', stderr: '' };
    if (args[0] === 'rev-list' && args.includes('--count')) {
      countArgs = args;
      return { exitCode: 0, stdout: '0\n', stderr: '' };
    }
    if (args.includes('log')) {
      logArgs = args;
      return { exitCode: 0, stdout: '', stderr: '' };
    }
    throw new Error(`unexpected ${args.join(' ')}`);
  };
  const page = await readRepository(runner, 'C:/empty', { offset: 0, limit: 300 });
  assert.equal(
    defined(logArgs, 'git log was called').includes('HEAD'),
    false,
    'an unborn branch must not be passed to git log',
  );
  assert.equal(
    defined(countArgs, 'git rev-list was called').includes('HEAD'),
    false,
    'an unborn branch must not be passed to git rev-list',
  );
  assert.deepEqual(page.commits, []);
  assert.equal(page.hasMore, false);
  assert.equal(page.total, 0);
  assert.deepEqual(page.refs, { head: null, branches: [], remotes: [], tags: [] });
});

function fixtureCommits() {
  const hashes = ['1', '2', '3'].map((digit) => digit.repeat(40));
  return [
    commitRecord({ hash: hashes[0], parents: hashes[1], subject: 'Newest commit', at: 1700000300 }),
    commitRecord({ hash: hashes[1], parents: hashes[2], subject: 'Middle commit', at: 1700000200 }),
    commitRecord({ hash: hashes[2], subject: 'First commit', at: 1700000100 }),
  ];
}

test('Host routes: state, settings, and commits against a fake Git', async () => {
  await withTemporaryDirectory(async (directory) => {
    const workspacePath = 'C:\\work\\repo';
    const plainPath = 'C:\\work\\plain';
    const commits = fixtureCommits();
    const handler = makeFakeRepo(workspacePath, { commits });
    const { subprocess } = fakeSubprocess(handler);
    const workspaces = [
      { id: 'ws-git', title: 'Repo', path: workspacePath },
      { id: 'ws-plain', title: 'Plain folder', path: plainPath },
    ];
    const { ctx, warnings } = routeContext(subprocess, workspaces);
    const routes = new Map(createRoutes(ctx, directory).map((route) => [route.path, route]));

    const state = await readJson<StateBody>(await routeOf(routes, ROUTES.state).fetch(request(ROUTES.state)));
    assert.equal(state.status, 200);
    assert.equal(state.body.ok, true);
    assert.deepEqual(state.body.settings, DEFAULT_SETTINGS);
    assert.deepEqual(state.body.workspaces, [
      { id: 'ws-git', title: 'Repo', path: workspacePath, isGitRepo: true, root: workspacePath.replaceAll('\\', '/') },
      { id: 'ws-plain', title: 'Plain folder', path: plainPath, isGitRepo: false },
    ]);

    const loaded = await readJson<SettingsBody>(await routeOf(routes, ROUTES.settings).fetch(request(ROUTES.settings)));
    assert.deepEqual(loaded.body.settings, DEFAULT_SETTINGS);

    const saved = await readJson<SettingsBody>(
      await routeOf(routes, ROUTES.settings).fetch(
        request(ROUTES.settings, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ settings: { initialLoadSize: 2, loadMoreSize: 1 } }),
        }),
      ),
    );
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.settings, { initialLoadSize: 2, loadMoreSize: 1 });
    assert.deepEqual(await readSettings(directory), { initialLoadSize: 2, loadMoreSize: 1 });
    assert.equal(warnings.length, 0);

    const invalid = await readJson<ErrorBody>(
      await routeOf(routes, ROUTES.settings).fetch(
        request(ROUTES.settings, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ settings: { initialLoadSize: 0, loadMoreSize: 1 } }),
        }),
      ),
    );
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, 'invalid-settings');
    assert.deepEqual(await readSettings(directory), { initialLoadSize: 2, loadMoreSize: 1 });

    const invalidMore = await readJson<ErrorBody>(
      await routeOf(routes, ROUTES.settings).fetch(
        request(ROUTES.settings, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ settings: { initialLoadSize: 2, loadMoreSize: 5001 } }),
        }),
      ),
    );
    assert.equal(invalidMore.status, 400);
    assert.equal(invalidMore.body.error.code, 'invalid-settings');
    assert.deepEqual(await readSettings(directory), { initialLoadSize: 2, loadMoreSize: 1 });

    const first = await readJson<CommitsBody>(
      await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-git&offset=0`)),
    );
    assert.equal(first.status, 200);
    assert.equal(first.body.offset, 0);
    assert.equal(first.body.limit, 2);
    assert.equal(first.body.hasMore, true);
    assert.equal(first.body.total, 3);
    assert.equal(first.body.commits.length, 2);
    assert.equal(first.body.commits[0].subject, 'Newest commit');
    assert.equal(first.body.workspace.id, 'ws-git');
    assert.equal(first.body.root, workspacePath.replaceAll('\\', '/'));
    assert.deepEqual(first.body.settings, { initialLoadSize: 2, loadMoreSize: 1 });

    const second = await readJson<CommitsBody>(
      await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-git&offset=2`)),
    );
    assert.equal(second.status, 200);
    assert.equal(second.body.offset, 2);
    assert.equal(second.body.limit, 1);
    assert.deepEqual(second.body.settings, { initialLoadSize: 2, loadMoreSize: 1 });
    assert.equal(second.body.hasMore, false);
    assert.equal(second.body.total, null);
    assert.equal(second.body.commits.length, 1);
    assert.equal(second.body.commits[0].subject, 'First commit');

    const badOffset = await readJson<ErrorBody>(
      await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-git&offset=-1`)),
    );
    assert.equal(badOffset.status, 400);
    assert.equal(badOffset.body.error.code, 'invalid-offset');

    const missing = await readJson<ErrorBody>(
      await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=missing`)),
    );
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'workspace-not-found');

    const plain = await readJson<ErrorBody>(
      await routeOf(routes, ROUTES.commits).fetch(request(`${ROUTES.commits}?workspaceId=ws-plain`)),
    );
    assert.equal(plain.status, 400);
    assert.equal(plain.body.error.code, 'not-a-repository');
  });
});

test('Host routes fail clearly when Git is missing and apply registers all three routes', async () => {
  const { subprocess } = fakeSubprocess(() => ({}));
  subprocess.resolveExecutable = async () => {
    throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  };
  await withTemporaryDirectory(async (directory) => {
    const { ctx, warnings } = routeContext(subprocess, [{ id: 'ws-git', title: 'Repo', path: 'C:\\work\\repo' }]);
    const routes = new Map(createRoutes(ctx, directory).map((route) => [route.path, route]));
    const state = await readJson<ErrorBody>(await routeOf(routes, ROUTES.state).fetch(request(ROUTES.state)));
    assert.equal(state.status, 502);
    assert.equal(state.body.error.code, 'git-missing');
    assert.equal(warnings.length, 0);
  });

  const { subprocess: okSubprocess } = fakeSubprocess(makeFakeRepo('C:\\work\\repo', { commits: fixtureCommits() }));
  const { ctx, registered } = routeContext(okSubprocess, []);
  apply(ctx);
  assert.deepEqual([...registered.keys()].sort(), Object.values(ROUTES).sort());
  assert.deepEqual(routeOf(registered, ROUTES.commits).methods, ['GET']);
  assert.deepEqual(routeOf(registered, ROUTES.settings).methods, ['GET', 'POST']);
});

test(
  'probeWorkspace and readRepository run against real temporary repositories',
  { skip: !HAS_GIT, timeout: 60_000 },
  async (t) => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-plugin-git-history-git-'));
    t.onTestFinished(async () => {
      await rm(root, { recursive: true, force: true, maxRetries: 3 });
    });

    const git = (cwd: string, args: readonly string[], env: NodeJS.ProcessEnv = {}): string =>
      execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...env },
      }).trim();

    const repo = join(root, 'repo');
    const remote = join(root, 'remote.git');
    await mkdir(repo);
    git(repo, ['init', '-b', 'main']);
    git(repo, ['config', 'user.name', 'Alice A']);
    git(repo, ['config', 'user.email', 'alice@example.com']);
    await writeFile(join(repo, 'a.txt'), 'one\n');
    git(repo, ['add', 'a.txt']);
    git(repo, ['commit', '-m', 'first commit', '-m', 'Body line 1.\nBody line 2.']);
    const c1 = git(repo, ['rev-parse', 'HEAD']);
    git(repo, ['tag', 'v1.0']);

    await writeFile(join(repo, 'b.txt'), 'two\n');
    git(repo, ['add', 'b.txt']);
    git(repo, ['commit', '-m', 'second commit']);
    const c2 = git(repo, ['rev-parse', 'HEAD']);

    git(repo, ['checkout', '-b', 'feature']);
    await writeFile(join(repo, 'c.txt'), 'three\n');
    git(repo, ['add', 'c.txt']);
    git(repo, ['commit', '-m', 'feature commit']);
    const c3 = git(repo, ['rev-parse', 'HEAD']);
    git(repo, ['tag', '-a', 'v2.0', '-m', 'release 2']);

    git(repo, ['checkout', 'main']);
    await writeFile(join(repo, 'd.txt'), 'four\n');
    git(repo, ['add', 'd.txt']);
    git(repo, ['commit', '-m', 'main after feature']);
    const c4 = git(repo, ['rev-parse', 'HEAD']);

    git(root, ['init', '--bare', 'remote.git']);
    git(remote, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
    git(repo, ['remote', 'add', 'origin', remote]);
    git(repo, ['push', '-u', 'origin', 'main']);
    git(repo, ['push', 'origin', 'feature']);
    git(repo, ['push', 'origin', '--tags']);
    git(repo, ['fetch', 'origin']);
    git(repo, ['remote', 'set-head', 'origin', '-a']);

    const runner: GitRunner = async (args, { cwd } = {}) => {
      try {
        const result = await execFileAsync('git', args, {
          cwd,
          encoding: 'utf8',
          maxBuffer: 32 * 1024 * 1024,
          windowsHide: true,
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        });
        return { exitCode: 0, stdout: result.stdout, stderr: result.stderr };
      } catch (error) {
        const failure = error as { code?: unknown; stdout?: unknown; stderr?: unknown; message?: unknown };
        return {
          exitCode: typeof failure.code === 'number' ? failure.code : 1,
          stdout: typeof failure.stdout === 'string' ? failure.stdout : '',
          stderr: typeof failure.stderr === 'string' ? failure.stderr : String(failure.message),
        };
      }
    };

    const probe = await probeWorkspace(runner, repo);
    assert.equal(probe.isGitRepo, true);
    assert.equal(resolve(probe.root), resolve(repo));

    const plain = join(root, 'plain');
    await mkdir(plain);
    assert.deepEqual(await probeWorkspace(runner, plain), { isGitRepo: false });

    const empty = join(root, 'empty');
    await mkdir(empty);
    git(empty, ['init', '-b', 'main']);
    assert.equal((await probeWorkspace(runner, empty)).isGitRepo, true);
    const emptyPage = await readRepository(runner, empty, { offset: 0, limit: 300 });
    assert.deepEqual(emptyPage.commits, []);
    assert.equal(emptyPage.hasMore, false);
    assert.equal(emptyPage.total, 0);
    assert.deepEqual(emptyPage.refs.branches, []);

    const all = await readRepository(runner, repo, { offset: 0, limit: 50 });
    assert.equal(all.hasMore, false);
    assert.equal(all.total, 4);
    assert.equal(all.refs.head, 'main');
    assert.deepEqual(all.refs.branches.map((branch) => branch.name).sort(), ['feature', 'main']);
    assert.deepEqual(all.refs.remotes.map((entry) => entry.name).sort(), ['origin/feature', 'origin/main']);
    const tags = new Map(all.refs.tags.map((tag) => [tag.name, tag]));
    const tagOf = (name: string) => defined(tags.get(name), `tag ${name} exists`);
    assert.equal(tagOf('v1.0').hash, c1);
    assert.equal(tagOf('v1.0').annotated, false);
    assert.equal(tagOf('v2.0').hash, c3);
    assert.equal(tagOf('v2.0').annotated, true);

    assert.equal(all.commits.length, 4);
    const byHash = new Map(all.commits.map((commit) => [commit.hash, commit]));
    const commitOf = (hash: string) => defined(byHash.get(hash), `commit ${hash} exists`);
    assert.deepEqual([...byHash.keys()].sort(), [c1, c2, c3, c4].sort());
    assert.equal(commitOf(c1).subject, 'first commit');
    assert.equal(commitOf(c1).body, 'Body line 1.\nBody line 2.');
    assert.deepEqual(commitOf(c1).parents, []);
    assert.equal(commitOf(c1).authorName, 'Alice A');
    assert.equal(commitOf(c1).authorEmail, 'alice@example.com');
    assert.ok(commitOf(c1).authorDate > 0);
    assert.deepEqual(commitOf(c1).refs, [{ kind: 'tag', name: 'v1.0' }]);
    assert.deepEqual(commitOf(c4).parents, [c2]);

    const featureRefs = commitOf(c3).refs;
    assert.ok(featureRefs.some((ref) => ref.kind === 'branch' && ref.name === 'feature'));
    assert.ok(featureRefs.some((ref) => ref.kind === 'remote' && ref.name === 'origin/feature'));
    assert.ok(featureRefs.some((ref) => ref.kind === 'tag' && ref.name === 'v2.0'));
    const mainRefs = commitOf(c4).refs;
    assert.ok(mainRefs.some((ref) => ref.kind === 'branch' && ref.name === 'main' && ref.current === true));
    assert.ok(mainRefs.some((ref) => ref.kind === 'remote' && ref.name === 'origin/main'));
    assert.equal(commitOf(c4).current, true);
    for (const hash of [c1, c2, c3]) assert.equal(commitOf(hash).current, undefined);

    const page1 = await readRepository(runner, repo, { offset: 0, limit: 2 });
    const page2 = await readRepository(runner, repo, { offset: 2, limit: 2 });
    const page3 = await readRepository(runner, repo, { offset: 4, limit: 2 });
    assert.equal(page1.hasMore, true);
    assert.equal(page1.total, 4);
    assert.equal(page1.commits.length, 2);
    assert.equal(page2.hasMore, false);
    assert.equal(page2.total, null);
    assert.equal(page2.commits.length, 2);
    assert.equal(page3.hasMore, false);
    assert.equal(page3.total, null);
    assert.equal(page3.commits.length, 0);
    assert.deepEqual(
      [...page1.commits, ...page2.commits].map((commit) => commit.hash),
      all.commits.map((commit) => commit.hash),
    );

    const indexByHash = new Map(all.commits.map((commit, index) => [commit.hash, index]));
    for (const commit of all.commits) {
      for (const parent of commit.parents) {
        assert.ok(
          (indexByHash.get(parent) ?? -1) > (indexByHash.get(commit.hash) ?? -1),
          'date order keeps every parent after its children',
        );
      }
    }

    git(repo, ['checkout', '--detach', c2]);
    const detached = await readRepository(runner, repo, { offset: 0, limit: 50 });
    const detachedByHash = new Map(detached.commits.map((commit) => [commit.hash, commit]));
    assert.equal(
      detached.refs.branches.some((branch) => branch.current),
      false,
    );
    assert.equal(
      defined(detachedByHash.get(c2), 'the detached HEAD commit exists').current,
      true,
      'a detached HEAD still names the current commit',
    );
    for (const hash of [c1, c3, c4]) {
      assert.equal(defined(detachedByHash.get(hash), `commit ${hash} exists`).current, undefined);
    }
    assert.equal(detached.total, 4);

    await writeFile(join(repo, 'e.txt'), 'five\n');
    git(repo, ['add', 'e.txt']);
    git(repo, ['commit', '-m', 'detached commit']);
    const c5 = git(repo, ['rev-parse', 'HEAD']);
    const detachedWithCommit = await readRepository(runner, repo, { offset: 0, limit: 50 });
    assert.equal(detachedWithCommit.total, 5, 'commits reachable only from a detached HEAD count too');
    assert.equal(detachedWithCommit.hasMore, false);
    assert.deepEqual(detachedWithCommit.commits.map((commit) => commit.hash).sort(), [c1, c2, c3, c4, c5].sort());
  },
);
