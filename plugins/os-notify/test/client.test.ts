/**
 * Unit tests for the browser half's Settings → Plugins page and its card.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, minimal React and JSX-runtime
 * stand-ins, and the shared UI primitives it requires, then check that the module contributes the
 * Plugins settings section with one expandable OS Notifications card. They
 * cannot prove how the Settings panel paints the page — only a running app can
 * — but they pin the slot contract, the shared controls, and the element trees.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

type Translate = (key: string) => string;
type NotificationPermissionValue = 'default' | 'denied' | 'granted';

interface SessionStatusEntry {
  running?: boolean;
}

interface SessionRow {
  displayTitle?: string;
  origin?: string;
}

interface PluginSettingsService {
  contribute(): () => void;
}

interface SnapshotStore<T> {
  getSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;
  inject(
    names: readonly string[],
    callback: (scope: ClientContext & { pluginSettings: PluginSettingsService }) => void,
  ): () => void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: SlotComponent): () => void;
  };
  sessions: {
    list: SnapshotStore<{ byId: Record<string, SessionRow | undefined> }>;
  };
  uiSession: {
    sessionStatus: SnapshotStore<ReadonlyMap<string, SessionStatusEntry>>;
  };
  uiWorkspace?: {
    openSession?: (sessionId: string) => void;
  };
}

interface SlotRegistrationOptions {
  name: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

interface SlotProps {
  t?: Translate;
}

/** A node produced by the JSX stand-in; tests inspect its plain object tree dynamically. */
interface RenderedElement {
  type: any;
  props: any;
  children: any[];
}

type SlotComponent = (props: SlotProps) => RenderedElement;

interface SlotRegistration {
  options: SlotRegistrationOptions;
  component: SlotComponent;
}

interface EffectRecord {
  dispose: () => void;
  label?: string;
}

interface DictionaryRecord {
  namespace: string;
  dicts: Record<string, Record<string, string>>;
}

interface PluginModule {
  apply(ctx: ClientContext): void;
}

interface ModuleRegistration {
  id: string;
  meta(): {
    stylesheets: Record<string, { text(): string }>;
  };
  factory(requireModule: (name: string) => unknown): PluginModule;
}

