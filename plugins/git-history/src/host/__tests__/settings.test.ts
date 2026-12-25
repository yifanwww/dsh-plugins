import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

import { GitError } from '../git.js';
import {
  DEFAULT_SETTINGS,
  normalizeStoredSettings,
  readSettings,
  settingsDirectory,
  updateSettings,
  validateSettingsPatch,
} from '../settings.js';
import { withTemporaryDirectory } from './helpers.js';

describe('normalizeStoredSettings', () => {
  test('falls back to defaults and migrates pageSize', () => {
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
  });
});

describe('validateSettingsPatch', () => {
  test('accepts current size fields and rejects invalid values', () => {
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
  });
});

describe('readSettings', () => {
  test('returns defaults for missing files and migrates pageSize from storage', async () => {
    await withTemporaryDirectory(async (directory) => {
      expect(await readSettings(directory)).toStrictEqual(DEFAULT_SETTINGS);
      await writeFile(join(directory, 'config.json'), JSON.stringify({ pageSize: 120 }));
      expect(await readSettings(directory)).toStrictEqual({ initialLoadSize: 120, loadMoreSize: 120 });
    });
  });
});

describe('updateSettings', () => {
  test('persists patches and leaves stored settings intact when a patch is invalid', async () => {
    await withTemporaryDirectory(async (directory) => {
      const saved = await updateSettings(directory, { initialLoadSize: 25 });
      expect(saved).toStrictEqual({ initialLoadSize: 25, loadMoreSize: 300 });
      expect(JSON.parse(await readFile(join(directory, 'config.json'), 'utf8'))).toStrictEqual(saved);
      expect(await readSettings(directory)).toStrictEqual(saved);
      const updated = await updateSettings(directory, { loadMoreSize: 40 });
      expect(updated).toStrictEqual({ initialLoadSize: 25, loadMoreSize: 40 });
      await expect(() => updateSettings(directory, { loadMoreSize: 6000 })).rejects.toSatisfy(
        (error) => error instanceof GitError && error.code === 'invalid-settings',
      );
      expect(await readSettings(directory), 'an invalid patch does not overwrite stored settings').toStrictEqual(
        updated,
      );
    });
  });
});

describe('settingsDirectory', () => {
  test('uses DSH_HOME and falls back to the home directory', () => {
    expect(settingsDirectory({ DSH_HOME: '/custom/dsh' }, '/home/user')).toMatch(/dsh-plugin-git-history$/);
    expect(settingsDirectory({ DSH_HOME: '  ' }, '/home/user')).toBe(
      join('/home/user', '.dsh', 'storages', 'dsh-plugin-git-history'),
    );
  });
});
