import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { CONFIG_FILE, readSettingsFile, storageDirectory, writeSettingsFile } from '../storage.js';

const memory = vi.hoisted(() => ({
  files: new Map<string, string>(),
  calls: [] as Array<{ operation: string; options?: unknown }>,
  failRename: undefined as Error | undefined,
}));

vi.mock('node:fs/promises', async () => {
  const missing = (path: string): NodeJS.ErrnoException =>
    Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), { code: 'ENOENT' });

  return {
    mkdir: async (_directory: string, options?: unknown) => {
      memory.calls.push({ operation: 'mkdir', options });
    },
    readFile: async (file: string) => {
      const contents = memory.files.get(file);
      if (contents === undefined) throw missing(file);
      return contents;
    },
    rename: async (from: string, to: string) => {
      memory.calls.push({ operation: 'rename' });
      if (memory.failRename !== undefined) throw memory.failRename;
      const contents = memory.files.get(from);
      if (contents === undefined) throw missing(from);
      memory.files.delete(from);
      memory.files.set(to, contents);
    },
    unlink: async (file: string) => {
      memory.calls.push({ operation: 'unlink' });
      if (!memory.files.has(file)) throw missing(file);
      memory.files.delete(file);
    },
    writeFile: async (file: string, contents: string, options?: unknown) => {
      memory.calls.push({ operation: 'writeFile', options });
      memory.files.set(file, contents);
    },
  };
});

beforeEach(() => {
  memory.files.clear();
  memory.calls.length = 0;
  memory.failRename = undefined;
});

describe('storageDirectory', () => {
  test('puts each namespace under DSH_HOME storages', () => {
    expect(storageDirectory('dsh-plugin-demo', { DSH_HOME: '/custom/dsh' }, '/home/user')).toBe(
      join('/custom/dsh', 'storages', 'dsh-plugin-demo'),
    );
  });

  test('falls back to the home directory for an absent or blank DSH_HOME', () => {
    const fallback = join('/home/user', '.dsh', 'storages', 'dsh-plugin-demo');
    expect(storageDirectory('dsh-plugin-demo', {}, '/home/user')).toBe(fallback);
    expect(storageDirectory('dsh-plugin-demo', { DSH_HOME: '  ' }, '/home/user')).toBe(fallback);
  });
});

describe('readSettingsFile', () => {
  test('returns parsed JSON, including values the caller must validate', async () => {
    const directory = join('virtual', 'dsh-home', 'storages', 'dsh-plugin-demo');
    memory.files.set(join(directory, CONFIG_FILE), JSON.stringify({ count: 2, extra: ['kept'] }));
    expect(await readSettingsFile(directory)).toStrictEqual({ count: 2, extra: ['kept'] });

    memory.files.set(join(directory, CONFIG_FILE), 'null');
    expect(await readSettingsFile(directory)).toBeNull();
  });

  test('returns undefined for a missing or malformed file', async () => {
    const directory = join('virtual', 'dsh-home', 'storages', 'dsh-plugin-demo');
    expect(await readSettingsFile(directory)).toBeUndefined();
    memory.files.set(join(directory, CONFIG_FILE), '{ not json');
    expect(await readSettingsFile(directory)).toBeUndefined();
  });
});

describe('writeSettingsFile', () => {
  test('creates the directory and writes formatted JSON with a trailing newline', async () => {
    const directory = join('virtual', 'dsh-home', 'storages', 'dsh-plugin-demo');
    const value = { enabled: true, count: 2 };
    await writeSettingsFile(directory, value);

    const target = join(directory, CONFIG_FILE);
    expect(memory.files.get(target)).toBe(`${JSON.stringify(value, null, 2)}\n`);
    expect(await readSettingsFile(directory)).toStrictEqual(value);
    expect([...memory.files.keys()]).toStrictEqual([target]);
    expect(memory.calls).toContainEqual({ operation: 'mkdir', options: { recursive: true, mode: 0o700 } });
    expect(memory.calls).toContainEqual({ operation: 'writeFile', options: { mode: 0o600 } });
  });

  test('replaces an existing file and leaves no temporary file behind', async () => {
    const directory = join('virtual', 'dsh-home', 'storages', 'dsh-plugin-demo');
    await writeSettingsFile(directory, { enabled: true });
    await writeSettingsFile(directory, { enabled: false });

    expect(await readSettingsFile(directory)).toStrictEqual({ enabled: false });
    expect([...memory.files.keys()]).toStrictEqual([join(directory, CONFIG_FILE)]);
  });

  test('rethrows a failed rename and removes the temporary file', async () => {
    const directory = join('virtual', 'dsh-home', 'storages', 'dsh-plugin-demo');
    const target = join(directory, CONFIG_FILE);
    await writeSettingsFile(directory, { enabled: true });
    const previous = memory.files.get(target);
    const failure = new Error('rename failed');
    memory.failRename = failure;

    await expect(writeSettingsFile(directory, { enabled: false })).rejects.toBe(failure);
    expect(memory.files.get(target)).toBe(previous);
    expect([...memory.files.keys()]).toStrictEqual([target]);
    expect(memory.calls.filter((call) => call.operation === 'unlink')).toHaveLength(1);
  });
});
