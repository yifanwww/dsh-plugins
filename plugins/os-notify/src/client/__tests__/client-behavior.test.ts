/**
 * Source-level tests for the browser half's settings registration and
 * notification engine.
 *
 * They apply the source module to stubbed Client services and page globals.
 * Rendering the settings form is covered by the jsdom test in
 * `settings-form.test.tsx`.
 */
import type { ComponentType } from 'react';
import { expect, test } from 'vitest';
import { expectTruthy } from '@dshai/test-support/assertions';
import { FOCUS_ROUTE } from '../constants.js';
import { apply, inject } from '../index.js';
import type { ClientContext, SessionRow, SessionStatusEntry, SlotProps, SlotRegistrationOptions } from '../types.js';

type NotificationPermissionValue = 'default' | 'denied' | 'granted';

interface SlotRegistration {
  options: SlotRegistrationOptions;
  component: ComponentType<SlotProps>;
}

interface EffectRecord {
  dispose: () => void;
  label?: string;
}

interface DictionaryRecord {
  namespace: string;
  dicts: Record<string, Record<string, string>>;
}

interface TestWindow {
  dshDesktop?: unknown;
  location: { protocol: string };
  document: {
    visibilityState: string;
    hasFocus(): boolean;
  };
  focus(): void;
  focusCalls: number;
  listeners: Map<string, () => void>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface ShownNotification {
  title: string;
  body: string | undefined;
  silent: boolean | undefined;
  click(): void;
}

interface WindowOptions {
  visibility?: string;
  hasFocus?: boolean;
  desktop?: boolean;
  protocol?: string;
  config?: Record<string, unknown>;
  notifications?: ShownNotification[];
  permission?: NotificationPermissionValue;
}

interface StartOptions {
  window?: WindowOptions;
  context?: Partial<ClientContext>;
}

const testGlobals = globalThis as unknown as {
  window?: unknown;
  fetch?: unknown;
  Notification?: unknown;
};

/** The settings file the stubbed route reports. */
const SETTINGS_FILE = '/home/user/.dsh/storages/dsh-plugin-os-notify/config.json';

interface FetchRecord {
  url: string;
  method: string;
}

/** Requests made by the most recently loaded client bundle. */
let fetchRecords: FetchRecord[] = [];

/** Notification constructor stand-in that records every toast the engine fires. */
function installNotifications(record: ShownNotification[], permission: NotificationPermissionValue = 'granted'): void {
  class RecordingNotification {
    static permission: NotificationPermissionValue = permission;
    static requestPermission = async (): Promise<NotificationPermissionValue> =>
      RecordingNotification.permission === 'default' ? 'granted' : RecordingNotification.permission;
    onclick: (() => void) | null = null;
    close = () => {};

    constructor(title: string, init?: { body?: string; silent?: boolean }) {
      record.push({
        title,
        body: init?.body,
        silent: init?.silent,
        click: () => {
          this.onclick?.();
        },
      });
    }
  }
  testGlobals.Notification = RecordingNotification;
}

/**
 * Install the page globals the browser half reads.
 *
 * @param options.visibility - the `document.visibilityState` the engine sees.
 * @param options.hasFocus - what `document.hasFocus()` reports.
 * @param options.desktop - whether the page exposes the `dshDesktop` bridge.
 * @param options.protocol - the page's URL protocol.
 * @param options.config - the settings the stubbed route answers with.
 * @param options.notifications - array receiving each shown notification.
 * @param options.permission - the Notification API permission the window reports.
 */
function installWindow({
  visibility = 'visible',
  hasFocus = true,
  desktop = false,
  protocol = 'http:',
  config = {},
  notifications = [],
  permission = 'granted',
}: WindowOptions = {}): TestWindow {
  const listeners = new Map<string, () => void>();
  let focused = hasFocus;
  const window: TestWindow = {
    ...(desktop ? { dshDesktop: { protocolVersion: 1 } } : {}),
    location: { protocol },
    document: {
      visibilityState: visibility,
      hasFocus: () => focused,
    },
    focusCalls: 0,
    focus() {
      this.focusCalls += 1;
      focused = true;
    },
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
    listeners,
  };
  testGlobals.window = window;
  installNotifications(notifications, permission);
  fetchRecords = [];
  testGlobals.fetch = async (input: unknown, init?: { method?: string }) => {
    const url = String(input);
    fetchRecords.push({ url, method: init?.method ?? 'GET' });
    if (url === FOCUS_ROUTE) return { ok: true, status: 202, json: async () => ({ ok: true }) };
    return { ok: true, status: 200, json: async () => ({ ok: true, config, file: SETTINGS_FILE }) };
  };
  return window;
}

/** Build a Client context stand-in and capture the slots the module registers into. */
function makeContext(overrides: Partial<ClientContext> = {}): {
  ctx: ClientContext;
  effects: EffectRecord[];
  injections: string[];
  registrations: SlotRegistration[];
  dictionaries: DictionaryRecord[];
} {
  const effects: EffectRecord[] = [];
  const injections: string[] = [];
  const registrations: SlotRegistration[] = [];
  const dictionaries: DictionaryRecord[] = [];
  const ctx: ClientContext = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose: typeof dispose === 'function' ? dispose : () => {}, label });
    },
    locale: {
      register(namespace, dicts) {
        dictionaries.push({ namespace, dicts });
        return () => {};
      },
      bind: () => (key) => key,
    },
    slots: {
      inject(name, callback) {
        injections.push(name);
        const dispose = callback();
        return typeof dispose === 'function' ? dispose : () => {};
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
    sessions: { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} } },
    uiSession: { sessionStatus: { getSnapshot: () => new Map(), subscribe: () => () => {} } },
    uiWorkspace: { openSession() {} },
  };
  Object.assign(ctx, overrides);
  return { ctx, effects, injections, registrations, dictionaries };
}

