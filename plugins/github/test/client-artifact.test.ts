/**
 * Artifact tests for the browser half's classic-script module contract.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, supply the page's module table, and
 * check the compiled registration plus its bundled stylesheet and source
 * invariants. Registration behavior is covered by source-level tests in
 * `src/client/__tests__/`.
 */
import { readFileSync } from 'node:fs';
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

test('client.js registers the GitHub module with its bundled styles', async (t) => {
  const originalWindow = testGlobals.window;
  t.onTestFinished(() => {
    if (originalWindow === undefined) delete testGlobals.window;
    else testGlobals.window = originalWindow;
  });

  const { window } = installWindow();
  await import(/* @vite-ignore */ '../lib/client.js');
  const registration = window.registration;
  expectTruthy(registration, 'client.js must register a module');
  expect(registration.id).toBe('@dshai/github');
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  expect(source).toMatch(/state:\s*['"]api\/dsh-plugin-github\/state['"]/);
  expect(source).not.toMatch(/['"]\/api\/dsh-plugin-github\//);

  const plugin = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    throw new Error(`unexpected module request: ${name}`);
  });
  expect(plugin.inject).toStrictEqual(['slots', 'locale']);
  expect(typeof plugin.apply, 'client.js must export apply').toBe('function');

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
});
