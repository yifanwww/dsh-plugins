import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  DEFAULT_SETTINGS,
  SettingsError,
  createSettingsRoute,
  readSettings,
  settingsDirectory,
  updateSettings,
  validateSettingsPatch,
  writeSettings,
} from '../settings.js';
import { normalizeSettings, SETTINGS_ROUTE } from '../../shared/settings.js';

const storage = vi.hoisted(() => {
  const files = new Map<string, unknown>();
  let failWrite = false;
  return {
    files,
    failWrite: () => {
      failWrite = true;
    },
    reset: () => {
      failWrite = false;
    },
    readSettingsFile: vi.fn(async (directory: string): Promise<unknown> => files.get(directory)),
    writeSettingsFile: vi.fn(async (directory: string, value: unknown): Promise<void> => {
      if (failWrite) throw new Error('disk full');
      files.set(directory, value);
    }),
  };
});

vi.mock('@dshai/host/storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dshai/host/storage')>();
  return {
    ...actual,
    readSettingsFile: storage.readSettingsFile,
    writeSettingsFile: storage.writeSettingsFile,
  };
});

beforeEach(() => {
  storage.files.clear();
  storage.reset();
  storage.readSettingsFile.mockClear();
  storage.writeSettingsFile.mockClear();
});

const directory = join('virtual', 'dsh-plugin-mermaid-settings');

function request(path: string, init?: RequestInit): Request {
  return new Request(`http://dsh.local${path}`, init);
}

describe('settings storage', () => {
  test('resolves the plugin storage directory under $DSH_HOME/storages', () => {
    expect(settingsDirectory({ DSH_HOME: 'C:/home/.dsh' }, 'C:/home/user')).toBe(
      join('C:/home/.dsh', 'storages', 'dsh-plugin-mermaid'),
    );
    expect(settingsDirectory({ DSH_HOME: '  ' }, 'C:/home/user')).toBe(
      join('C:/home/user', '.dsh', 'storages', 'dsh-plugin-mermaid'),
    );
  });

  test('normalizes stored values and falls back to the default preset', () => {
    expect(DEFAULT_SETTINGS).toStrictEqual({ theme: 'default' });
    expect(normalizeSettings(undefined)).toStrictEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ theme: 'nonsense' })).toStrictEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ theme: 'classic', extra: true })).toStrictEqual({ theme: 'classic' });
  });

  test('validates patches and rejects unsupported themes', () => {
    expect(validateSettingsPatch({ theme: 'neo' }, DEFAULT_SETTINGS)).toStrictEqual({ theme: 'neo' });
    expect(validateSettingsPatch({}, { theme: 'base' })).toStrictEqual({ theme: 'base' });
    expect(validateSettingsPatch({ unknown: true }, { theme: 'base' })).toStrictEqual({ theme: 'base' });
    for (const bad of [null, [], 'neo', { theme: 'dark' }, { theme: 42 }]) {
      expect(() => validateSettingsPatch(bad, DEFAULT_SETTINGS)).toThrow(
        expect.toSatisfy((error) => error instanceof SettingsError && error.code === 'invalid-settings'),
      );
    }
  });

  test('reads defaults, persists writes, and leaves storage intact on invalid patches', async () => {
    expect(await readSettings(directory)).toStrictEqual(DEFAULT_SETTINGS);
    expect(await updateSettings(directory, { theme: 'neo' })).toStrictEqual({ theme: 'neo' });
    expect(storage.files.get(directory)).toStrictEqual({ theme: 'neo' });
    expect(await readSettings(directory)).toStrictEqual({ theme: 'neo' });

    expect(() => validateSettingsPatch({ theme: 'missing' }, { theme: 'neo' })).toThrow(SettingsError);
    await expect(updateSettings(directory, { theme: 'missing' })).rejects.toThrow(SettingsError);
    expect(storage.files.get(directory)).toStrictEqual({ theme: 'neo' });
  });

  test('wraps write failures in a storage error', async () => {
    storage.failWrite();
    await expect(writeSettings(directory, { theme: 'base' })).rejects.toSatisfy(
      (error: unknown) => error instanceof SettingsError && error.code === 'storage-error',
    );
  });
});

describe('settings route', () => {
  test('reads and updates settings through the authenticated route', async () => {
    const route = createSettingsRoute(directory);
    expect(SETTINGS_ROUTE).toBe('/api/dshai/mermaid/settings');
    expect(route.path).toBe(SETTINGS_ROUTE);
    expect(route.methods).toEqual(['GET', 'POST']);
    expect(route.requestBody).toBe('buffered');

    const initial = await route.fetch(request(SETTINGS_ROUTE));
    expect(initial.status).toBe(200);
    expect(await initial.json()).toStrictEqual({ ok: true, settings: DEFAULT_SETTINGS });

    const saved = await route.fetch(
      request(SETTINGS_ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ settings: { theme: 'redux' } }),
      }),
    );
    expect(saved.status).toBe(200);
    expect(await saved.json()).toStrictEqual({ ok: true, settings: { theme: 'redux' } });

    const reloaded = await route.fetch(request(SETTINGS_ROUTE));
    expect(await reloaded.json()).toStrictEqual({ ok: true, settings: { theme: 'redux' } });
  });

  test('rejects malformed requests and invalid themes', async () => {
    const route = createSettingsRoute(directory);
    const malformed = await route.fetch(
      request(SETTINGS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }),
    );
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toMatchObject({ ok: false, error: { code: 'invalid-request' } });

    const invalid = await route.fetch(
      request(SETTINGS_ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ settings: { theme: 'missing' } }),
      }),
    );
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ ok: false, error: { code: 'invalid-settings' } });
    expect(storage.files.has(directory)).toBe(false);
  });

  test('returns a storage failure as HTTP 500', async () => {
    storage.failWrite();
    const route = createSettingsRoute(directory);
    const response = await route.fetch(
      request(SETTINGS_ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ settings: { theme: 'base' } }),
      }),
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: 'storage-error' } });
  });
});
