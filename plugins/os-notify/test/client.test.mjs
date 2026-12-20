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

/** Distinguishes module instances; ESM caches a specifier after its first import. */
let loads = 0;

/** Setters captured from the React stand-in's `useState`, in call order. */
let setters = [];

/** The settings file the stubbed route reports. */
const SETTINGS_FILE = '/home/user/.dsh/storages/dsh-plugin-os-notify/config.json';

/** The automatic JSX runtime's element shape: React drops hidden children. */
function jsxElement(type, props) {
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
  useSyncExternalStore(_subscribe, getSnapshot) {
    return getSnapshot();
  },
  useState(initial) {
    const value = typeof initial === 'function' ? initial() : initial;
    return [value, (next) => setters.push(next)];
  },
  useId() {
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
function requireModule(name) {
  if (name === 'react') return React;
  if (name === 'react/jsx-runtime') return jsxRuntime;
  if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
  throw new Error(`unexpected module-table request: ${name}`);
}

/** Notification constructor stand-in that records every toast the engine fires. */
function installNotifications(record, permission = 'granted') {
  function RecordingNotification(title, init) {
    record.push({ title, body: init?.body, silent: init?.silent });
    this.close = () => {};
  }
  RecordingNotification.permission = permission;
  RecordingNotification.requestPermission = async () => (permission === 'default' ? 'granted' : permission);
  globalThis.Notification = RecordingNotification;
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
  config = {},
  notifications = [],
  permission = 'granted',
} = {}) {
  const listeners = new Map();
  const window = {
    document: {
      visibilityState: visibility,
      hasFocus: () => hasFocus,
    },
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
    listeners,
  };
  globalThis.window = window;
  installNotifications(notifications, permission);
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ ok: true, config, file: SETTINGS_FILE }),
  });
  return window;
}

/** Load the browser bundle and return the plugin object its factory builds. */
async function loadPlugin(windowOptions) {
  const window = installWindow(windowOptions);
  let registration;
  window.__ModuleLoader__ = {
    load(value) {
      registration = value;
    },
  };
  loads += 1;
  await import(`../lib/client.js?case=${loads}`);
  assert.ok(registration, 'client.js must register a module');
  assert.equal(registration.id, 'dsh-plugin-os-notify');
  assert.equal(typeof registration.meta, 'function', 'client.js must register stylesheet metadata');
  const stylesheets = registration.meta().stylesheets;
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
  return registration.factory(requireModule);
}

/** Build a Client context stand-in and capture the slots the module registers into. */
function makeContext(overrides = {}) {
  const effects = [];
  const injections = [];
  const registrations = [];
  const contributions = [];
  const dictionaries = [];
  const ctx = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose, label });
      return dispose;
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
        return callback();
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
    sessions: { list: { getSnapshot: () => ({ byId: {} }) } },
    uiSession: { sessionStatus: { getSnapshot: () => new Map(), subscribe: () => () => {} } },
    uiWorkspace: { openSession() {} },
  };
  Object.assign(ctx, overrides);
  return { ctx, effects, injections, registrations, contributions, dictionaries };
}

/** Apply the loaded plugin, let the settings read settle, and return the captures. */
async function start({ window: windowOptions, context } = {}) {
  setters = [];
  const plugin = await loadPlugin(windowOptions);
  const instance = makeContext(context);
  plugin.apply(instance.ctx);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { ...instance, plugin };
}

/**
 * A context whose Session status map this test controls.
 *
 * `turn()` replaces the one-Session snapshot and runs every status subscriber,
 * which is exactly what the engine watches.
 */
function createEngineHarness() {
  let status = new Map();
  const listeners = new Set();
  const rows = { s1: { displayTitle: 'Ship the toggle', origin: undefined } };
  return {
    context: {
      sessions: { list: { getSnapshot: () => ({ byId: rows }) } },
      uiSession: {
        sessionStatus: {
          getSnapshot: () => status,
          subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        },
      },
    },
    turn(running) {
      status = new Map([['s1', { running }]]);
      for (const listener of listeners) listener();
    },
  };
}

