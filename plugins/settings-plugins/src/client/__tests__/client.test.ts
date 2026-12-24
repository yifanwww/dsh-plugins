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
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';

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
  await import(/* @vite-ignore */ `../../../lib/client.js?case=${loads}`);
  expectTruthy(registration, 'client.js must register a module');
  expect(registration.id).toBe('@dshai/settings-plugins');
  expect(typeof registration.meta, 'client.js must register stylesheet metadata').toBe('function');
  const stylesheets = registration.meta().stylesheets;
  expect(Object.keys(stylesheets)).toStrictEqual(['client.css']);
  const css = stylesheets['client.css'].text();
  expect(css).toMatch(/\.dsh-plugin-settings-plugins-section\s*\{/);
  expect(css).toMatch(/\.dsh-plugin-settings-plugins-pageTitle\s*\{/);
  expect(css).toMatch(/\.dsh-plugin-settings-plugins-cards\s*\{/);
  expect((css.match(/\{/g) ?? []).length, 'styles have balanced braces').toBe((css.match(/\}/g) ?? []).length);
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
  expect(
    effects.map((effect) => effect.label),
    'styles travel in the bundle metadata instead of an effect that injects a style element',
  ).toStrictEqual(['settings-plugins: dictionaries']);
  expect(injections, 'no claim, no section').toStrictEqual(['settings.section.icon']);
  expect(registrations.length, 'only the navigation icon is registered').toBe(1);
  const pluginSettings = services.pluginSettings;
  expectTruthy(pluginSettings);
  expect(typeof pluginSettings.contribute).toBe('function');

  const withdraw = pluginSettings.contribute();
  expect(injections).toStrictEqual(['settings.section.icon', 'settings.section']);
  const section = registrations.find((entry) => entry.options.name === 'settings.section');
  expectTruthy(section, 'no settings.section registration');
  expect(section.active).toBe(true);
  expect(section.options.id).toBe('plugin-settings');
  expect(section.options.order).toBe(30);
  expect(section.options.locale).toBe('settings-plugins');
  expect(section.options.label?.()).toBe('nav');
  expect(section.options.children).toStrictEqual({
    'settings.plugins.card': { kind: 'list', scope: 'root' },
  });

  withdraw();
  expect(section.active, 'the last claim withdraws the page').toBe(false);

  const withdrawAgain = pluginSettings.contribute();
  const claimed = registrations.filter((entry) => entry.options.name === 'settings.section' && entry.active);
  expect(claimed.length, 'the page comes back for a new claim').toBe(1);
  withdrawAgain();
});

test('renders the page title and the card outlet', async () => {
  const { registrations, services } = await start();
  const pluginSettings = services.pluginSettings;
  expectTruthy(pluginSettings);
  pluginSettings.contribute();
  const section = registrations.find((entry) => entry.options.name === 'settings.section' && entry.active);
  expectTruthy(section, 'no claimed settings.section registration');
  const rendered: Array<{ name: string; props: Record<string, unknown> }> = [];
  const page = section.component({
    t: (key) => key,
    renderSlot(name, props) {
      rendered.push({ name, props });
      return null;
    },
  });
  const [title, cards] = page.children;
  expectTruthy(isJsxElement(title));
  expectTruthy(isJsxElement(cards));
  expect(title.type).toBe('h2');
  expect(title.children).toStrictEqual(['nav']);
  expect(cards.props.className).toBe('dsh-plugin-settings-plugins-cards');
  expect(rendered).toStrictEqual([{ name: 'settings.plugins.card', props: {} }]);
});
