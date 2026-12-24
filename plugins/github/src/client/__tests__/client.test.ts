/**
 * Unit tests for the browser half's module and slot registration.
 *
 * These load the classic script through the page's module-loader facade with a
 * minimal React stand-in, then apply the returned plugin to a Client context
 * stand-in. They pin the package id, the two slots, the sidebar entry, and the
 * locale dictionaries; painting the panel is left to a running app.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';
import type { ClientContext, SlotRegistrationOptions } from '../types.js';

let loads = 0;

interface JsxElement {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

function isJsxElement(value: unknown): value is JsxElement {
  return typeof value === 'object' && value !== null && 'props' in value && 'children' in value;
}

type TestComponent = (props: Record<string, unknown>) => JsxElement;

interface RegisteredSlot {
  options: SlotRegistrationOptions;
  component: TestComponent;
}

interface PluginModule {
  inject: string[];
  apply(ctx: ClientContext): void;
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

test('client.js registers the GitHub main panel and sidebar entry', async (t) => {
  const originalWindow = testGlobals.window;
  t.onTestFinished(() => {
    if (originalWindow === undefined) delete testGlobals.window;
    else testGlobals.window = originalWindow;
  });

  const { window } = installWindow();
  loads += 1;
  await import(/* @vite-ignore */ `../../../lib/client.js?case=${loads}`);
  const registration = window.registration;
  expectTruthy(registration, 'client.js must register a module');
  expect(registration.id).toBe('@dshai/github');
  const source = readFileSync(new URL('../../../lib/client.js', import.meta.url), 'utf8');
  expect(source).toMatch(/state:\s*['"]api\/dsh-plugin-github\/state['"]/);
  expect(source).not.toMatch(/['"]\/api\/dsh-plugin-github\//);

  const plugin = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    throw new Error(`unexpected module request: ${name}`);
  });
  expect(plugin.inject).toStrictEqual(['slots', 'locale']);

  const registrations: RegisteredSlot[] = [];
  const dictionaries: Array<{ namespace: string; dicts: Record<string, Record<string, string>> }> = [];
  let labels: ((key: string) => string) | undefined;
  const ctx: ClientContext = {
    effect(callback) {
      const dispose = callback();
      return typeof dispose === 'function' ? dispose : () => {};
    },
    locale: {
      register(namespace, dicts) {
        dictionaries.push({ namespace, dicts });
        return () => {};
      },
      bind() {
        labels = (key) => (key === 'panel' ? 'GitHub' : key);
        return labels;
      },
    },
    slots: {
      inject(_owner, callback) {
        callback();
        return () => {};
      },
      register(options, component) {
        registrations.push({ options, component: component as unknown as TestComponent });
        return () => {};
      },
    },
  };

  plugin.apply(ctx);
  expect(registrations.length).toBe(2);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  expectTruthy(main, 'one main panel registration');
  expect(main.options.key).toBe('github');
  expect(typeof main.component).toBe('function');
  expectTruthy(sidebar, 'one sidebar entry registration');
  expect(sidebar.options.id).toBe('github');
  expect(sidebar.options.order).toBe(20);
  expect(sidebar.options.label?.()).toBe('GitHub');
  expect(typeof sidebar.component).toBe('function');

  expect(dictionaries.length).toBe(1);
  expect(dictionaries[0].namespace).toBe('dsh-plugin-github');
  expectTruthy(dictionaries[0].dicts.en.title === 'GitHub');
  expectTruthy(dictionaries[0].dicts.zh.homeTitle === '欢迎使用 GitHub');
  expectTruthy(dictionaries[0].dicts.en.addRepository === 'Add repository');
  expectTruthy(dictionaries[0].dicts.en.removeRepository === 'Remove');
  expect(Object.keys(dictionaries[0].dicts.en).sort(), 'both locale dictionaries define the same keys').toStrictEqual(
    Object.keys(dictionaries[0].dicts.zh).sort(),
  );
  expect(typeof registration.meta, 'client.js must register stylesheet metadata').toBe('function');
  const stylesheets = registration.meta().stylesheets;
  expect(Object.keys(stylesheets)).toStrictEqual(['client.css']);
  const css = stylesheets['client.css'].text();
  expect(css).toMatch(/\.dsh-plugin-github-page\s*\{/);
  expect(css, 'the repository label matches the 28px height of the switch button').toMatch(
    /\.dsh-plugin-github-current-repository\s*\{[^}]*padding:\s*3px 10px;\s*font-size:\s*13px;\s*line-height:\s*20px;/,
  );
  expect(css).toMatch(/\.dsh-plugin-github-icon-button\s*\{[^}]*height:\s*28px;/);
  expect(css, 'the refresh button moves next to the switch').not.toMatch(/\.dsh-plugin-github-header-actions\b/);
  expect(css).toMatch(/\.dsh-plugin-github-icon-button:disabled\s*\{[^}]*opacity:\s*0\.55;/);
  expect(css, 'the loading icon keeps spinning for as long as the button is busy').toMatch(
    /\.dsh-plugin-github-refresh\[aria-busy[^\]]*\] svg\s*\{[^}]*animation:\s*dsh-plugin-github-refresh-spin\s+0\.8s\s+linear\s+infinite;/,
  );
  expect(source, 'the refresh button uses the Lucide refresh icon').toMatch(/name:\s*["']refresh-cw["']/);
  expect(source, 'the loading state uses the Lucide loading icon').toMatch(/name:\s*["']loader-circle["']/);
  expect(source, 'the repository icon uses the Lucide book icon').toMatch(/name:\s*["']book["']/);
  expect(source, 'the repository open hint uses the Lucide arrow icon').toMatch(/name:\s*["']arrow-right["']/);
  expect(css, 'the repository open arrow stays vertically centered').toMatch(
    /\.dsh-plugin-github-repository-open-hint\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;/,
  );
  expect((css.match(/\{/g) ?? []).length, 'styles have balanced braces').toBe((css.match(/\}/g) ?? []).length);
  const allowedVariables = new Set([
    '--dsw-alias-bg-base',
    '--dsw-alias-bg-layer-1',
    '--dsw-alias-bg-layer-2',
    '--dsw-alias-border-l1',
    '--dsw-alias-border-l2',
    '--dsw-alias-brand-primary',
    '--dsw-alias-interactive-bg-active',
    '--dsw-alias-interactive-bg-hover',
    '--dsw-alias-interactive-bg-hover-solid',
    '--dsw-alias-label-primary',
    '--dsw-alias-label-secondary',
    '--dsw-alias-state-error-primary',
    '--dsw-alias-state-idle-primary',
    '--dsw-alias-state-success-primary',
    '--dsw-alias-state-warn-primary',
    '--dsh-frame-top-clearance',
  ]);
  for (const match of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
    expectTruthy(allowedVariables.has(match[1]), `unexpected CSS variable ${match[1]}`);
  }
  for (const [, selector, body] of css.matchAll(/([^{}]+:hover[^{}]*)\{([^{}]*)\}/g)) {
    expect(body, `${selector.trim()} must use an interaction color instead of a background layer`).not.toMatch(
      /var\(--dsw-alias-bg-layer-\d+\)/,
    );
  }
  expect(css, 'the selected row needs a visible active fill in both themes').toMatch(
    /\.dsh-plugin-github-row\[aria-current[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
  );
  expect(css, 'the pressed filter needs a visible active fill in both themes').toMatch(
    /\.dsh-plugin-github-segmented button\[aria-pressed[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
  );

  const mark = sidebar.component({ size: 16 });
  expect(mark.type).toBe('svg');
  expect(mark.props.fill).toBe('currentColor');
  const [path] = mark.children;
  expectTruthy(isJsxElement(path), 'the GitHub mark contains a path element');
  expect(path.type).toBe('path');
  expect(String(path.props.d)).toMatch(/^M6\.766 11\.328/);
});