/** Apply the source module, let the settings read settle, and return the captures. */
async function start({ window: windowOptions, context }: StartOptions = {}) {
  const window = installWindow(windowOptions);
  const instance = makeContext(context);
  apply(instance.ctx);
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  return { ...instance, window };
}

/**
 * A context whose Session status map this test controls.
 *
 * `turn()` replaces the one-Session snapshot and runs every status subscriber,
 * which is exactly what the engine watches.
 */
function createEngineHarness(): {
  context: Pick<ClientContext, 'sessions' | 'uiSession'>;
  turn(running: boolean): void;
} {
  let status: Map<string, SessionStatusEntry> = new Map();
  const listeners = new Set<() => void>();
  const rows: Record<string, SessionRow | undefined> = {
    s1: { displayTitle: 'Ship the toggle', origin: undefined },
  };
  return {
    context: {
      sessions: { list: { getSnapshot: () => ({ byId: rows }), subscribe: () => () => {} } },
      uiSession: {
        sessionStatus: {
          getSnapshot: () => status,
          subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
              listeners.delete(listener);
            };
          },
        },
      },
    },
    turn(running: boolean) {
      status = new Map([['s1', { running }]]);
      for (const listener of listeners) listener();
    },
  };
}

/** Find one registration by slot name. */
function registrationOf(registrations: SlotRegistration[], name: string): SlotRegistration {
  const registration = registrations.find((entry) => entry.options.name === name);
  expectTruthy(registration, `no ${name} registration`);
  return registration;
}

test('registers one settings form on the plugin page in the Plugins page', async () => {
  expect([...inject]).toStrictEqual([
    'slots',
    'locale',
    'uiSession',
    'uiSession:sessionStatus',
    'sessions',
    'uiWorkspace',
  ]);
  const { injections, registrations } = await start();
  expect(injections, 'the form waits for the Plugins page slot').toStrictEqual(['plugins.bundle.config']);
  const form = registrationOf(registrations, 'plugins.bundle.config');
  expect(form.options.key).toBe('@dshai/os-notify');
  expect(form.options.locale).toBe('os-notify');
  expect(registrations.length, 'the form covers only this plugin').toBe(1);
});

test('registers matching English and Chinese dictionaries with the setting copy', async () => {
  const { dictionaries } = await start();
  expect(dictionaries.length).toBe(1);
  const { namespace, dicts } = dictionaries[0];
  expect(namespace).toBe('os-notify');
  expect(dicts.en.turnEndLabel).toBe('Enable Turn completion notifications');
  expect(dicts.zh.turnEndLabel).toBe('启用回合完成通知');
  expect(dicts.en.focusedLabel).toBe('Notify when window is focused');
  expect(dicts.zh.focusedLabel).toBe('窗口聚焦时提醒');
  expect(dicts.en.focusedHint).toBe('When on, notifications appear while you are looking at the app.');
  expect(dicts.zh.focusedHint).toBe('开启时，正在查看应用时仍会提醒。');
  expect(dicts.en.testLabel).toBe('Test notification');
  expect(dicts.en.testHint).toBe('Send one now to check that your system shows it.');
  expect(dicts.en.test).toBe('Send');
  expect(dicts.zh.testLabel).toBe('测试通知');
  expect(dicts.zh.testHint).toBe('立即发送一条，确认系统能够显示。');
  expect(dicts.zh.test).toBe('发送');
  expect(dicts.en.fileLabel, 'the settings file label is gone').toBe(undefined);
  expect(dicts.zh.fileLabel, 'the settings file label is gone').toBe(undefined);
  expect(Object.keys(dicts.en).sort(), 'both locale dictionaries define the same keys').toStrictEqual(
    Object.keys(dicts.zh).sort(),
  );
});

