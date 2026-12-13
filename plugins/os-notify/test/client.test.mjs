/**
 * Unit tests for the browser half's Settings → Plugins page and its card.
 *
 * The page loads `src/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, a minimal React stand-in, and the
 * shared UI primitives it requires, then check that the module contributes the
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

/** React stand-in: elements are plain trees, and hooks resolve synchronously. */
const React = {
  createElement(type, props, ...children) {
    // React drops null, undefined, and boolean children; so does this stand-in.
    const visible = children
      .flat(Infinity)
      .filter((child) => child !== null && child !== undefined && typeof child !== 'boolean');
    return { type, props: props ?? {}, children: visible };
  },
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
  if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
  throw new Error(`unexpected module-table request: ${name}`);
}

/** Install the page globals the browser half reads. */
function installWindow() {
  const listeners = new Map();
  const window = {
    document: {
      visibilityState: 'visible',
      hasFocus: () => true,
      createElement: () => ({
        setAttribute() {},
        remove() {},
        textContent: '',
      }),
      head: { append() {} },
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
  globalThis.Notification = { permission: 'granted', requestPermission: async () => 'granted' };
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ ok: true, config: {}, file: SETTINGS_FILE }),
  });
  return window;
}

/** Load the browser bundle and return the plugin object its factory builds. */
async function loadPlugin() {
  const window = installWindow();
  let registration;
  window.__ModuleLoader__ = {
    load(value) {
      registration = value;
    },
  };
  loads += 1;
  await import(`../src/client.js?case=${loads}`);
  assert.ok(registration, 'client.js must register a module');
  assert.equal(registration.id, 'dsh-plugin-os-notify');
  return registration.factory(requireModule);
}

/** Build a Client context stand-in and capture the slots the module registers into. */
function makeContext() {
  const effects = [];
  const injections = [];
  const registrations = [];
  const ctx = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose, label });
      return dispose;
    },
    locale: {
      register: () => () => {},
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
  return { ctx, effects, injections, registrations };
}

/** Apply the loaded plugin, let the settings read settle, and return the captures. */
async function start() {
  setters = [];
  const plugin = await loadPlugin();
  const context = makeContext();
  plugin.apply(context.ctx);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { ...context, plugin };
}

/** Find one registration by slot name. */
function registrationOf(registrations, name) {
  const registration = registrations.find((entry) => entry.options.name === name);
  assert.ok(registration, `no ${name} registration`);
  return registration;
}

test('contributes the Plugins settings section with one OS Notifications card', async () => {
  const { injections, registrations } = await start();
  assert.deepEqual(injections, ['settings.section', 'settings.plugins.card', 'settings.section.icon']);

  const section = registrationOf(registrations, 'settings.section');
  assert.equal(section.options.id, 'plugin-settings');
  assert.equal(section.options.order, 30);
  assert.equal(section.options.locale, 'os-notify');
  assert.equal(section.options.label(), 'pluginsNav');
  assert.deepEqual(section.options.children, {
    'settings.plugins.card': { kind: 'list', scope: 'root' },
  });

  const card = registrationOf(registrations, 'settings.plugins.card');
  assert.equal(card.options.id, 'os-notify');
  assert.equal(card.options.locale, 'os-notify');
  assert.equal(card.options.label(), 'cardTitle');

  const icon = registrationOf(registrations, 'settings.section.icon');
  assert.equal(icon.options.id, 'plugin-settings');
});

test('renders the Plugins page title and the card outlet', async () => {
  const { registrations } = await start();
  const section = registrationOf(registrations, 'settings.section');
  const rendered = [];
  const page = section.component({
    t: (key) => key,
    renderSlot(name, props) {
      rendered.push({ name, props });
      return null;
    },
  });
  const [title, cards] = page.children;
  assert.equal(title.type, 'h2');
  assert.deepEqual(title.children, ['pluginsNav']);
  assert.equal(cards.props.className, 'dsh-plugin-os-notify-cards');
  assert.deepEqual(rendered, [{ name: 'settings.plugins.card', props: {} }]);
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
  const button = testRow.children.find((node) => node.type === primitives.Button);
  assert.deepEqual(button.children, ['test']);

  const footer = settings.children.find((node) => node.props?.className === 'dsh-plugin-os-notify-footer');
  assert.deepEqual(footer.children[1].children, [SETTINGS_FILE]);
});
