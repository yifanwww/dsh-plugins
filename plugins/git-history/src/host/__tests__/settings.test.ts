import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { GitError } from '../git.js';
import {
  DEFAULT_SETTINGS,
  normalizeStoredSettings,
  readSettings,
  settingsDirectory,
  updateSettings,
  validateSettingsPatch,
} from '../settings.js';

const storage = vi.hoisted(() => {
  const files = new Map<string, unknown>();
  return {
    files,
    readSettingsFile: vi.fn(async (directory: string): Promise<unknown> => files.get(directory)),
    writeSettingsFile: vi.fn(async (directory: string, value: unknown): Promise<void> => {
      files.set(directory, value);
    }),
  };
});

vi.mock('@dshai/host-storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dshai/host-storage')>();
  return {
    ...actual,
    readSettingsFile: storage.readSettingsFile,
    writeSettingsFile: storage.writeSettingsFile,
  };
});

beforeEach(() => {
  storage.files.clear();
  storage.readSettingsFile.mockClear();
  storage.writeSettingsFile.mockClear();
});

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
    const directory = join('virtual', 'dsh-plugin-git-history-settings');
    expect(await readSettings(directory)).toStrictEqual(DEFAULT_SETTINGS);
    storage.files.set(directory, { pageSize: 120 });
    expect(await readSettings(directory)).toStrictEqual({ initialLoadSize: 120, loadMoreSize: 120 });
  });
});

describe('updateSettings', () => {
  test('persists patches and leaves stored settings intact when a patch is invalid', async () => {
    const directory = join('virtual', 'dsh-plugin-git-history-settings');
    const saved = await updateSettings(directory, { initialLoadSize: 25 });
    expect(saved).toStrictEqual({ initialLoadSize: 25, loadMoreSize: 300 });
    expect(storage.files.get(directory)).toStrictEqual(saved);
    expect(storage.writeSettingsFile).toHaveBeenLastCalledWith(directory, saved);
    expect(await readSettings(directory)).toStrictEqual(saved);

    const updated = await updateSettings(directory, { loadMoreSize: 40 });
    expect(updated).toStrictEqual({ initialLoadSize: 25, loadMoreSize: 40 });
    expect(storage.files.get(directory)).toStrictEqual(updated);

    const writesBeforeInvalid = storage.writeSettingsFile.mock.calls.length;
    await expect(() => updateSettings(directory, { loadMoreSize: 6000 })).rejects.toSatisfy(
      (error) => error instanceof GitError && error.code === 'invalid-settings',
    );
    expect(await readSettings(directory), 'an invalid patch does not overwrite stored settings').toStrictEqual(updated);
    expect(storage.writeSettingsFile.mock.calls.length).toBe(writesBeforeInvalid);
  });

  test('maps a storage write failure to storage-error', async () => {
    storage.writeSettingsFile.mockRejectedValueOnce(new Error('disk full'));
    await expect(
      updateSettings(join('virtual', 'dsh-plugin-git-history-settings'), { initialLoadSize: 25 }),
    ).rejects.toSatisfy((error) => error instanceof GitError && error.code === 'storage-error');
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
