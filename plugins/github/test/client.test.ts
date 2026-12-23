/**
 * Unit tests for the browser half's module and slot registration.
 *
 * These load the classic script through the page's module-loader facade with a
 * minimal React stand-in, then apply the returned plugin to a Client context
 * stand-in. They pin the package id, the two slots, the sidebar entry, and the
 * locale dictionaries; painting the panel is left to a running app.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import type { ClientContext, SlotRegistrationOptions } from '../src/types.ts';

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
  await import(/* @vite-ignore */ `../lib/client.js?case=${loads}`);
  const registration = window.registration;
  assert.ok(registration, 'client.js must register a module');
  assert.equal(registration.id, '@dshai/github');
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  assert.match(source, /state:\s*['"]api\/dsh-plugin-github\/state['"]/);
  assert.doesNotMatch(source, /['"]\/api\/dsh-plugin-github\//);

  const plugin = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    throw new Error(`unexpected module request: ${name}`);
  });
  assert.deepEqual(plugin.inject, ['slots', 'locale']);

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
  assert.equal(registrations.length, 2);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  assert.ok(main, 'one main panel registration');
  assert.equal(main.options.key, 'github');
  assert.equal(typeof main.component, 'function');
  assert.ok(sidebar, 'one sidebar entry registration');
  assert.equal(sidebar.options.id, 'github');
  assert.equal(sidebar.options.order, 20);
  assert.equal(sidebar.options.label?.(), 'GitHub');
  assert.equal(typeof sidebar.component, 'function');

  assert.equal(dictionaries.length, 1);
  assert.equal(dictionaries[0].namespace, 'dsh-plugin-github');
  assert.ok(dictionaries[0].dicts.en.title === 'GitHub');
  assert.ok(dictionaries[0].dicts.zh.homeTitle === '欢迎使用 GitHub');
  assert.ok(dictionaries[0].dicts.en.addRepository === 'Add repository');
  assert.ok(dictionaries[0].dicts.en.removeRepository === 'Remove');
  assert.deepEqual(
    Object.keys(dictionaries[0].dicts.en).sort(),
    Object.keys(dictionaries[0].dicts.zh).sort(),
    'both locale dictionaries define the same keys',
  );
  assert.equal(typeof registration.meta, 'function', 'client.js must register stylesheet metadata');
  const stylesheets = registration.meta().stylesheets;
  assert.deepEqual(Object.keys(stylesheets), ['client.css']);
  const css = stylesheets['client.css'].text();
  assert.match(css, /\.dsh-plugin-github-page\s*\{/);
  assert.match(
    css,
    /\.dsh-plugin-github-current-repository\s*\{[^}]*padding:\s*3px 10px;\s*font-size:\s*13px;\s*line-height:\s*20px;/,
    'the repository label matches the 28px height of the switch button',
  );
  assert.match(css, /\.dsh-plugin-github-icon-button\s*\{[^}]*height:\s*28px;/);
  assert.doesNotMatch(css, /\.dsh-plugin-github-header-actions\b/, 'the refresh button moves next to the switch');
  assert.match(css, /\.dsh-plugin-github-icon-button:disabled\s*\{[^}]*opacity:\s*0\.55;/);
  assert.match(
    css,
    /\.dsh-plugin-github-refresh\[aria-busy[^\]]*\] svg\s*\{[^}]*animation:\s*dsh-plugin-github-refresh-spin\s+0\.8s\s+linear\s+infinite;/,
    'the loading icon keeps spinning for as long as the button is busy',
  );
  assert.match(source, /name:\s*["']refresh-cw["']/, 'the refresh button uses the Lucide refresh icon');
  assert.match(source, /name:\s*["']loader-circle["']/, 'the loading state uses the Lucide loading icon');
  assert.match(source, /name:\s*["']book["']/, 'the repository icon uses the Lucide book icon');
  assert.match(source, /name:\s*["']arrow-right["']/, 'the repository open hint uses the Lucide arrow icon');
  assert.match(
    css,
    /\.dsh-plugin-github-repository-open-hint\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;/,
    'the repository open arrow stays vertically centered',
  );
  assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length, 'styles have balanced braces');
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
    assert.ok(allowedVariables.has(match[1]), `unexpected CSS variable ${match[1]}`);
  }
  for (const [, selector, body] of css.matchAll(/([^{}]+:hover[^{}]*)\{([^{}]*)\}/g)) {
    assert.doesNotMatch(
      body,
      /var\(--dsw-alias-bg-layer-\d+\)/,
      `${selector.trim()} must use an interaction color instead of a background layer`,
    );
  }
  assert.match(
    css,
    /\.dsh-plugin-github-row\[aria-current[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
    'the selected row needs a visible active fill in both themes',
  );
  assert.match(
    css,
    /\.dsh-plugin-github-segmented button\[aria-pressed[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
    'the pressed filter needs a visible active fill in both themes',
  );

  const mark = sidebar.component({ size: 16 });
  assert.equal(mark.type, 'svg');
  assert.equal(mark.props.fill, 'currentColor');
  const [path] = mark.children;
  assert.ok(isJsxElement(path), 'the GitHub mark contains a path element');
  assert.equal(path.type, 'path');
  assert.match(String(path.props.d), /^M6\.766 11\.328/);
});
