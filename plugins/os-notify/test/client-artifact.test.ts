/**
 * Artifact tests for the browser half's classic-script module contract.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, supply the page's module table, and
 * check the compiled registration plus its bundled stylesheet metadata. The
 * settings contribution and notification engine are covered by source-level
 * tests in `src/client/__tests__/`.
 */
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.js';

const React = {
  useSyncExternalStore<T>(_subscribe: unknown, getSnapshot: () => T): T {
    return getSnapshot();
  },
  useState<T>(initial: T | (() => T)) {
    return [typeof initial === 'function' ? (initial as () => T)() : initial, () => {}];
  },
  useId(): string {
    return 'os-notify-body';
  },
};

const jsxRuntime = {
  Fragment: 'fragment',
  jsx: () => null,
  jsxs: () => null,
};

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

function requireModule(name: string): unknown {
  if (name === 'react') return React;
  if (name === 'react/jsx-runtime') return jsxRuntime;
  if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
  throw new Error(`unexpected module-table request: ${name}`);
}

interface PluginModule {
  inject: string[];
  apply(ctx: unknown): void;
}

interface ModuleRegistration {
  id: string;
  meta(): {
    stylesheets: Record<string, { text(): string }>;
  };
  factory(requireModule: (name: string) => unknown): PluginModule;
}

interface TestWindow {
  __ModuleLoader__?: {
    load(value: ModuleRegistration): void;
  };
  registration?: ModuleRegistration;
}

const testGlobals = globalThis as unknown as { window?: unknown };

test('client.js registers the OS Notifications module with its bundled styles', async (t) => {
  const originalWindow = testGlobals.window;
  t.onTestFinished(() => {
    if (originalWindow === undefined) delete testGlobals.window;
    else testGlobals.window = originalWindow;
  });

  const window: TestWindow = {};
  testGlobals.window = window;
  window.__ModuleLoader__ = {
    load(value) {
      window.registration = value;
    },
  };
  await import(/* @vite-ignore */ '../lib/client.js');
  const registration = window.registration;
  expectTruthy(registration, 'client.js must register a module');
  expect(registration.id).toBe('@dshai/os-notify');
  expect(typeof registration.meta, 'client.js must register stylesheet metadata').toBe('function');
  const stylesheets = registration.meta().stylesheets;
  expect(Object.keys(stylesheets)).toStrictEqual(['client.css']);
  const css = stylesheets['client.css'].text();
  expect(css).toMatch(/\.dsh-plugin-os-notify-card\s*\{/);
  expect((css.match(/\{/g) ?? []).length, 'styles have balanced braces').toBe((css.match(/\}/g) ?? []).length);
  for (const [, selector, body] of css.matchAll(/([^{}]+:hover[^{}]*)\{([^{}]*)\}/g)) {
    expect(body, `${selector.trim()} must use an interaction color instead of a background layer`).not.toMatch(
      /var\(--dsw-alias-bg-layer-\d+\)/,
    );
  }

  const plugin = registration.factory(requireModule);
  expect(plugin.inject).toStrictEqual([
    'slots',
    'locale',
    'uiSession',
    'uiSession.sessionStatus',
    'sessions',
    'uiWorkspace',
  ]);
  expect(typeof plugin.apply, 'client.js must export apply').toBe('function');
});
