import assert from 'node:assert/strict';
import type { SpawnOptions } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  DEFAULT_CONFIG,
  FOCUS_ROUTE,
  ROUTE,
  apply,
  configDirectory,
  createFocusHandler,
  desktopFocusLaunch,
  legacyConfigDirectories,
  normalizeConfig,
  readConfig,
  requestDesktopFocus,
  writeConfig,
} from '../lib/index.js';

/** A throwaway directory that the cleanup callback removes. */
async function withDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-plugin-os-notify-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

interface FocusChild {
  on(event: 'error', listener: () => void): unknown;
  unref(): void;
}

type FocusSpawner = (command: string, args: readonly string[], options: SpawnOptions) => FocusChild;

/** Tests import the emitted JavaScript, whose default `spawn` parameter is the overloaded Node API. */
function injectSpawner(spawner: FocusSpawner): Parameters<typeof requestDesktopFocus>[2] {
  return spawner as unknown as Parameters<typeof requestDesktopFocus>[2];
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

test('desktopFocusLaunch only runs for a non-development Desktop Host', () => {
  assert.equal(desktopFocusLaunch({}, 'DeepSeek Harness.exe'), undefined);
  assert.equal(
    desktopFocusLaunch({ ELECTRON_RUN_AS_NODE: '1', DSH_DESKTOP_DEV_APP: '1' }, 'DeepSeek Harness.exe'),
    undefined,
  );
  const environment = { ELECTRON_RUN_AS_NODE: '1', DSH_PROFILE: 'desktop' };
  const launch = desktopFocusLaunch(environment, 'DeepSeek Harness.exe');
  assert.equal(launch?.executable, 'DeepSeek Harness.exe');
  assert.equal(launch?.environment.ELECTRON_RUN_AS_NODE, undefined);
  assert.equal(launch?.environment.DSH_PROFILE, 'desktop');
  assert.equal(environment.ELECTRON_RUN_AS_NODE, '1', 'the launch preparation does not mutate the Host environment');
});

test('requestDesktopFocus starts one detached app instance and releases it', () => {
  const environment = { ELECTRON_RUN_AS_NODE: '1', KEEP_ME: 'yes' };
  const calls: Array<{
    command: string;
    args: readonly string[];
    env: NodeJS.ProcessEnv | undefined;
    detached: boolean | undefined;
    stdio: unknown;
    windowsHide: boolean | undefined;
  }> = [];
  let errorListeners = 0;
  let unrefs = 0;
  const child: FocusChild = {
    on(event: 'error', listener: () => void) {
      assert.equal(event, 'error');
      assert.equal(typeof listener, 'function');
      errorListeners += 1;
      return undefined;
    },
    unref() {
      unrefs += 1;
    },
  };
  const started = requestDesktopFocus(
    environment,
    'C:/DeepSeek Harness.exe',
    injectSpawner((command, args, options) => {
      calls.push({
        command,
        args,
        env: options.env,
        detached: options.detached,
        stdio: options.stdio,
        windowsHide: options.windowsHide,
      });
      return child;
    }),
  );
  assert.equal(started, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, 'C:/DeepSeek Harness.exe');
  assert.deepEqual(calls[0].args, []);
  assert.equal(calls[0].env?.KEEP_ME, 'yes');
  assert.equal(calls[0].env?.ELECTRON_RUN_AS_NODE, undefined);
  assert.equal(calls[0].detached, true);
  assert.equal(calls[0].stdio, 'ignore');
  assert.equal(calls[0].windowsHide, true);
  assert.equal(errorListeners, 1, 'an asynchronous spawn error cannot crash the Host');
  assert.equal(unrefs, 1, 'the Host does not wait for the short-lived second instance');
});

test('requestDesktopFocus refuses non-Desktop Hosts and catches a synchronous spawn failure', () => {
  let called = false;
  const child: FocusChild = { on: () => undefined, unref() {} };
  assert.equal(
    requestDesktopFocus(
      {},
      'node.exe',
      injectSpawner(() => {
        called = true;
        return child;
      }),
    ),
    false,
  );
  assert.equal(called, false);
  assert.equal(
    requestDesktopFocus(
      { ELECTRON_RUN_AS_NODE: '1' },
      'DeepSeek Harness.exe',
      injectSpawner(() => {
        throw new Error('spawn failed');
      }),
    ),
    false,
  );
});

test('the focus handler accepts a Desktop relaunch and reports when it is unavailable', async () => {
  const request = new Request(`http://dsh.local${FOCUS_ROUTE}`, { method: 'POST' });
  const accepted = await createFocusHandler(() => true)(request);
  assert.equal(accepted.status, 202);
  assert.deepEqual(await accepted.json(), { ok: true });

  const unavailable = await createFocusHandler(() => false)(request);
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), {
    ok: false,
    code: 'desktop-unavailable',
    error: 'window focus is only available from DSH Desktop',
  });

  const failed = await createFocusHandler(() => {
    throw new Error('launch failed');
  })(request);
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { ok: false, code: 'focus-failed', error: 'launch failed' });

  const wrongMethod = await createFocusHandler(() => true)(new Request(`http://dsh.local${FOCUS_ROUTE}`));
  assert.equal(wrongMethod.status, 405);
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
  assert.equal(routes.size, 2);
  assert.ok(routes.has(ROUTE));
  assert.deepEqual(routes.get(FOCUS_ROUTE)?.methods, ['POST']);
});