test('stays silent for a finished turn while the window is focused by default', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({ window: { hasFocus: true, notifications }, context: engine.context });
  engine.turn(true);
  engine.turn(false);
  expect(notifications, 'the default settings keep the focused window quiet').toStrictEqual([]);
});

test('notifies for a finished turn while the window is focused when the toggle is on', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: true, config: { whenFocused: true }, notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);
  expect(notifications.map(({ title, body, silent }) => ({ title, body, silent }))).toStrictEqual([
    { title: 'Ship the toggle', body: 'turnEndBody', silent: false },
  ]);
});

test('notifies for a finished turn while the window is unfocused, even with the toggle off', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({ window: { hasFocus: false, notifications }, context: engine.context });
  engine.turn(true);
  engine.turn(false);
  expect(notifications.length).toBe(1);
  expect(notifications[0].body).toBe('turnEndBody');
});

test('honors a settings reply from a Host that still serves the retired switch', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: true, config: { onlyWhenUnfocused: false }, notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);
  expect(notifications.length, 'the old "off" means notify while focused').toBe(1);
});

test('clicking a Desktop notification asks the Host to surface the window and opens its session', async () => {
  const notifications: ShownNotification[] = [];
  const opened: string[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: false, desktop: true, notifications },
    context: { ...engine.context, uiWorkspace: { openSession: (sessionId) => opened.push(sessionId) } },
  });
  engine.turn(true);
  engine.turn(false);
  expect(notifications).toHaveLength(1);

  notifications[0].click();

  expect(opened).toStrictEqual(['s1']);
  expect((testGlobals.window as TestWindow).focusCalls).toBe(1);
  expect(fetchRecords.filter((entry) => entry.url === FOCUS_ROUTE)).toStrictEqual([
    { url: FOCUS_ROUTE, method: 'POST' },
  ]);
});

test('clicking a browser notification focuses the page without calling the Desktop focus route', async () => {
  const notifications: ShownNotification[] = [];
  const opened: string[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: false, notifications },
    context: { ...engine.context, uiWorkspace: { openSession: (sessionId) => opened.push(sessionId) } },
  });
  engine.turn(true);
  engine.turn(false);

  notifications[0].click();

  expect(opened).toStrictEqual(['s1']);
  expect((testGlobals.window as TestWindow).focusCalls).toBe(1);
  expect(fetchRecords.some((entry) => entry.url === FOCUS_ROUTE)).toBe(false);
});

test('a Desktop page on the dsh-app scheme requests focus without the bridge', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: false, protocol: 'dsh-app:', notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);

  notifications[0].click();

  expect(fetchRecords.filter((entry) => entry.url === FOCUS_ROUTE)).toStrictEqual([
    { url: FOCUS_ROUTE, method: 'POST' },
  ]);
});

test('clicking a Desktop notification requests focus even when the page reports itself focused', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: true, desktop: true, config: { whenFocused: true }, notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);

  notifications[0].click();

  expect(fetchRecords.filter((entry) => entry.url === FOCUS_ROUTE)).toStrictEqual([
    { url: FOCUS_ROUTE, method: 'POST' },
  ]);
});

test('a failed Desktop focus request does not prevent the notification from opening its session', async () => {
  const notifications: ShownNotification[] = [];
  const opened: string[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: false, desktop: true, notifications },
    context: { ...engine.context, uiWorkspace: { openSession: (sessionId) => opened.push(sessionId) } },
  });
  engine.turn(true);
  engine.turn(false);
  testGlobals.fetch = async () => {
    throw new Error('offline');
  };

  notifications[0].click();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));

  expect(opened).toStrictEqual(['s1']);
});
