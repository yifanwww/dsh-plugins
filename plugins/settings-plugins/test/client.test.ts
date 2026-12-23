/**
 * Unit tests for the browser half: the claimed Settings → Plugins page and the
 * child slot other plugins contribute cards to.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, minimal React and JSX-runtime
 * stand-ins, and the shared UI primitives it requires, then check the claim
 * contract, the section registration, the bundled stylesheet metadata, and the
 * card outlet the page renders. They cannot prove how the Settings panel
 * paints the page — only a running app can — but they pin the contract
 * downstream plugins rely on.
 */
import assert from 'node:assert/strict';
import { test } from 'vitest';

interface SlotProps {
  t?: (key: string) => string;
  renderSlot(name: string, props: Record<string, unknown>): unknown;
}

interface SlotRegistrationOptions {
  name: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
  children?: Record<string, { kind: 'list'; scope: 'root' }>;
}

interface PluginSettingsService {
  contribute(): () => void;
}

interface ClientContext {
  effect(callback: () => void | (() => void), label?: string): void;
  provide(name: 'pluginSettings', value: PluginSettingsService): void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): (key: string) => string;
  };
  slots: {
    inject(name: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: SlotComponent): () => void;
  };
}

interface EffectRecord {
  dispose: () => void;
  label?: string;
}

interface JsxElement {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

type SlotComponent = (props: SlotProps) => JsxElement;

interface RegisteredSlot {
  options: SlotRegistrationOptions;
  component: SlotComponent;
  active: boolean;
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

interface ModuleLoaderWindow {
  __ModuleLoader__?: {
    load(value: ModuleRegistration): void;
  };
}

interface Services {
  pluginSettings?: PluginSettingsService;
}

const testGlobals = globalThis as unknown as { window?: unknown };

/** Distinguishes module instances; ESM caches a specifier after its first import. */
let loads = 0;

/** React stand-in: the page module table's baseline entry. */
const React = {};

/** Whether a value is an element created by the JSX runtime stand-in. */
function isJsxElement(value: unknown): value is JsxElement {
  return typeof value === 'object' && value !== null && 'props' in value && 'children' in value;
}

/** The automatic JSX runtime's element shape: React drops hidden children. */
function jsxElement(type: unknown, props: Record<string, unknown> | null = null): JsxElement {
  const { children, ...rest } = props ?? {};
  const values: unknown[] = children === undefined ? [] : Array.isArray(children) ? children : [children];
  const visible = values
    .flat(Infinity)
    .filter((child: unknown) => child !== null && child !== undefined && typeof child !== 'boolean');
  return { type, props: rest, children: visible };
}

/** The automatic JSX runtime the compiled browser bundle requires. */
const jsxRuntime = {
  Fragment: 'fragment',
  jsx: jsxElement,
  jsxs: jsxElement,
};

/** The shared UI primitives the browser half requires. */
const primitives = {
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

/** Install the page globals the browser half reads. */
function installWindow(): ModuleLoaderWindow {
  const window: ModuleLoaderWindow = {};
  testGlobals.window = window;
  return window;
}

/** Load the browser bundle and return the plugin object its factory builds. */
async function loadPlugin(): Promise<PluginModule> {
  const window = installWindow();
  let registration: ModuleRegistration | undefined;
  window.__ModuleLoader__ = {
    load(value) {
      registration = value;
    },
  };
  loads += 1;
  await import(/* @vite-ignore */ `../lib/client.js?case=${loads}`);
  assert.ok(registration, 'client.js must register a module');
  assert.equal(registration.id, '@dshai/settings-plugins');
  assert.equal(typeof registration.meta, 'function', 'client.js must register stylesheet metadata');
  const stylesheets = registration.meta().stylesheets;
  assert.deepEqual(Object.keys(stylesheets), ['client.css']);
  const css = stylesheets['client.css'].text();
  assert.match(css, /\.dsh-plugin-settings-plugins-section\s*\{/);
  assert.match(css, /\.dsh-plugin-settings-plugins-pageTitle\s*\{/);
  assert.match(css, /\.dsh-plugin-settings-plugins-cards\s*\{/);
  assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length, 'styles have balanced braces');
  return registration.factory(requireModule);
}

/** Build a Client context stand-in and capture the slots and services it publishes. */
function makeContext(): {
  ctx: ClientContext;
  effects: EffectRecord[];
  injections: string[];
  registrations: RegisteredSlot[];
  services: Services;
} {
  const effects: EffectRecord[] = [];
  const injections: string[] = [];
  const registrations: RegisteredSlot[] = [];
  const services: Services = {};
  const ctx: ClientContext = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose: typeof dispose === 'function' ? dispose : () => {}, label });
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
        const entry: RegisteredSlot = { options, component, active: true };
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
  const { effects, injections, registrations, services } = await start();
  assert.deepEqual(
    effects.map((effect) => effect.label),
    ['settings-plugins: dictionaries'],
    'styles travel in the bundle metadata instead of an effect that injects a style element',
  );
  assert.deepEqual(injections, ['settings.section.icon'], 'no claim, no section');
  assert.equal(registrations.length, 1, 'only the navigation icon is registered');
  const pluginSettings = services.pluginSettings;
  assert.ok(pluginSettings);
  assert.equal(typeof pluginSettings.contribute, 'function');

  const withdraw = pluginSettings.contribute();
  assert.deepEqual(injections, ['settings.section.icon', 'settings.section']);
  const section = registrations.find((entry) => entry.options.name === 'settings.section');
  assert.ok(section, 'no settings.section registration');
  assert.equal(section.active, true);
  assert.equal(section.options.id, 'plugin-settings');
  assert.equal(section.options.order, 30);
  assert.equal(section.options.locale, 'settings-plugins');
  assert.equal(section.options.label?.(), 'nav');
  assert.deepEqual(section.options.children, {
    'settings.plugins.card': { kind: 'list', scope: 'root' },
  });

  withdraw();
  assert.equal(section.active, false, 'the last claim withdraws the page');

  const withdrawAgain = pluginSettings.contribute();
  const claimed = registrations.filter((entry) => entry.options.name === 'settings.section' && entry.active);
  assert.equal(claimed.length, 1, 'the page comes back for a new claim');
  withdrawAgain();
});

test('renders the page title and the card outlet', async () => {
  const { registrations, services } = await start();
  const pluginSettings = services.pluginSettings;
  assert.ok(pluginSettings);
  pluginSettings.contribute();
  const section = registrations.find((entry) => entry.options.name === 'settings.section' && entry.active);
  assert.ok(section, 'no claimed settings.section registration');
  const rendered: Array<{ name: string; props: Record<string, unknown> }> = [];
  const page = section.component({
    t: (key) => key,
    renderSlot(name, props) {
      rendered.push({ name, props });
      return null;
    },
  });
  const [title, cards] = page.children;
  assert.ok(isJsxElement(title));
  assert.ok(isJsxElement(cards));
  assert.equal(title.type, 'h2');
  assert.deepEqual(title.children, ['nav']);
  assert.equal(cards.props.className, 'dsh-plugin-settings-plugins-cards');
  assert.deepEqual(rendered, [{ name: 'settings.plugins.card', props: {} }]);
});
