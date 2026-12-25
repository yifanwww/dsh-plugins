import type { SubprocessHandle, SubprocessRuntime, SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess';

import type { GhRunOutput } from '../github.js';

export type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

export interface FakeSpawnResult {
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  lossy?: boolean;
}

export type FakeSubprocessHandler = (spec: SubprocessSpawnSpec) => FakeSpawnResult | undefined;

interface GhOutputOptions {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
}

export function ghOutput({ exitCode = 0, stdout = '', stderr = '' }: GhOutputOptions = {}): GhRunOutput {
  return { exitCode, stdout, stderr };
}

export function fakeProcessSubprocess(handler: FakeSubprocessHandler): {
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
