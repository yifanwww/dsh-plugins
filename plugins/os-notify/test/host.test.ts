import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';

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
  assert.equal(configDirectory('C:/home/.dsh'), join('C:/home/.dsh', 'storages', 'dsh-plugin-os-notify'));
});

test('legacyConfigDirectories names the pre-rename directory', () => {
  assert.deepEqual(legacyConfigDirectories('C:/home/.dsh'), [join('C:/home/.dsh', 'storages', 'dsh-plugin-notify')]);
});

test('normalizeConfig fills every default from nothing', () => {
  assert.deepEqual(normalizeConfig(undefined), DEFAULT_CONFIG);
  assert.deepEqual(normalizeConfig(null), DEFAULT_CONFIG);
  assert.deepEqual(normalizeConfig('nonsense'), DEFAULT_CONFIG);
});

test('normalizeConfig keeps boolean values and ignores other types', () => {
  const config = normalizeConfig({ turnEnd: false, approval: 'yes', sound: false, extra: true });
  assert.deepEqual(config, { ...DEFAULT_CONFIG, turnEnd: false, sound: false });
});

test('normalizeConfig carries over the third-party triggers', () => {
  const config = normalizeConfig({ triggers: { turnEnd: false, approval: false }, browser: { native: true } });
  assert.deepEqual(config, { ...DEFAULT_CONFIG, turnEnd: false, approval: false });
});

test('normalizeConfig prefers an explicit key over the legacy trigger', () => {
  const config = normalizeConfig({ turnEnd: true, triggers: { turnEnd: false } });
  assert.equal(config.turnEnd, true);
});

test('normalizeConfig inverts the retired "only when unfocused" switch', () => {
  assert.equal(normalizeConfig({ onlyWhenUnfocused: true }).whenFocused, false);
  assert.equal(normalizeConfig({ onlyWhenUnfocused: false }).whenFocused, true);
  assert.equal(normalizeConfig({ onlyWhenUnfocused: true, whenFocused: true }).whenFocused, true);
  assert.deepEqual(Object.keys(normalizeConfig({ onlyWhenUnfocused: false })), Object.keys(DEFAULT_CONFIG));
});

test('readConfig carries a saved "only when unfocused" choice into the focused switch', async () => {
  await withDirectory(async (directory) => {
    await writeFile(join(directory, 'config.json'), JSON.stringify({ onlyWhenUnfocused: false }));
    assert.deepEqual(await readConfig(directory), { ...DEFAULT_CONFIG, whenFocused: true });
  });
});

test('readConfig returns the defaults when the file is missing or broken', async () => {
  await withDirectory(async (directory) => {
    assert.deepEqual(await readConfig(directory), DEFAULT_CONFIG);
    await writeFile(join(directory, 'config.json'), '{ not json');
    assert.deepEqual(await readConfig(directory), DEFAULT_CONFIG);
  });
});

test('writeConfig persists normalized settings that readConfig returns', async () => {
  await withDirectory(async (directory) => {
    const written = await writeConfig(directory, { turnEnd: false, includeSubagents: true, webhooks: { feishu: {} } });
    assert.deepEqual(written, { ...DEFAULT_CONFIG, turnEnd: false, includeSubagents: true });
    assert.deepEqual(await readConfig(directory), written);
    const raw = await readFile(join(directory, 'config.json'), 'utf8');
    assert.match(raw, /"turnEnd": false/);
    assert.doesNotMatch(raw, /webhooks/);
    assert.ok(raw.endsWith('\n'));
  });
});

test('writeConfig replaces an existing file atomically', async () => {
  await withDirectory(async (directory) => {
    await writeConfig(directory, { turnEnd: true });
    await writeConfig(directory, { turnEnd: false });
    assert.equal((await readConfig(directory)).turnEnd, false);
  });
});

test('readConfig falls back to the pre-rename file until this plugin saves', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-os-notify-home-'));
  try {
    const legacy = legacyConfigDirectories(home)[0];
    await mkdir(legacy, { recursive: true });
    await writeFile(join(legacy, 'config.json'), JSON.stringify({ triggers: { turnEnd: false, approval: false } }));
    const imported = await readConfig(configDirectory(home), legacyConfigDirectories(home));
    assert.deepEqual(imported, { ...DEFAULT_CONFIG, turnEnd: false, approval: false });

    await writeConfig(configDirectory(home), { turnEnd: true });
    const own = await readConfig(configDirectory(home), legacyConfigDirectories(home));
    assert.equal(own.turnEnd, true);
    assert.equal(own.approval, true);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
