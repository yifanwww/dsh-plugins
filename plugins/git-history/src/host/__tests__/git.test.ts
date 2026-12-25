import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';
import type { SubprocessHandle } from '@deepseek-ai/dsh-subprocess';

import {
  GitError,
  cleanDiagnostic,
  createGitRunner,
  decorateCommits,
  parseLog,
  parseRefs,
  probeWorkspace,
  readRepository,
} from '../git.js';
import type { GitCommandOptions, GitRunner } from '../git.js';
import {
  HASH_A,
  HASH_B,
  HASH_C,
  HASH_E,
  HASH_F,
  REFS_OUTPUT,
  commitRecord,
  fakeSubprocess,
  logOutput,
  refLine,
} from './helpers.js';

const execFileAsync = promisify(execFile);
const HAS_GIT = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;

function defined<T>(value: T | undefined, message: string): T {
  expectTruthy(value, message);
  return value;
}

describe('parseRefs', () => {
  test('separates branches, remote branches, and tags and skips symbolic refs', () => {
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
});

describe('parseLog', () => {
  test('reads ten NUL-separated fields per commit', () => {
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
});

describe('decorateCommits', () => {
  test('attaches refs and marks the HEAD commit as current', () => {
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
});

describe('createGitRunner', () => {
  test('runs Git through the subprocess service with prompts disabled', async () => {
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
});

describe('cleanDiagnostic', () => {
  test('removes URL credentials and caps long text', () => {
    const text = cleanDiagnostic("fatal: unable to access 'https://alice:secret@example.com/repo.git/': timeout");
    expectTruthy(!text.includes('secret'));
    expectTruthy(!text.includes('alice:'));
    expect(text).toMatch(/https:\/\/\*\*\*@example\.com/);
    expect(cleanDiagnostic('x'.repeat(500)).length).toBe(400);
    expect(cleanDiagnostic('  a \n b  ')).toBe('a b');
  });
});

describe('probeWorkspace', () => {
  test('uses rev-parse and recognizes work trees', async () => {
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
});

describe('readRepository', () => {
  test('counts the total on the first page and skips counting on later pages', async () => {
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

  test('handles a repository without HEAD or refs', async () => {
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
