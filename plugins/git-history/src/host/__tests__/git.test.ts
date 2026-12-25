import { homedir } from 'node:os';
import { describe, expect, test } from 'vitest';
import { expectTruthy } from '@dshai/test-support/assertions';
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
  HASH_D,
  HASH_E,
  HASH_F,
  REFS_OUTPUT,
  commitRecord,
  fakeSubprocess,
  logOutput,
  refLine,
} from './helpers.js';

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

  test('counts and decorates a commit reachable only from a detached HEAD', async () => {
    const commits = [
      commitRecord({ hash: HASH_E, parents: HASH_B, subject: 'Detached commit' }),
      commitRecord({ hash: HASH_D, parents: HASH_B, subject: 'Main after feature' }),
      commitRecord({ hash: HASH_C, parents: HASH_B, subject: 'Feature commit' }),
      commitRecord({ hash: HASH_B, parents: HASH_A, subject: 'Base commit' }),
      commitRecord({ hash: HASH_A, subject: 'Root commit' }),
    ];
    const refs = [
      refLine({ name: 'refs/heads/main', hash: HASH_D }),
      refLine({ name: 'refs/heads/feature', hash: HASH_C }),
      refLine({ name: 'refs/remotes/origin/main', hash: HASH_D }),
      refLine({ name: 'refs/remotes/origin/feature', hash: HASH_C }),
      refLine({ name: 'refs/remotes/origin/HEAD', hash: HASH_D, symref: 'refs/remotes/origin/main' }),
      refLine({ name: 'refs/tags/v1.0', hash: HASH_A }),
      refLine({ name: 'refs/tags/v2.0', hash: HASH_F, peeled: HASH_C, type: 'tag' }),
    ].join('\n');
    const { subprocess, calls } = fakeSubprocess((args) => {
      if (args[0] === 'for-each-ref') return { stdout: `${refs}\n` };
      if (args[0] === 'rev-parse' && args.includes('--verify')) return { stdout: `${HASH_E}\n` };
      if (args[0] === 'rev-list' && args.includes('--count')) return { stdout: '5\n' };
      if (args.includes('log')) {
        const max = Number(args.find((arg) => arg.startsWith('--max-count='))?.split('=')[1] ?? '300');
        const skip = Number(args.find((arg) => arg.startsWith('--skip='))?.split('=')[1] ?? '0');
        return { stdout: logOutput(commits.slice(skip, skip + max)) };
      }
      return { exitCode: 1, stderr: `unexpected git args: ${args.join(' ')}` };
    });

    const page = await readRepository(createGitRunner(subprocess), 'C:/detached', { offset: 0, limit: 50 });
    expect(page.total).toBe(5);
    expect(page.hasMore).toBe(false);
    expect(page.commits.map((commit) => commit.hash)).toStrictEqual([HASH_E, HASH_D, HASH_C, HASH_B, HASH_A]);
    expect(page.refs.head).toBe(null);
    expect(page.refs.branches.some((branch) => branch.current)).toBe(false);

    const detached = defined(page.commits[0], 'the detached commit is present');
    expect(detached.current).toBe(true);
    expect(detached.refs).toStrictEqual([]);
    for (const commit of page.commits.slice(1)) expect(commit.current).toBe(undefined);

    const tagged = defined(page.commits[2], 'the annotated tag target is present');
    expect(tagged.refs).toStrictEqual([
      { kind: 'branch', name: 'feature' },
      { kind: 'remote', name: 'origin/feature' },
      { kind: 'tag', name: 'v2.0' },
    ]);

    const log = calls.find((call) => call.argv.includes('log'));
    expectTruthy(log, 'git log was invoked');
    expect(log.argv).toContain('HEAD');
    const count = calls.find((call) => call.argv.includes('--count'));
    expectTruthy(count, 'git rev-list --count was invoked');
    expect(count.argv).toContain('HEAD');
  });
});
