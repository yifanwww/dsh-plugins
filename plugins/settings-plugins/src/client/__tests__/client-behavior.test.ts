/**
 * Source-level tests for the browser half's claim service and page lifecycle.
 *
 * The page and card outlet are rendered by the jsdom test in `page.test.tsx`;
 * these tests pin when the Plugins section and its card slot exist.
 */
import { expect, test } from 'vitest';
import { apply, inject } from '../index.js';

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
    register(options: SlotRegistrationOptions, component: unknown): () => void;
  };
}

interface RegisteredSlot {
  options: SlotRegistrationOptions;
  component: unknown;
  active: boolean;
}

function makeContext(): {
  ctx: ClientContext;
  effects: string[];
  injections: string[];
  registrations: RegisteredSlot[];
  services: { pluginSettings?: PluginSettingsService };
} {
  const effects: string[] = [];
  const injections: string[] = [];
  const registrations: RegisteredSlot[] = [];
  const services: { pluginSettings?: PluginSettingsService } = {};
  const ctx: ClientContext = {
    effect(callback, label) {
      callback();
      if (label !== undefined) effects.push(label);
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

test('provides the claim service and keeps the page hidden until claimed', () => {
  expect([...inject]).toStrictEqual(['slots', 'locale']);
  const { ctx, effects, injections, registrations, services } = makeContext();
  apply(ctx);

  expect(
    effects,
    'styles travel in the bundle metadata instead of an effect that injects a style element',
  ).toStrictEqual(['settings-plugins: dictionaries']);
  expect(injections, 'no claim, no section').toStrictEqual(['settings.section.icon']);
  expect(registrations.length, 'only the navigation icon is registered').toBe(1);
  const pluginSettings = services.pluginSettings;
  expect(pluginSettings, 'the plugin must provide pluginSettings').toBeDefined();
  if (pluginSettings === undefined) return;
  expect(typeof pluginSettings.contribute).toBe('function');

  const withdraw = pluginSettings.contribute();
  expect(injections).toStrictEqual(['settings.section.icon', 'settings.section']);
  const section = registrations.find((entry) => entry.options.name === 'settings.section');
  expect(section, 'no settings.section registration').toBeDefined();
  if (section === undefined) return;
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
