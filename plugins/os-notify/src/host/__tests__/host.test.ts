import { join } from 'node:path';
import { beforeEach, expect, test, vi } from 'vitest';

import {
  DEFAULT_CONFIG,
  FOCUS_ROUTE,
  ROUTE,
  apply,
  configDirectory,
  legacyConfigDirectories,
  normalizeConfig,
  readConfig,
  writeConfig,
} from '../index.js';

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
  storage.readSettingsFile.mockClear();
  storage.writeSettingsFile.mockClear();
});

const home = join('virtual', 'home');
const env = { DSH_HOME: home };

test('configDirectory puts the settings under $DSH_HOME/storages', () => {
  expect(configDirectory({ DSH_HOME: 'C:/home/.dsh' }, 'C:/home/user')).toBe(
    join('C:/home/.dsh', 'storages', 'dsh-plugin-os-notify'),
  );
  expect(configDirectory({ DSH_HOME: '  ' }, 'C:/home/user')).toBe(
    join('C:/home/user', '.dsh', 'storages', 'dsh-plugin-os-notify'),
  );
});

test('legacyConfigDirectories names the pre-rename directory', () => {
  expect(legacyConfigDirectories({ DSH_HOME: 'C:/home/.dsh' }, 'C:/home/user')).toStrictEqual([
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
  const directory = configDirectory(env);
  storage.files.set(directory, { onlyWhenUnfocused: false });
  expect(await readConfig(directory)).toStrictEqual({ ...DEFAULT_CONFIG, whenFocused: true });
});

test('readConfig returns the defaults when no stored config is available', async () => {
  expect(await readConfig(configDirectory(env))).toStrictEqual(DEFAULT_CONFIG);
});

test('writeConfig persists normalized settings that readConfig returns', async () => {
  const directory = configDirectory(env);
  const written = await writeConfig(directory, { turnEnd: false, includeSubagents: true, webhooks: { feishu: {} } });
  expect(written).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, includeSubagents: true });
  expect(storage.writeSettingsFile).toHaveBeenLastCalledWith(directory, written);
  expect(storage.files.get(directory)).toStrictEqual(written);
  expect(await readConfig(directory)).toStrictEqual(written);
});

test('writeConfig replaces an existing stored config', async () => {
  const directory = configDirectory(env);
  await writeConfig(directory, { turnEnd: true });
  await writeConfig(directory, { turnEnd: false });
  expect((await readConfig(directory)).turnEnd).toBe(false);
  expect([...storage.files.keys()]).toStrictEqual([directory]);
});

test('readConfig falls back to the pre-rename file until this plugin saves', async () => {
  const legacy = legacyConfigDirectories(env)[0];
  storage.files.set(legacy, { triggers: { turnEnd: false, approval: false } });
  const imported = await readConfig(configDirectory(env), legacyConfigDirectories(env));
  expect(imported).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, approval: false });

  await writeConfig(configDirectory(env), { turnEnd: true });
  const own = await readConfig(configDirectory(env), legacyConfigDirectories(env));
  expect(own.turnEnd).toBe(true);
  expect(own.approval).toBe(true);
});

test('apply registers the settings and window-focus routes', () => {
  const routes = new Map<string, { methods?: readonly string[] }>();
  const ctx = {
    connection: {
      fetch: {
        register(route: { path: string; methods?: readonly string[] }) {
          routes.set(route.path, route);
          return () => {
            routes.delete(route.path);
          };
        },
      },
    },
    effect(run: () => void | (() => void)) {
      const dispose = run();
      return typeof dispose === 'function' ? dispose : () => {};
    },
    logger: { warn() {} },
  } as unknown as Parameters<typeof apply>[0];

  apply(ctx);

  expect(routes.size).toBe(2);
  expect(routes.has(ROUTE)).toBe(true);
  expect(routes.get(FOCUS_ROUTE)?.methods).toStrictEqual(['POST']);
});
