import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeEach, expect, test, vi } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';

import {
  DEFAULT_CONFIG,
  configDirectory,
  legacyConfigDirectories,
  normalizeConfig,
  readConfig,
  writeConfig,
} from '../index.js';

const memory = vi.hoisted(() => ({
  files: new Map<string, string>(),
  directories: new Set<string>(),
}));

vi.mock('node:fs/promises', async () => {
  const { dirname } = await import('node:path');
  const missing = (path: string): NodeJS.ErrnoException =>
    Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), { code: 'ENOENT' });

  return {
    mkdir: async (directory: string, options?: { recursive?: boolean }) => {
      if (!options?.recursive) {
        if (!memory.directories.has(dirname(directory))) throw missing(directory);
        memory.directories.add(directory);
        return;
      }
      let current = directory;
      for (;;) {
        memory.directories.add(current);
        const parent = dirname(current);
        if (parent === current) break;
        current = parent;
      }
    },
    readFile: async (file: string) => {
      const contents = memory.files.get(file);
      if (contents === undefined) throw missing(file);
      return contents;
    },
    rename: async (from: string, to: string) => {
      const contents = memory.files.get(from);
      if (contents === undefined) throw missing(from);
      memory.files.delete(from);
      memory.files.set(to, contents);
    },
    writeFile: async (file: string, contents: string) => {
      if (!memory.directories.has(dirname(file))) throw missing(dirname(file));
      memory.files.set(file, contents);
    },
  };
});

beforeEach(() => {
  memory.files.clear();
  memory.directories.clear();
});

const home = join('virtual', 'home');

async function writeRawConfig(directory: string, contents: string): Promise<void> {
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'config.json'), contents);
}

test('configDirectory puts the settings under $DSH_HOME/storages', () => {
  expect(configDirectory('C:/home/.dsh')).toBe(join('C:/home/.dsh', 'storages', 'dsh-plugin-os-notify'));
});

test('legacyConfigDirectories names the pre-rename directory', () => {
  expect(legacyConfigDirectories('C:/home/.dsh')).toStrictEqual([
    join('C:/home/.dsh', 'storages', 'dsh-plugin-notify'),
  ]);
});

test('normalizeConfig fills every default from nothing', () => {
  expect(normalizeConfig(undefined)).toStrictEqual(DEFAULT_CONFIG);
  expect(normalizeConfig(null)).toStrictEqual(DEFAULT_CONFIG);
  expect(normalizeConfig('nonsense')).toStrictEqual(DEFAULT_CONFIG);
});

test('normalizeConfig keeps boolean values and ignores other types', () => {
  const config = normalizeConfig({ turnEnd: false, approval: 'yes', sound: false, extra: true });
  expect(config).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, sound: false });
});

test('normalizeConfig carries over the third-party triggers', () => {
  const config = normalizeConfig({ triggers: { turnEnd: false, approval: false }, browser: { native: true } });
  expect(config).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, approval: false });
});

test('normalizeConfig prefers an explicit key over the legacy trigger', () => {
  const config = normalizeConfig({ turnEnd: true, triggers: { turnEnd: false } });
  expect(config.turnEnd).toBe(true);
});

test('normalizeConfig inverts the retired "only when unfocused" switch', () => {
  expect(normalizeConfig({ onlyWhenUnfocused: true }).whenFocused).toBe(false);
  expect(normalizeConfig({ onlyWhenUnfocused: false }).whenFocused).toBe(true);
  expect(normalizeConfig({ onlyWhenUnfocused: true, whenFocused: true }).whenFocused).toBe(true);
  expect(Object.keys(normalizeConfig({ onlyWhenUnfocused: false }))).toStrictEqual(Object.keys(DEFAULT_CONFIG));
});

test('readConfig carries a saved "only when unfocused" choice into the focused switch', async () => {
  const directory = configDirectory(home);
  await writeRawConfig(directory, JSON.stringify({ onlyWhenUnfocused: false }));
  expect(await readConfig(directory)).toStrictEqual({ ...DEFAULT_CONFIG, whenFocused: true });
});

test('readConfig returns the defaults when the file is missing or broken', async () => {
  const directory = configDirectory(home);
  expect(await readConfig(directory)).toStrictEqual(DEFAULT_CONFIG);
  await writeRawConfig(directory, '{ not json');
  expect(await readConfig(directory)).toStrictEqual(DEFAULT_CONFIG);
});

test('writeConfig persists normalized settings that readConfig returns', async () => {
  const directory = configDirectory(home);
  const written = await writeConfig(directory, { turnEnd: false, includeSubagents: true, webhooks: { feishu: {} } });
  expect(written).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, includeSubagents: true });
  expect(await readConfig(directory)).toStrictEqual(written);
  const raw = await readFile(join(directory, 'config.json'), 'utf8');
  expect(raw).toMatch(/"turnEnd": false/);
  expect(raw).not.toMatch(/webhooks/);
  expectTruthy(raw.endsWith('\n'));
});

test('writeConfig replaces an existing file atomically', async () => {
  const directory = configDirectory(home);
  await writeConfig(directory, { turnEnd: true });
  await writeConfig(directory, { turnEnd: false });
  expect((await readConfig(directory)).turnEnd).toBe(false);
  expect([...memory.files.keys()]).toStrictEqual([join(directory, 'config.json')]);
});

test('readConfig falls back to the pre-rename file until this plugin saves', async () => {
  const legacy = legacyConfigDirectories(home)[0];
  await writeRawConfig(legacy, JSON.stringify({ triggers: { turnEnd: false, approval: false } }));
  const imported = await readConfig(configDirectory(home), legacyConfigDirectories(home));
  expect(imported).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, approval: false });

  await writeConfig(configDirectory(home), { turnEnd: true });
  const own = await readConfig(configDirectory(home), legacyConfigDirectories(home));
  expect(own.turnEnd).toBe(true);
  expect(own.approval).toBe(true);
});
