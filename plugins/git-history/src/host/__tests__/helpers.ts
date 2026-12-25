import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { SubprocessHandle, SubprocessRuntime, SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess';

export type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

export async function withTemporaryDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-plugin-git-history-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}

export function refLine({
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

export const HASH_A = 'a'.repeat(40);
export const HASH_B = 'b'.repeat(40);
export const HASH_C = 'c'.repeat(40);
export const HASH_D = 'd'.repeat(40);
export const HASH_E = 'e'.repeat(40);
export const HASH_F = 'f'.repeat(40);

export const REFS_OUTPUT = `${[
  refLine({ name: 'refs/heads/main', hash: HASH_A, head: '*' }),
  refLine({ name: 'refs/heads/feature', hash: HASH_B }),
  refLine({ name: 'refs/remotes/origin/main', hash: HASH_A }),
  refLine({ name: 'refs/remotes/origin/HEAD', hash: HASH_A, symref: 'refs/remotes/origin/main' }),
  refLine({ name: 'refs/tags/v1.0', hash: HASH_C }),
  refLine({ name: 'refs/tags/v2.0', hash: HASH_D, peeled: HASH_E, type: 'tag' }),
].join('\n')}\n`;

export function commitRecord({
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

export function logOutput(records: readonly string[]): string {
  return records.length === 0 ? '' : `${records.join('\0')}\0`;
}

export interface FakeGitResult {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  lossy?: boolean;
}

export type FakeGitHandler = (args: string[], cwd: string) => FakeGitResult;

export function fakeSubprocess(handler: FakeGitHandler): {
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
