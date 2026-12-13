/**
 * Unit tests for the browser half: the claimed Settings → Plugins page and the
 * child slot other plugins contribute cards to.
 *
 * The page loads `src/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade and a minimal React stand-in, then
 * check the claim contract, the section registration and the card outlet it
 * renders. They cannot prove how the Settings panel paints the page — only a
 * running app can — but they pin the contract downstream plugins rely on.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

/** Distinguishes module instances; ESM caches a specifier after its first import. */
let loads = 0;

/** React stand-in: elements are plain trees. */
const React = {
  createElement(type, props, ...children) {
    // React drops null, undefined, and boolean children; so does this stand-in.
    const visible = children
      .flat(Infinity)
      .filter((child) => child !== null && child !== undefined && typeof child !== 'boolean');
    return { type, props: props ?? {}, children: visible };
  },
};

/** The shared UI primitives the browser half requires. */
const primitives = {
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
  const window = {
    document: {
      createElement: () => ({
        setAttribute() {},
        remove() {},
        textContent: '',
      }),
      head: { append() {} },
    },
  };
  globalThis.window = window;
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
  assert.equal(registration.id, 'dsh-plugin-settings-plugins');
  return registration.factory(requireModule);
}

/** Build a Client context stand-in and capture the slots and services it publishes. */
function makeContext() {
  const effects = [];
  const injections = [];
  const registrations = [];
  const services = {};
  const ctx = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose, label });
      return dispose;
    },
    provide(name, value) {
      services[name] = value;
    },
    locale: {
      register: () => () => {},
      bind: () => (key) => key,
    },
    slots: {
      inject(name, callback) {
        injections.push(name);
        const dispose = callback();
        let disposed = false;
        return () => {
          if (disposed) return;
          disposed = true;
          if (typeof dispose === 'function') dispose();
        };
      },
      register(options, component) {
        const entry = { options, component, active: true };
        registrations.push(entry);
        return () => {
          entry.active = false;
        };
      },
    },
  };
  return { ctx, effects, injections, registrations, services };
}

/** Apply the loaded plugin and return the captures. */
async function start() {
  const plugin = await loadPlugin();
  const context = makeContext();
  plugin.apply(context.ctx);
  return { ...context, plugin };
}

test('provides the claim service and keeps the page hidden until claimed', async () => {
  const { injections, registrations, services } = await start();
  assert.deepEqual(injections, ['settings.section.icon'], 'no claim, no section');
  assert.equal(registrations.length, 1, 'only the navigation icon is registered');
  assert.equal(typeof services.pluginSettings?.contribute, 'function');

  const withdraw = services.pluginSettings.contribute();
  assert.deepEqual(injections, ['settings.section.icon', 'settings.section']);
  const section = registrations.find((entry) => entry.options.name === 'settings.section');
  assert.ok(section, 'no settings.section registration');
  assert.equal(section.active, true);
  assert.equal(section.options.id, 'plugin-settings');
  assert.equal(section.options.order, 30);
  assert.equal(section.options.locale, 'settings-plugins');
  assert.equal(section.options.label(), 'nav');
  assert.deepEqual(section.options.children, {
    'settings.plugins.card': { kind: 'list', scope: 'root' },
  });

  withdraw();
  assert.equal(section.active, false, 'the last claim withdraws the page');

  const withdrawAgain = services.pluginSettings.contribute();
  const claimed = registrations.filter((entry) => entry.options.name === 'settings.section' && entry.active);
  assert.equal(claimed.length, 1, 'the page comes back for a new claim');
  withdrawAgain();
});

test('renders the page title and the card outlet', async () => {
  const { registrations, services } = await start();
  services.pluginSettings.contribute();
  const section = registrations.find((entry) => entry.options.name === 'settings.section' && entry.active);
  assert.ok(section, 'no claimed settings.section registration');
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
  assert.deepEqual(title.children, ['nav']);
  assert.equal(cards.props.className, 'dsh-plugin-settings-plugins-cards');
  assert.deepEqual(rendered, [{ name: 'settings.plugins.card', props: {} }]);
});
