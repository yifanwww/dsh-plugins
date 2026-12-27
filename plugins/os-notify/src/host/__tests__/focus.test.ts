import type { SpawnOptions } from 'node:child_process';
import { expect, test } from 'vitest';
import { FOCUS_ROUTE, createFocusHandler, desktopFocusLaunch, requestDesktopFocus } from '../focus.js';

interface FocusChild {
  on(event: 'error', listener: () => void): unknown;
  unref(): void;
}

const desktopEnvironment = {
  ELECTRON_RUN_AS_NODE: '1',
  DSH_PROFILE: 'desktop',
  KEEP_ME: 'yes',
};

test('desktopFocusLaunch only opens the deep link from a desktop Host', () => {
  expect(desktopFocusLaunch({}, 'win32')).toBeUndefined();
  expect(desktopFocusLaunch({ DSH_PROFILE: 'desktop' }, 'win32')).toBeUndefined();
  expect(desktopFocusLaunch({ ELECTRON_RUN_AS_NODE: '1', DSH_PROFILE: 'web' }, 'win32')).toBeUndefined();

  const environment = { ...desktopEnvironment };
  const launch = desktopFocusLaunch(environment, 'win32');
  expect(launch?.command).toBe('cmd.exe');
  expect(launch?.args).toStrictEqual(['/d', '/c', 'start', '', 'dsh://open']);
  expect(launch?.environment.ELECTRON_RUN_AS_NODE).toBeUndefined();
  expect(launch?.environment.KEEP_ME).toBe('yes');
  expect(launch?.environment.DSH_PROFILE).toBe('desktop');
  expect(environment.ELECTRON_RUN_AS_NODE, 'launch preparation does not mutate the Host environment').toBe('1');
});

test('desktopFocusLaunch accepts the packaged Desktop Host without DSH_PROFILE', () => {
  const launch = desktopFocusLaunch({ ELECTRON_RUN_AS_NODE: '1', KEEP_ME: 'yes' }, 'win32');
  expect(launch?.command).toBe('cmd.exe');
  expect(launch?.args).toStrictEqual(['/d', '/c', 'start', '', 'dsh://open']);
  expect(launch?.environment.ELECTRON_RUN_AS_NODE).toBeUndefined();
  expect(launch?.environment.KEEP_ME).toBe('yes');
});

test('desktopFocusLaunch accepts differently cased Windows environment keys', () => {
  const launch = desktopFocusLaunch({ electron_run_as_node: '1', dsh_profile: 'desktop', Keep_Me: 'yes' }, 'linux');
  expect(launch?.command).toBe('xdg-open');
  expect(launch?.args).toStrictEqual(['dsh://open']);
  expect(launch?.environment.electron_run_as_node).toBeUndefined();
  expect(launch?.environment.Keep_Me).toBe('yes');
});

test('desktopFocusLaunch maps each supported platform to its URL opener', () => {
  expect(desktopFocusLaunch(desktopEnvironment, 'darwin')).toMatchObject({
    command: '/usr/bin/open',
    args: ['dsh://open'],
  });
  expect(desktopFocusLaunch(desktopEnvironment, 'linux')).toMatchObject({
    command: 'xdg-open',
    args: ['dsh://open'],
  });
  expect(desktopFocusLaunch(desktopEnvironment, 'freebsd')).toBeUndefined();
});

test('requestDesktopFocus starts one detached URL opener and releases it', () => {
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
    on(event, listener) {
      expect(event).toBe('error');
      expect(typeof listener).toBe('function');
      errorListeners += 1;
      return undefined;
    },
    unref() {
      unrefs += 1;
    },
  };

  const started = requestDesktopFocus(desktopEnvironment, 'linux', (command, args, options: SpawnOptions) => {
    calls.push({
      command,
      args,
      env: options.env,
      detached: options.detached,
      stdio: options.stdio,
      windowsHide: options.windowsHide,
    });
    return child;
  });

  expect(started).toBe(true);
  expect(calls).toHaveLength(1);
  expect(calls[0]?.command).toBe('xdg-open');
  expect(calls[0]?.args).toStrictEqual(['dsh://open']);
  expect(calls[0]?.env?.KEEP_ME).toBe('yes');
  expect(calls[0]?.env?.ELECTRON_RUN_AS_NODE).toBeUndefined();
  expect(calls[0]?.detached).toBe(true);
  expect(calls[0]?.stdio).toBe('ignore');
  expect(calls[0]?.windowsHide).toBe(true);
  expect(errorListeners, 'an asynchronous spawn error cannot crash the Host').toBe(1);
  expect(unrefs, 'the Host does not wait for the short-lived URL opener').toBe(1);
});

test('requestDesktopFocus refuses non-desktop Hosts and catches a synchronous spawn failure', () => {
  let called = false;
  const child: FocusChild = { on: () => undefined, unref: () => undefined };
  expect(
    requestDesktopFocus({}, 'linux', () => {
      called = true;
      return child;
    }),
  ).toBe(false);
  expect(called).toBe(false);
  expect(
    requestDesktopFocus(desktopEnvironment, 'linux', () => {
      throw new Error('spawn failed');
    }),
  ).toBe(false);
});

test('the focus handler accepts a deep-link launch and reports when it is unavailable', async () => {
  const request = new Request(`http://dsh.local${FOCUS_ROUTE}`, { method: 'POST' });
  const accepted = await createFocusHandler(() => true)(request);
  expect(accepted.status).toBe(202);
  expect(await accepted.json()).toStrictEqual({ ok: true });

  const unavailable = await createFocusHandler(() => false)(request);
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toStrictEqual({
    ok: false,
    code: 'desktop-unavailable',
    error: 'window focus is only available from DSH Desktop',
  });

  const failed = await createFocusHandler(() => {
    throw new Error('launch failed');
  })(request);
  expect(failed.status).toBe(503);
  expect(await failed.json()).toStrictEqual({ ok: false, code: 'focus-failed', error: 'launch failed' });

  const wrongMethod = await createFocusHandler(() => true)(new Request(`http://dsh.local${FOCUS_ROUTE}`));
  expect(wrongMethod.status).toBe(405);
});
