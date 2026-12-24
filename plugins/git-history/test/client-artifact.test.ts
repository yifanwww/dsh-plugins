/**
 * Artifact tests for the browser half's classic-script module contract.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, supply the page's module table, and
 * check the compiled registration plus its bundled stylesheet. Registration
 * behavior is covered by source-level tests in
 * `src/client/__tests__/`.
 */
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.js';

interface JsxElement {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

function element(type: unknown, props: Record<string, unknown> | null = null): JsxElement {
  const { children, ...rest } = props ?? {};
  return {
    type,
    props: rest,
    children: children === undefined ? [] : Array.isArray(children) ? children : [children],
  };
}

const React = {
  createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) {
    return { type, props: props ?? {}, children };
  },
  useState(initial: unknown): [unknown, () => void] {
    return [typeof initial === 'function' ? (initial as () => unknown)() : initial, () => {}];
  },
  useEffect(): void {},
  useMemo<T>(compute: () => T): T {
    return compute();
  },
  useCallback<T>(callback: T): T {
    return callback;
  },
  useId(): string {
    return 'test-id';
  },
  createContext(value: unknown) {
    return { Provider: 'Provider', Consumer: 'Consumer', value };
  },
  useContext() {
    return {};
  },
  forwardRef<T>(render: T): T {
    return render;
  },
  useRef<T>(initial: T) {
    return { current: initial };
  },
};

const jsxRuntime = {
  Fragment: 'fragment',
  jsx: element,
  jsxs: element,
};

const primitives = {
  IconChevronDownOutlineRegular: function IconChevronDownOutlineRegular() {
    return null;
  },
  IconChevronRightOutlineRegular: function IconChevronRightOutlineRegular() {
    return null;
  },
  IconFolderCloseRegular: function IconFolderCloseRegular() {
    return null;
  },
};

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
  __ModuleLoader__: {
    load(value: ModuleRegistration): void;
  };
  registration?: ModuleRegistration;
}

const testGlobals = globalThis as unknown as { window?: unknown };

function installWindow(): { window: TestWindow } {
  const window: TestWindow = {
    __ModuleLoader__: {
      load(value) {
        window.registration = value;
      },
    },
  };
  testGlobals.window = window;
  return { window };
}

test('client.js registers the Git History module with its bundled styles', async (t) => {
  const originalWindow = testGlobals.window;
  t.onTestFinished(() => {
    if (originalWindow === undefined) delete testGlobals.window;
    else testGlobals.window = originalWindow;
  });

  const { window } = installWindow();
  await import(/* @vite-ignore */ '../lib/client.js');
  const registration = window.registration;
  expectTruthy(registration, 'client.js must register a module');
  expect(registration.id).toBe('@dshai/git-history');

  const plugin = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
    throw new Error(`unexpected module request: ${name}`);
  });
  expect(plugin.inject).toStrictEqual(['slots', 'locale']);
  expect(typeof plugin.apply, 'client.js must export apply').toBe('function');

  expect(typeof registration.meta, 'client.js must register stylesheet metadata').toBe('function');
  const stylesheets = registration.meta().stylesheets;
  expect(Object.keys(stylesheets)).toStrictEqual(['client.css']);
  const css = stylesheets['client.css'].text();
  expect(css.trim(), 'the bundled stylesheet must not be empty').not.toBe('');
});
