import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.ts';

import {
  DEFAULT_CONFIG,
  configDirectory,
  legacyConfigDirectories,
  normalizeConfig,
  readConfig,
  writeConfig,
} from '../src/host/index.ts';

/** A throwaway directory that the cleanup callback removes. */
async function withDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-plugin-os-notify-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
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
  await withDirectory(async (directory) => {
    await writeFile(join(directory, 'config.json'), JSON.stringify({ onlyWhenUnfocused: false }));
    expect(await readConfig(directory)).toStrictEqual({ ...DEFAULT_CONFIG, whenFocused: true });
  });
});

test('readConfig returns the defaults when the file is missing or broken', async () => {
  await withDirectory(async (directory) => {
    expect(await readConfig(directory)).toStrictEqual(DEFAULT_CONFIG);
    await writeFile(join(directory, 'config.json'), '{ not json');
    expect(await readConfig(directory)).toStrictEqual(DEFAULT_CONFIG);
  });
});

test('writeConfig persists normalized settings that readConfig returns', async () => {
  await withDirectory(async (directory) => {
    const written = await writeConfig(directory, { turnEnd: false, includeSubagents: true, webhooks: { feishu: {} } });
    expect(written).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, includeSubagents: true });
    expect(await readConfig(directory)).toStrictEqual(written);
    const raw = await readFile(join(directory, 'config.json'), 'utf8');
    expect(raw).toMatch(/"turnEnd": false/);
    expect(raw).not.toMatch(/webhooks/);
    expectTruthy(raw.endsWith('\n'));
  });
});

test('writeConfig replaces an existing file atomically', async () => {
  await withDirectory(async (directory) => {
    await writeConfig(directory, { turnEnd: true });
    await writeConfig(directory, { turnEnd: false });
    expect((await readConfig(directory)).turnEnd).toBe(false);
  });
});

test('readConfig falls back to the pre-rename file until this plugin saves', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-os-notify-home-'));
  try {
    const legacy = legacyConfigDirectories(home)[0];
    await mkdir(legacy, { recursive: true });
    await writeFile(join(legacy, 'config.json'), JSON.stringify({ triggers: { turnEnd: false, approval: false } }));
    const imported = await readConfig(configDirectory(home), legacyConfigDirectories(home));
    expect(imported).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, approval: false });

    await writeConfig(configDirectory(home), { turnEnd: true });
    const own = await readConfig(configDirectory(home), legacyConfigDirectories(home));
    expect(own.turnEnd).toBe(true);
    expect(own.approval).toBe(true);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
