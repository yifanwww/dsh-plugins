/**
 * Artifact tests for the browser half's classic-script module contract.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, supply the page's module table, and
 * check the compiled registration plus its bundled stylesheet metadata. The
 * claim lifecycle and card outlet are covered by source-level tests in
 * `src/client/__tests__/`.
 */
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.js';

interface PluginModule {
  inject: string[];
  apply(ctx: {
    effect(callback: () => void | (() => void), label?: string): void;
    provide(name: 'pluginSettings', value: { contribute(): () => void }): void;
    locale: {
      register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
      bind(namespace: string): (key: string) => string;
    };
    slots: {
      inject(name: string, callback: () => void | (() => void)): () => void;
      register(options: unknown, component: unknown): () => void;
    };
  }): void;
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
  registration?: ModuleRegistration;
}

const testGlobals = globalThis as unknown as { window?: unknown };

const React = {};
const jsxRuntime = {
  Fragment: 'fragment',
  jsx: () => null,
  jsxs: () => null,
};
const primitives = {
  IconCordisPluginOutlineMedium: function IconCordisPluginOutlineMedium() {
    return null;
  },
};

function requireModule(name: string): unknown {
  if (name === 'react') return React;
  if (name === 'react/jsx-runtime') return jsxRuntime;
  if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
  throw new Error(`unexpected module-table request: ${name}`);
}

test('client.js registers the Settings plugins module with its bundled styles', async (t) => {
  const originalWindow = testGlobals.window;
  t.onTestFinished(() => {
    if (originalWindow === undefined) delete testGlobals.window;
    else testGlobals.window = originalWindow;
  });

  const window: ModuleLoaderWindow = {};
  testGlobals.window = window;
  window.__ModuleLoader__ = {
    load(value) {
      window.registration = value;
    },
  };
  await import(/* @vite-ignore */ '../lib/client.js');
  const registration = window.registration;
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

  const plugin = registration.factory(requireModule);
  expect(plugin.inject).toStrictEqual(['slots', 'locale']);
  expect(typeof plugin.apply, 'client.js must export apply').toBe('function');
});
