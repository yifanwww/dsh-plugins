/**
 * Host-half tests for @dshai/git-history.
 *
 * The unit tests use a fake subprocess service (or a plain fake runner) to
 * pin command arguments, parsing, settings, and the route contract. The last
 * group runs the same readers against temporary Git repositories on this
 * machine when Git is available.
 */
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.ts';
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
  expectTruthy(route, `missing route ${path}`);
  return route;
}

function defined<T>(value: T | undefined, message: string): T {
  expectTruthy(value, message);
  return value;
}

test('settings normalize, validate, and persist atomically', async () => {
  expect(DEFAULT_SETTINGS).toStrictEqual({ initialLoadSize: 300, loadMoreSize: 300 });
  expect(normalizeStoredSettings(undefined)).toStrictEqual(DEFAULT_SETTINGS);
  expect(normalizeStoredSettings({ initialLoadSize: 0, loadMoreSize: 0 })).toStrictEqual(DEFAULT_SETTINGS);
  expect(normalizeStoredSettings({ initialLoadSize: 120, fetchIntervalMinutes: 0 })).toStrictEqual({
    initialLoadSize: 120,
    loadMoreSize: 300,
  });
  expect(normalizeStoredSettings({ initialLoadSize: 120, loadMoreSize: 40 })).toStrictEqual({
    initialLoadSize: 120,
    loadMoreSize: 40,
  });
  expect(normalizeStoredSettings({ pageSize: 120, fetchIntervalMinutes: 0 })).toStrictEqual({
    initialLoadSize: 120,
    loadMoreSize: 120,
  });
  expect(normalizeStoredSettings({ pageSize: 120, initialLoadSize: 50 })).toStrictEqual({
    initialLoadSize: 50,
    loadMoreSize: 120,
  });
  expect(normalizeStoredSettings({ pageSize: 120, loadMoreSize: 0 })).toStrictEqual({
    initialLoadSize: 120,
    loadMoreSize: 300,
  });
  expect(normalizeStoredSettings({ pageSize: 6000 })).toStrictEqual(DEFAULT_SETTINGS);

  expect(validateSettingsPatch({ initialLoadSize: 50 }, DEFAULT_SETTINGS)).toStrictEqual({
    initialLoadSize: 50,
    loadMoreSize: 300,
  });
  expect(validateSettingsPatch({ loadMoreSize: 25, pageSize: 50 }, DEFAULT_SETTINGS)).toStrictEqual({
    initialLoadSize: 300,
    loadMoreSize: 25,
  });
  expect(validateSettingsPatch({ fetchIntervalMinutes: 0 }, DEFAULT_SETTINGS)).toStrictEqual(DEFAULT_SETTINGS);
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
    expect(() => validateSettingsPatch(bad, DEFAULT_SETTINGS)).toThrow(
      expect.toSatisfy((error) => error instanceof GitError && error.code === 'invalid-settings'),
    );
  }
  expect(() => validateSettingsPatch(null, DEFAULT_SETTINGS)).toThrow(
    expect.toSatisfy((error) => error instanceof GitError && error.code === 'invalid-settings'),
  );

  await withTemporaryDirectory(async (directory) => {
    expect(await readSettings(directory)).toStrictEqual(DEFAULT_SETTINGS);
    await writeFile(join(directory, 'config.json'), JSON.stringify({ pageSize: 120 }));
    expect(await readSettings(directory)).toStrictEqual({ initialLoadSize: 120, loadMoreSize: 120 });
    const saved = await updateSettings(directory, { initialLoadSize: 25 });
    expect(saved).toStrictEqual({ initialLoadSize: 25, loadMoreSize: 120 });
    expect(JSON.parse(await readFile(join(directory, 'config.json'), 'utf8'))).toStrictEqual(saved);
    expect(await readSettings(directory)).toStrictEqual(saved);
    const updated = await updateSettings(directory, { loadMoreSize: 40 });
    expect(updated).toStrictEqual({ initialLoadSize: 25, loadMoreSize: 40 });
    await expect(() => updateSettings(directory, { loadMoreSize: 6000 })).rejects.toSatisfy(
      (error) => error instanceof GitError && error.code === 'invalid-settings',
    );
    expect(await readSettings(directory), 'an invalid patch does not overwrite stored settings').toStrictEqual(updated);
  });

  expect(settingsDirectory({ DSH_HOME: '/custom/dsh' }, '/home/user')).toMatch(/dsh-plugin-git-history$/);
  expect(settingsDirectory({ DSH_HOME: '  ' }, '/home/user')).toBe(
    join('/home/user', '.dsh', 'storages', 'dsh-plugin-git-history'),
  );
});

