/**
 * Artifact tests for the browser half's classic-script module contract.
 *
 * The page loads `lib/client.js` as a classic script. These tests install the
 * same `window.__ModuleLoader__` facade and check that the compiled module
 * keeps its package id and service requirements. The source-level behavior
 * tests live in `src/client/__tests__/`.
 */
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.js';

interface PluginModule {
  inject: Iterable<string>;
  apply(ctx: unknown): void;
}

interface ModuleRegistration {
  id: string;
  factory(): PluginModule;
}

interface TestWindow {
  __ModuleLoader__?: {
    load(value: ModuleRegistration): void;
  };
  registration?: ModuleRegistration;
}

const testGlobals = globalThis as unknown as { window?: unknown };

test('client.js registers the Composer focus module', async (t) => {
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
  expect(registration.id).toBe('@dshai/composer-focus');

  const plugin = registration.factory();
  expect([...plugin.inject]).toStrictEqual(['conversation', 'uiSession']);
  expect(typeof plugin.apply, 'client.js must export apply').toBe('function');
});
