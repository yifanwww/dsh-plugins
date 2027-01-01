import { join } from 'node:path';
import { beforeEach, expect, test, vi } from 'vitest';

import {
  DEFAULT_CONFIG,
  FOCUS_ROUTE,
  ROUTE,
  apply,
  configDirectory,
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
    join('C:/home/.dsh', 'storages', '@dshai-os-notify'),
  );
  expect(configDirectory({ DSH_HOME: '  ' }, 'C:/home/user')).toBe(
    join('C:/home/user', '.dsh', 'storages', '@dshai-os-notify'),
  );
});

test('normalizeConfig fills every default from nothing', () => {
  expect(normalizeConfig(undefined)).toStrictEqual(DEFAULT_CONFIG);
  expect(normalizeConfig(null)).toStrictEqual(DEFAULT_CONFIG);
  expect(normalizeConfig('nonsense')).toStrictEqual(DEFAULT_CONFIG);
});

test('normalizeConfig keeps boolean values and ignores other keys', () => {
  const config = normalizeConfig({
    turnEnd: false,
    approval: 'yes',
    sound: false,
    extra: true,
    onlyWhenUnfocused: false,
    triggers: { turnEnd: false },
  });
  expect(config).toStrictEqual({ ...DEFAULT_CONFIG, turnEnd: false, sound: false });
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