/** Find one registration by slot name. */
function registrationOf(registrations, name) {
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
  assert.equal(card.options.label(), 'cardTitle');
  assert.equal(registrations.length, 1, 'the page itself belongs to dsh-plugin-settings-plugins');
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
    header.children.map((node) => node.props?.className),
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
  assert.equal(setters[0](false), true);
  assert.equal(setters[0](true), false);

  // The body stays mounted while folded; render it directly to inspect the settings.
  const settings = body.children[0].type(body.children[0].props);
  const toggleRows = settings.children.filter((node) => typeof node.type === 'function');
  assert.equal(toggleRows.length, 5, 'one row per stored flag');
  assert.deepEqual(
    toggleRows.map((row) => row.props.label),
    ['turnEndLabel', 'approvalLabel', 'focusedLabel', 'subagentsLabel', 'soundLabel'],
  );
  assert.deepEqual(
    toggleRows.map((row) => row.type(row.props).children.find((node) => node.type === primitives.Switch).props.checked),
    [true, true, false, false, true],
    'the focused-window notification is opt-in',
  );
  for (const row of toggleRows) {
    const rendered = row.type(row.props);
    assert.equal(rendered.props.className, 'dsh-plugin-os-notify-row');
    const control = rendered.children.find((node) => node.type === primitives.Switch);
    assert.ok(control, 'each row uses the shared switch');
    assert.equal(typeof control.props.checked, 'boolean');
    assert.equal(control.props.label, row.props.label);
  }

  const actionRows = settings.children.filter((node) => node.props?.className === 'dsh-plugin-os-notify-row');
  const testRow = actionRows.find((row) => row.children.some((node) => node.type === primitives.Button));
  assert.ok(testRow, 'the test notification has its own row');
  const testText = testRow.children.find((node) => node.props?.className === 'dsh-plugin-os-notify-rowText');
  assert.ok(testText, 'the test notification row has a title and description');
  assert.deepEqual(
    testText.children.map((node) => [node.props.className, node.children]),
    [
      ['dsh-plugin-os-notify-labelText', ['testLabel']],
      ['dsh-plugin-os-notify-hint', ['testHint']],
    ],
  );
  const button = testRow.children.find((node) => node.type === primitives.Button);
  assert.deepEqual(button.children, ['test']);

  assert.equal(
    settings.children.some((node) => node.props?.className === 'dsh-plugin-os-notify-footer'),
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
  const rows = settings.children.filter((node) => node.props?.className === 'dsh-plugin-os-notify-row');
  const buttonIn = (row, label) =>
    row?.children.find((node) => node.type === primitives.Button && node.children[0] === label);
  const testRow = rows.find((row) => buttonIn(row, 'test'));
  const permissionRow = rows.find((row) => buttonIn(row, 'requestPermission'));
  assert.ok(testRow, 'the test notification row is shown');
  assert.ok(permissionRow, 'the permission row is shown while permission is undecided');

  buttonIn(testRow, 'test').props.onClick();
  assert.equal(setters.at(-1), 'permissionNeeded');

  buttonIn(permissionRow, 'requestPermission').props.onClick();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(setters.slice(-2), ['granted', ''], 'granting permission clears the stale instruction');
});

test('stays silent for a finished turn while the window is focused by default', async () => {
  const notifications = [];
  const engine = createEngineHarness();
  await start({ window: { hasFocus: true, notifications }, context: engine.context });
  engine.turn(true);
  engine.turn(false);
  assert.deepEqual(notifications, [], 'the default settings keep the focused window quiet');
});

test('notifies for a finished turn while the window is focused when the toggle is on', async () => {
  const notifications = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: true, config: { whenFocused: true }, notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);
  assert.deepEqual(notifications, [{ title: 'Ship the toggle', body: 'turnEndBody', silent: false }]);
});

test('notifies for a finished turn while the window is unfocused, even with the toggle off', async () => {
  const notifications = [];
  const engine = createEngineHarness();
  await start({ window: { hasFocus: false, notifications }, context: engine.context });
  engine.turn(true);
  engine.turn(false);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].body, 'turnEndBody');
});

test('honors a settings reply from a Host that still serves the retired switch', async () => {
  const notifications = [];
  const engine = createEngineHarness();
  await start({
    window: { hasFocus: true, config: { onlyWhenUnfocused: false }, notifications },
    context: engine.context,
  });
  engine.turn(true);
  engine.turn(false);
  assert.equal(notifications.length, 1, 'the old "off" means notify while focused');
});