interface TestWindow {
  dshDesktop?: unknown;
  document: {
    visibilityState: string;
    hasFocus(): boolean;
  };
  focus(): void;
  focusCalls: number;
  listeners: Map<string, () => void>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  __ModuleLoader__?: {
    load(value: ModuleRegistration): void;
  };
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

/** Distinguishes module instances; ESM caches a specifier after its first import. */
let loads = 0;

/** Setters captured from the React stand-in's `useState`, in call order. */
let setters: unknown[] = [];

/** The settings file the stubbed route reports. */
const SETTINGS_FILE = '/home/user/.dsh/storages/dsh-plugin-os-notify/config.json';

/** The Host route the Desktop click handler asks to surface the main window. */
const FOCUS_ROUTE = '/api/dsh-plugin-os-notify/focus-window';

interface FetchRecord {
  url: string;
  method: string;
  keepalive: boolean;
}

/** Requests made by the most recently loaded client bundle. */
let fetchRecords: FetchRecord[] = [];

/** The automatic JSX runtime's element shape: React drops hidden children. */
function jsxElement(type: unknown, props: Record<string, unknown> | null = null): RenderedElement {
  const { children, ...rest } = props ?? {};
  const values = children === undefined ? [] : Array.isArray(children) ? children : [children];
  const visible = values
    .flat(Infinity)
    .filter((child) => child !== null && child !== undefined && typeof child !== 'boolean');
  return { type, props: rest, children: visible };
}

/** The automatic JSX runtime the compiled browser bundle requires. */
const jsxRuntime = {
  Fragment: 'fragment',
  jsx: jsxElement,
  jsxs: jsxElement,
};

/** React stand-in: elements are plain trees, and hooks resolve synchronously. */
const React = {
  useSyncExternalStore<T>(_subscribe: unknown, getSnapshot: () => T): T {
    return getSnapshot();
  },
  useState<T>(initial: T | (() => T)) {
    const value = typeof initial === 'function' ? (initial as () => T)() : initial;
    return [value, (next: unknown) => setters.push(next)];
  },
  useId(): string {
    return 'os-notify-body';
  },
};

/** The shared UI primitives the browser half requires, as comparable identities. */
const primitives = {
  Button: function Button() {
    return null;
  },
  Switch: function Switch() {
    return null;
  },
  IconChevronDownOutlineRegular: function IconChevronDownOutlineRegular() {
    return null;
  },
  IconChevronRightOutlineRegular: function IconChevronRightOutlineRegular() {
    return null;
  },
  IconCordisPluginOutlineMedium: function IconCordisPluginOutlineMedium() {
    return null;
  },
};

/** The page module table: React and the shared UI primitives, nothing else. */
function requireModule(name: string): unknown {
  if (name === 'react') return React;
  if (name === 'react/jsx-runtime') return jsxRuntime;
  if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
  throw new Error(`unexpected module-table request: ${name}`);
}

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
 * @param options.config - the settings the stubbed route answers with.
 * @param options.notifications - array receiving each shown notification.
 * @param options.permission - the Notification API permission the window reports.
 */
function installWindow({
  visibility = 'visible',
  hasFocus = true,
  desktop = false,
  config = {},
  notifications = [],
  permission = 'granted',
}: WindowOptions = {}): TestWindow {
  const listeners = new Map<string, () => void>();
  let focused = hasFocus;
  const window: TestWindow = {
    ...(desktop ? { dshDesktop: { protocolVersion: 1 } } : {}),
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
  testGlobals.fetch = async (input: unknown, init?: { method?: string; keepalive?: boolean }) => {
    const url = String(input);
    fetchRecords.push({ url, method: init?.method ?? 'GET', keepalive: init?.keepalive === true });
    if (url === FOCUS_ROUTE) return { ok: true, status: 202, json: async () => ({ ok: true }) };
    return { ok: true, status: 200, json: async () => ({ ok: true, config, file: SETTINGS_FILE }) };
  };
  return window;
}

/** Load the browser bundle and return the plugin object its factory builds. */
async function loadPlugin(windowOptions?: WindowOptions): Promise<PluginModule> {
  const window = installWindow(windowOptions);
  let registration: ModuleRegistration | undefined;
  window.__ModuleLoader__ = {
    load(value) {
      registration = value;
    },
  };
  loads += 1;
  await import(`../lib/client.js?case=${loads}`);
  assert.ok(registration, 'client.js must register a module');
  const registered = registration;
  assert.equal(registered.id, '@dshai/os-notify');
  assert.equal(typeof registered.meta, 'function', 'client.js must register stylesheet metadata');
  const stylesheets = registered.meta().stylesheets;
  assert.deepEqual(Object.keys(stylesheets), ['client.css']);
  const css = stylesheets['client.css'].text();
  assert.match(css, /\.dsh-plugin-os-notify-card\s*\{/);
  assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length, 'styles have balanced braces');
  for (const [, selector, body] of css.matchAll(/([^{}]+:hover[^{}]*)\{([^{}]*)\}/g)) {
    assert.doesNotMatch(
      body,
      /var\(--dsw-alias-bg-layer-\d+\)/,
      `${selector.trim()} must use an interaction color instead of a background layer`,
    );
  }
  return registered.factory(requireModule);
}

/** Build a Client context stand-in and capture the slots the module registers into. */
function makeContext(overrides: Partial<ClientContext> = {}): {
  ctx: ClientContext & { pluginSettings: PluginSettingsService };
  effects: EffectRecord[];
  injections: string[];
  registrations: SlotRegistration[];
  contributions: string[];
  dictionaries: DictionaryRecord[];
} {
  const effects: EffectRecord[] = [];
  const injections: string[] = [];
  const registrations: SlotRegistration[] = [];
  const contributions: string[] = [];
  const dictionaries: DictionaryRecord[] = [];
  const ctx: ClientContext & { pluginSettings: PluginSettingsService } = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose: typeof dispose === 'function' ? dispose : () => {}, label });
    },
    inject(names, callback) {
      if (names.includes('pluginSettings')) callback(ctx);
      return () => {};
    },
    pluginSettings: {
      contribute() {
        contributions.push('contribute');
        return () => contributions.push('release');
      },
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
  return { ctx, effects, injections, registrations, contributions, dictionaries };
}

/** Apply the loaded plugin, let the settings read settle, and return the captures. */
async function start({ window: windowOptions, context }: StartOptions = {}) {
  setters = [];
  const plugin = await loadPlugin(windowOptions);
  const instance = makeContext(context);
  plugin.apply(instance.ctx);
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  return { ...instance, plugin };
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
  assert.ok(registration, `no ${name} registration`);
  return registration;
}

test('claims the Plugins settings page and contributes one card', async () => {
  const { injections, registrations, contributions } = await start();
  assert.deepEqual(contributions, ['contribute'], 'the page exists while this plugin is enabled');
  assert.deepEqual(injections, ['settings.plugins.card'], 'the card waits for the hub slot');
  const card = registrationOf(registrations, 'settings.plugins.card');
  assert.equal(card.options.id, 'os-notify');
  assert.equal(card.options.order, 10);
  assert.equal(card.options.locale, 'os-notify');
  assert.equal(card.options.label?.(), 'cardTitle');
  assert.equal(registrations.length, 1, 'the page itself belongs to @dshai/settings-plugins');
});