test('parseRefs separates branches, remote branches, and tags and skips symbolic refs', () => {
  const refs = parseRefs(REFS_OUTPUT);
  expect(refs.head).toBe('main');
  expect(refs.branches).toStrictEqual([
    { name: 'main', hash: HASH_A, current: true },
    { name: 'feature', hash: HASH_B, current: false },
  ]);
  expect(refs.remotes).toStrictEqual([{ name: 'origin/main', hash: HASH_A }]);
  expect(refs.tags).toStrictEqual([
    { name: 'v1.0', hash: HASH_C, annotated: false },
    { name: 'v2.0', hash: HASH_E, annotated: true },
  ]);
  expect(parseRefs('')).toStrictEqual({ head: null, branches: [], remotes: [], tags: [] });
  expect(parseRefs(`${refLine({ name: 'refs/heads/crlf', hash: HASH_F })}\r\n`).branches[0].name).toBe('crlf');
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
  expect(commits.length).toBe(2);
  expect(commits[0].parents).toStrictEqual([HASH_B, HASH_C]);
  expect(commits[0].hash).toBe(HASH_A);
  expect(commits[0].authorName).toBe('Alice A');
  expect(commits[0].authorEmail).toBe('alice@example.com');
  expect(commits[0].authorDate).toBe(1700000001);
  expect(commits[0].subject).toBe('Merge feature');
  expect(commits[0].body).toBe('Line one\nLine two');
  expect(commits[1].parents).toStrictEqual([]);
  expect(commits[1].body).toBe('');
  expect(parseLog('')).toStrictEqual([]);
});

test('decorateCommits attaches refs and marks the HEAD commit as current', () => {
  const refs = parseRefs(REFS_OUTPUT);
  const [commit, feature, tagged] = decorateCommits([{ hash: HASH_A }, { hash: HASH_B }, { hash: HASH_E }], refs);
  expect(commit.refs).toStrictEqual([
    { kind: 'branch', name: 'main', current: true },
    { kind: 'remote', name: 'origin/main' },
  ]);
  expect(feature.refs).toStrictEqual([{ kind: 'branch', name: 'feature' }]);
  expect(tagged.refs).toStrictEqual([{ kind: 'tag', name: 'v2.0' }]);
  expect(commit.current).toBe(true);
  expect(feature.current).toBe(undefined);
  expect(tagged.current).toBe(undefined);
  const [other, head] = decorateCommits([{ hash: HASH_A }, { hash: HASH_B }], refs, HASH_B);
  expect(head.current, 'an explicit HEAD hash wins over the checked-out branch tip').toBe(true);
  expect(other.current).toBe(undefined);
  const empty = decorateCommits([{ hash: HASH_F }], refs);
  expect(empty[0].refs).toStrictEqual([]);
  expect(empty[0].current).toBe(undefined);
});

test('createGitRunner runs Git through the subprocess service with prompts disabled', async () => {
  const { subprocess, calls } = fakeSubprocess(() => ({ stdout: 'ok\n' }));
  const runner = createGitRunner(subprocess);
  const output = await runner(['status', '--short'], { cwd: 'C:\\work\\repo' });
  expect(output).toStrictEqual({ exitCode: 0, stdout: 'ok\n', stderr: '' });
  expect(calls.length).toBe(1);
  expect(calls[0].argv).toStrictEqual(['git.exe', '-C', 'C:\\work\\repo', 'status', '--short']);
  expect(calls[0].cwd).toBe(homedir());
  expect(calls[0].stdio.stdin).toBe('ignore');
  const env = calls[0].env;
  expectTruthy(env);
  expect(env.GIT_TERMINAL_PROMPT).toBe('0');
  expect(env.GCM_INTERACTIVE).toBe('never');
  expect(env.GIT_OPTIONAL_LOCKS).toBe('0');
  const stdout = calls[0].stdio.stdout;
  expectTruthy(typeof stdout === 'object');
  expectTruthy(stdout.maxBytes >= 1024 * 1024);
  expectTruthy(calls[0].signal instanceof AbortSignal);

  expect(() => createGitRunner(undefined)).toThrow(
    expect.toSatisfy((error) => error instanceof GitError && error.code === 'git-unavailable'),
  );
  await expect(() =>
    createGitRunner({
      resolveExecutable: async () => 'git.exe',
      spawn: () => undefined as unknown as SubprocessHandle,
    })(['status']),
  ).rejects.toSatisfy((error) => error instanceof GitError && error.code === 'git-unavailable');
  const missing = {
    resolveExecutable: async () => {
      throw Object.assign(new Error('missing'), { code: 'ENOENT' });
    },
    spawn() {
      throw new Error('must not spawn');
    },
  };
  await expect(() => createGitRunner(missing)(['status'])).rejects.toSatisfy(
    (error) => error instanceof GitError && error.code === 'git-missing',
  );
});