test('registers matching English and Chinese dictionaries with the setting copy', async () => {
  const { dictionaries } = await start();
  assert.equal(dictionaries.length, 1);
  const { namespace, dicts } = dictionaries[0];
  assert.equal(namespace, 'os-notify');
  assert.equal(dicts.en.turnEndLabel, 'Enable Turn completion notifications');
  assert.equal(dicts.zh.turnEndLabel, '启用回合完成通知');
  assert.equal(dicts.en.focusedLabel, 'Notify when window is focused');
  assert.equal(dicts.zh.focusedLabel, '窗口聚焦时提醒');
  assert.equal(dicts.en.focusedHint, 'When on, notifications appear while you are looking at the app.');
  assert.equal(dicts.zh.focusedHint, '开启时，正在查看应用时仍会提醒。');
  assert.equal(dicts.en.testLabel, 'Test notification');
  assert.equal(dicts.en.testHint, 'Send one now to check that your system shows it.');
  assert.equal(dicts.en.test, 'Send');
  assert.equal(dicts.zh.testLabel, '测试通知');
  assert.equal(dicts.zh.testHint, '立即发送一条，确认系统能够显示。');
  assert.equal(dicts.zh.test, '发送');
  assert.equal(dicts.en.fileLabel, undefined, 'the settings file label is gone');
  assert.equal(dicts.zh.fileLabel, undefined, 'the settings file label is gone');
  assert.deepEqual(
    Object.keys(dicts.en).sort(),
    Object.keys(dicts.zh).sort(),
    'both locale dictionaries define the same keys',
  );
});

test('folds the card and renders the five shared switches', async () => {
  const { registrations } = await start();
  const card = registrationOf(registrations, 'settings.plugins.card');
  const element = card.component({ t: (key) => key });

  const header = element.children.find((node) => node.type === 'button');
  assert.equal(header.props['aria-expanded'], false);
  assert.equal(header.props['aria-controls'], 'os-notify-body');
  assert.deepEqual(
    header.children.map((node: RenderedElement) => node.props?.className),
    ['dsh-plugin-os-notify-cardTitle', 'dsh-plugin-os-notify-chevron'],
  );
  assert.equal(
    header.children[1].children[0].type,
    primitives.IconChevronRightOutlineRegular,
    'the folded heading draws the shared right chevron',
  );

  const body = element.children.find((node) => node.props?.className === 'dsh-plugin-os-notify-cardBody');
  assert.equal(body.props.hidden, true, 'the settings stay folded until the heading is pressed');

  header.props.onClick();
  assert.equal(setters.length, 1);
  assert.equal(typeof setters[0], 'function');
  const toggle = setters[0] as (value: boolean) => boolean;
  assert.equal(toggle(false), true);
  assert.equal(toggle(true), false);

  // The body stays mounted while folded; render it directly to inspect the settings.
  const settings = body.children[0].type(body.children[0].props);
  const toggleRows = settings.children.filter((node: RenderedElement) => typeof node.type === 'function');
  assert.equal(toggleRows.length, 5, 'one row per stored flag');
  assert.deepEqual(
    toggleRows.map((row: RenderedElement) => row.props.label),
    ['turnEndLabel', 'approvalLabel', 'focusedLabel', 'subagentsLabel', 'soundLabel'],
  );
  assert.deepEqual(
    toggleRows.map(
      (row: RenderedElement) =>
        row.type(row.props).children.find((node: RenderedElement) => node.type === primitives.Switch).props.checked,
    ),
    [true, true, false, false, true],
    'the focused-window notification is opt-in',
  );
  for (const row of toggleRows) {
    const rendered = row.type(row.props);
    assert.equal(rendered.props.className, 'dsh-plugin-os-notify-row');
    const control = rendered.children.find((node: RenderedElement) => node.type === primitives.Switch);
    assert.ok(control, 'each row uses the shared switch');
    assert.equal(typeof control.props.checked, 'boolean');
    assert.equal(control.props.label, row.props.label);
  }

  const actionRows = settings.children.filter(
    (node: RenderedElement) => node.props?.className === 'dsh-plugin-os-notify-row',
  );
  const testRow = actionRows.find((row: RenderedElement) =>
    row.children.some((node: RenderedElement) => node.type === primitives.Button),
  );
  assert.ok(testRow, 'the test notification has its own row');
  const testText = testRow.children.find(
    (node: RenderedElement) => node.props?.className === 'dsh-plugin-os-notify-rowText',
  );
  assert.ok(testText, 'the test notification row has a title and description');
  assert.deepEqual(
    testText.children.map((node: RenderedElement) => [node.props.className, node.children]),
    [
      ['dsh-plugin-os-notify-labelText', ['testLabel']],
      ['dsh-plugin-os-notify-hint', ['testHint']],
    ],
  );
  const button = testRow.children.find((node: RenderedElement) => node.type === primitives.Button);
  assert.deepEqual(button.children, ['test']);

  assert.equal(
    settings.children.some((node: RenderedElement) => node.props?.className === 'dsh-plugin-os-notify-footer'),
    false,
    'the settings file path is not shown',
  );
  assert.equal(JSON.stringify(settings).includes(SETTINGS_FILE), false);
});

test('clears the permission prompt after notification permission is granted', async () => {
  const { registrations } = await start({ window: { permission: 'default' } });
  const card = registrationOf(registrations, 'settings.plugins.card');
  const element = card.component({ t: (key) => key });
  const body = element.children.find((node) => node.props?.className === 'dsh-plugin-os-notify-cardBody');
  const settings = body.children[0].type(body.children[0].props);
  const rows = settings.children.filter(
    (node: RenderedElement) => node.props?.className === 'dsh-plugin-os-notify-row',
  );
  const buttonIn = (row: RenderedElement | undefined, label: string) =>
    row?.children.find((node: RenderedElement) => node.type === primitives.Button && node.children[0] === label);
  const testRow = rows.find((row: RenderedElement) => buttonIn(row, 'test'));
  const permissionRow = rows.find((row: RenderedElement) => buttonIn(row, 'requestPermission'));
  assert.ok(testRow, 'the test notification row is shown');
  assert.ok(permissionRow, 'the permission row is shown while permission is undecided');

  buttonIn(testRow, 'test').props.onClick();
  assert.equal(setters.at(-1), 'permissionNeeded');

  buttonIn(permissionRow, 'requestPermission').props.onClick();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(setters.slice(-2), ['granted', ''], 'granting permission clears the stale instruction');
});

test('clicking the test notification requests Desktop focus too', async () => {
  const notifications: ShownNotification[] = [];
  const { registrations } = await start({ window: { hasFocus: false, desktop: true, notifications } });
  const card = registrationOf(registrations, 'settings.plugins.card');
  const element = card.component({ t: (key) => key });
  const body = element.children.find((node) => node.props?.className === 'dsh-plugin-os-notify-cardBody');
  const settings = body.children[0].type(body.children[0].props);
  const rows = settings.children.filter(
    (node: RenderedElement) => node.props?.className === 'dsh-plugin-os-notify-row',
  );
  const testRow = rows.find((row: RenderedElement) =>
    row.children.some((node: RenderedElement) => node.type === primitives.Button),
  );
  const button = testRow.children.find((node: RenderedElement) => node.type === primitives.Button);

  button.props.onClick();
  assert.equal(notifications.length, 1);
  assert.equal(
    fetchRecords.some((entry) => entry.url === FOCUS_ROUTE),
    false,
    'sending the test notification does not request focus yet',
  );

  notifications[0].click();

  assert.deepEqual(
    fetchRecords.filter((entry) => entry.url === FOCUS_ROUTE),
    [{ url: FOCUS_ROUTE, method: 'POST', keepalive: true }],
  );
});

test('stays silent for a finished turn while the window is focused by default', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({ window: { hasFocus: true, notifications }, context: engine.context });
  engine.turn(true);
  engine.turn(false);
  assert.deepEqual(notifications, [], 'the default settings keep the focused window quiet');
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
  assert.deepEqual(
    notifications.map(({ title, body, silent }) => ({ title, body, silent })),
    [{ title: 'Ship the toggle', body: 'turnEndBody', silent: false }],
  );
});

test('notifies for a finished turn while the window is unfocused, even with the toggle off', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({ window: { hasFocus: false, notifications }, context: engine.context });
  engine.turn(true);
  engine.turn(false);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].body, 'turnEndBody');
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
  assert.equal(notifications.length, 1, 'the old "off" means notify while focused');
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
  assert.equal(notifications.length, 1);

  notifications[0].click();

  assert.deepEqual(opened, ['s1']);
  assert.equal((testGlobals.window as TestWindow).focusCalls, 1);
  assert.deepEqual(
    fetchRecords.filter((entry) => entry.url === FOCUS_ROUTE),
    [{ url: FOCUS_ROUTE, method: 'POST', keepalive: true }],
  );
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

  assert.deepEqual(opened, ['s1']);
  assert.equal((testGlobals.window as TestWindow).focusCalls, 1);
  assert.equal(
    fetchRecords.some((entry) => entry.url === FOCUS_ROUTE),
    false,
  );
});

test('clicking a notification while Desktop is already focused does not launch another instance', async () => {
  const notifications: ShownNotification[] = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: true, desktop: true, config: { whenFocused: true }, notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);

  notifications[0].click();

  assert.equal(
    fetchRecords.some((entry) => entry.url === FOCUS_ROUTE),
    false,
  );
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

  assert.deepEqual(opened, ['s1']);
});