test('cleanDiagnostic removes URL credentials and caps long text', () => {
  const text = cleanDiagnostic("fatal: unable to access 'https://alice:secret@example.com/repo.git/': timeout");
  expectTruthy(!text.includes('secret'));
  expectTruthy(!text.includes('alice:'));
  expect(text).toMatch(/https:\/\/\*\*\*@example\.com/);
  expect(cleanDiagnostic('x'.repeat(500)).length).toBe(400);
  expect(cleanDiagnostic('  a \n b  ')).toBe('a b');
});

test('probeWorkspace uses rev-parse and recognizes work trees', async () => {
  const calls: Array<{ args: readonly string[]; options?: GitCommandOptions }> = [];
  const runner: GitRunner = async (args, options) => {
    calls.push({ args, options });
    return { exitCode: 0, stdout: 'true\nC:/work/repo\n', stderr: '' };
  };
  expect(await probeWorkspace(runner, 'C:\\work\\repo')).toStrictEqual({ isGitRepo: true, root: 'C:/work/repo' });
  expect(calls[0].args).toStrictEqual(['rev-parse', '--is-inside-work-tree', '--show-toplevel']);
  expect(calls[0].options?.cwd).toBe('C:\\work\\repo');

  const notRepo = async () => ({ exitCode: 128, stdout: '', stderr: 'fatal: not a git repository' });
  expect(await probeWorkspace(notRepo, 'C:\\work\\plain')).toStrictEqual({ isGitRepo: false });
  const bare = async () => ({ exitCode: 0, stdout: 'false\n', stderr: '' });
  expect(await probeWorkspace(bare, 'C:\\work\\bare.git')).toStrictEqual({ isGitRepo: false });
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
  expect(headArgs).toStrictEqual(['rev-parse', '--verify', '--quiet', 'HEAD']);
  expectTruthy(logged.includes('--max-count=3'));
  expectTruthy(logged.includes('--skip=0'));
  expectTruthy(logged.includes('--date-order'), 'parents must follow all of their children');
  expectTruthy(logged.includes('--branches'));
  expectTruthy(logged.includes('--tags'));
  expectTruthy(logged.includes('--remotes'));
  expectTruthy(logged.includes('HEAD'));
  expect(logged.includes('--all')).toBe(false);
  expect(countCalls.length).toBe(1);
  expectTruthy(countCalls[0].includes('--count'));
  expectTruthy(countCalls[0].includes('--branches'));
  expectTruthy(countCalls[0].includes('--tags'));
  expectTruthy(countCalls[0].includes('--remotes'));
  expectTruthy(countCalls[0].includes('HEAD'));
  expect(countCalls[0].includes('--all')).toBe(false);
  expect(page.hasMore).toBe(true);
  expect(page.total).toBe(7);
  expect(page.commits.length).toBe(2);
  expect(page.commits[0].hash).toBe(HASH_A);
  expect(page.commits[0].current).toBe(true);
  expect(page.commits[0].refs).toStrictEqual([
    { kind: 'branch', name: 'main', current: true },
    { kind: 'remote', name: 'origin/main' },
  ]);
  expect(page.commits[1].hash).toBe(HASH_B);
  expect(page.commits[1].current).toBe(undefined);
  expect(page.commits[1].refs).toStrictEqual([{ kind: 'branch', name: 'feature' }]);
  expect(page.refs.branches.map((branch) => branch.name)).toStrictEqual(['main', 'feature']);

  const later = await readRepository(runner, 'C:/repo', { offset: 2, limit: 2 });
  expectTruthy(defined(logArgs, 'git log was called again').includes('--skip=2'));
  expect(countCalls.length, 'later pages do not repeat the full-history count').toBe(1);
  expect(later.total).toBe(null);
  expect(later.hasMore).toBe(true);
  expect(later.commits.length).toBe(2);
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
  expect(
    defined(logArgs, 'git log was called').includes('HEAD'),
    'an unborn branch must not be passed to git log',
  ).toBe(false);
  expect(
    defined(countArgs, 'git rev-list was called').includes('HEAD'),
    'an unborn branch must not be passed to git rev-list',
  ).toBe(false);
  expect(page.commits).toStrictEqual([]);
  expect(page.hasMore).toBe(false);
  expect(page.total).toBe(0);
  expect(page.refs).toStrictEqual({ head: null, branches: [], remotes: [], tags: [] });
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
    expect(state.status).toBe(200);
    expect(state.body.ok).toBe(true);
    expect(state.body.settings).toStrictEqual(DEFAULT_SETTINGS);
    expect(state.body.workspaces).toStrictEqual([
      { id: 'ws-git', title: 'Repo', path: workspacePath, isGitRepo: true, root: workspacePath.replaceAll('\\', '/') },
      { id: 'ws-plain', title: 'Plain folder', path: plainPath, isGitRepo: false },
    ]);

    const loaded = await readJson<SettingsBody>(await routeOf(routes, ROUTES.settings).fetch(request(ROUTES.settings)));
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

test('Host routes fail clearly when Git is missing and apply registers all three routes', async () => {
  const { subprocess } = fakeSubprocess(() => ({}));
  subprocess.resolveExecutable = async () => {
    throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  };
  await withTemporaryDirectory(async (directory) => {
    const { ctx, warnings } = routeContext(subprocess, [{ id: 'ws-git', title: 'Repo', path: 'C:\\work\\repo' }]);
    const routes = new Map(createRoutes(ctx, directory).map((route) => [route.path, route]));
    const state = await readJson<ErrorBody>(await routeOf(routes, ROUTES.state).fetch(request(ROUTES.state)));
    expect(state.status).toBe(502);
    expect(state.body.error.code).toBe('git-missing');
    expect(warnings.length).toBe(0);
  });

  const { subprocess: okSubprocess } = fakeSubprocess(makeFakeRepo('C:\\work\\repo', { commits: fixtureCommits() }));
  const { ctx, registered } = routeContext(okSubprocess, []);
  apply(ctx);
  expect([...registered.keys()].sort()).toStrictEqual(Object.values(ROUTES).sort());
  expect(routeOf(registered, ROUTES.commits).methods).toStrictEqual(['GET']);
  expect(routeOf(registered, ROUTES.settings).methods).toStrictEqual(['GET', 'POST']);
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
    expectTruthy(probe.isGitRepo);
    expect(resolve(probe.root)).toBe(resolve(repo));

    const plain = join(root, 'plain');
    await mkdir(plain);
    expect(await probeWorkspace(runner, plain)).toStrictEqual({ isGitRepo: false });

    const empty = join(root, 'empty');
    await mkdir(empty);
    git(empty, ['init', '-b', 'main']);
    expect((await probeWorkspace(runner, empty)).isGitRepo).toBe(true);
    const emptyPage = await readRepository(runner, empty, { offset: 0, limit: 300 });
    expect(emptyPage.commits).toStrictEqual([]);
    expect(emptyPage.hasMore).toBe(false);
    expect(emptyPage.total).toBe(0);
    expect(emptyPage.refs.branches).toStrictEqual([]);

    const all = await readRepository(runner, repo, { offset: 0, limit: 50 });
    expect(all.hasMore).toBe(false);
    expect(all.total).toBe(4);
    expect(all.refs.head).toBe('main');
    expect(all.refs.branches.map((branch) => branch.name).sort()).toStrictEqual(['feature', 'main']);
    expect(all.refs.remotes.map((entry) => entry.name).sort()).toStrictEqual(['origin/feature', 'origin/main']);
    const tags = new Map(all.refs.tags.map((tag) => [tag.name, tag]));
    const tagOf = (name: string) => defined(tags.get(name), `tag ${name} exists`);
    expect(tagOf('v1.0').hash).toBe(c1);
    expect(tagOf('v1.0').annotated).toBe(false);
    expect(tagOf('v2.0').hash).toBe(c3);
    expect(tagOf('v2.0').annotated).toBe(true);

    expect(all.commits.length).toBe(4);
    const byHash = new Map(all.commits.map((commit) => [commit.hash, commit]));
    const commitOf = (hash: string) => defined(byHash.get(hash), `commit ${hash} exists`);
    expect([...byHash.keys()].sort()).toStrictEqual([c1, c2, c3, c4].sort());
    expect(commitOf(c1).subject).toBe('first commit');
    expect(commitOf(c1).body).toBe('Body line 1.\nBody line 2.');
    expect(commitOf(c1).parents).toStrictEqual([]);
    expect(commitOf(c1).authorName).toBe('Alice A');
    expect(commitOf(c1).authorEmail).toBe('alice@example.com');
    expectTruthy(commitOf(c1).authorDate > 0);
    expect(commitOf(c1).refs).toStrictEqual([{ kind: 'tag', name: 'v1.0' }]);
    expect(commitOf(c4).parents).toStrictEqual([c2]);

    const featureRefs = commitOf(c3).refs;
    expectTruthy(featureRefs.some((ref) => ref.kind === 'branch' && ref.name === 'feature'));
    expectTruthy(featureRefs.some((ref) => ref.kind === 'remote' && ref.name === 'origin/feature'));
    expectTruthy(featureRefs.some((ref) => ref.kind === 'tag' && ref.name === 'v2.0'));
    const mainRefs = commitOf(c4).refs;
    expectTruthy(mainRefs.some((ref) => ref.kind === 'branch' && ref.name === 'main' && ref.current === true));
    expectTruthy(mainRefs.some((ref) => ref.kind === 'remote' && ref.name === 'origin/main'));
    expect(commitOf(c4).current).toBe(true);
    for (const hash of [c1, c2, c3]) expect(commitOf(hash).current).toBe(undefined);

    const page1 = await readRepository(runner, repo, { offset: 0, limit: 2 });
    const page2 = await readRepository(runner, repo, { offset: 2, limit: 2 });
    const page3 = await readRepository(runner, repo, { offset: 4, limit: 2 });
    expect(page1.hasMore).toBe(true);
    expect(page1.total).toBe(4);
    expect(page1.commits.length).toBe(2);
    expect(page2.hasMore).toBe(false);
    expect(page2.total).toBe(null);
    expect(page2.commits.length).toBe(2);
    expect(page3.hasMore).toBe(false);
    expect(page3.total).toBe(null);
    expect(page3.commits.length).toBe(0);
    expect([...page1.commits, ...page2.commits].map((commit) => commit.hash)).toStrictEqual(
      all.commits.map((commit) => commit.hash),
    );

    const indexByHash = new Map(all.commits.map((commit, index) => [commit.hash, index]));
    for (const commit of all.commits) {
      for (const parent of commit.parents) {
        expectTruthy(
          (indexByHash.get(parent) ?? -1) > (indexByHash.get(commit.hash) ?? -1),
          'date order keeps every parent after its children',
        );
      }
    }

    git(repo, ['checkout', '--detach', c2]);
    const detached = await readRepository(runner, repo, { offset: 0, limit: 50 });
    const detachedByHash = new Map(detached.commits.map((commit) => [commit.hash, commit]));
    expect(detached.refs.branches.some((branch) => branch.current)).toBe(false);
    expect(
      defined(detachedByHash.get(c2), 'the detached HEAD commit exists').current,
      'a detached HEAD still names the current commit',
    ).toBe(true);
    for (const hash of [c1, c3, c4]) {
      expect(defined(detachedByHash.get(hash), `commit ${hash} exists`).current).toBe(undefined);
    }
    expect(detached.total).toBe(4);

    await writeFile(join(repo, 'e.txt'), 'five\n');
    git(repo, ['add', 'e.txt']);
    git(repo, ['commit', '-m', 'detached commit']);
    const c5 = git(repo, ['rev-parse', 'HEAD']);
    const detachedWithCommit = await readRepository(runner, repo, { offset: 0, limit: 50 });
    expect(detachedWithCommit.total, 'commits reachable only from a detached HEAD count too').toBe(5);
    expect(detachedWithCommit.hasMore).toBe(false);
    expect(detachedWithCommit.commits.map((commit) => commit.hash).sort()).toStrictEqual([c1, c2, c3, c4, c5].sort());
  },
);
