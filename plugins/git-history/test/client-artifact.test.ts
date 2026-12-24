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
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  expect(source).toMatch(/state:\s*['"]api\/dsh-plugin-git-history\/state['"]/);
  expect(source).not.toMatch(/['"]\/api\/dsh-plugin-git-history\//);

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
  expect(css).toMatch(/\.dsh-plugin-git-history-page\s*\{/);
  expect(css).toMatch(/\.dsh-plugin-git-history-card\s*\{/);
  expect(css).toMatch(/\.dsh-plugin-git-history-graph\s*\{/);
  expect(css).toMatch(/\.dsh-plugin-git-history-graph\[data-clipped[^\]]*\]\s*\{/);
  for (let colour = 0; colour < 8; colour += 1) {
    expect(css).toMatch(new RegExp(`--dsh-plugin-git-history-graph-${colour}:`));
  }
  expect(css).toMatch(/body\[data-ds-dark-theme\] \.dsh-plugin-git-history-page\s*\{/);
  expect(css).toMatch(/@container git-history/);
  expect(css).toMatch(
    /\.dsh-plugin-git-history-current-workspace-count\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/,
  );
  expect(css, 'the workspace label matches the 28px height of the switch button').toMatch(
    /\.dsh-plugin-git-history-current-workspace\s*\{[^}]*padding:\s*3px 10px;\s*font-size:\s*13px;\s*line-height:\s*20px;/,
  );
  expect(css).toMatch(/\.dsh-plugin-git-history-icon-button\s*\{[^}]*height:\s*28px;/);
  expect(css, 'the refresh button moves next to the switch').not.toMatch(/\.dsh-plugin-git-history-header-actions\b/);
  expect(css).toMatch(/\.dsh-plugin-git-history-icon-button:disabled\s*\{[^}]*opacity:\s*0\.55;/);
  expect(css, 'the manual load-more button style is gone').not.toMatch(/\.dsh-plugin-git-history-button-primary\b/);
  expect(css, 'auto loading shows a status line').toMatch(/\.dsh-plugin-git-history-more-status\s*\{/);
  expect(css, 'the loading workspace status keeps its centered area').toMatch(
    /\.dsh-plugin-git-history-home-loading\s*\{[^}]*padding:\s*28px 20px;[^}]*text-align:\s*center;/,
  );
  expect(css, 'the loading workspace status has no border').not.toMatch(
    /\.dsh-plugin-git-history-home-loading\s*\{[^}]*\bborder(?:-color|-radius|-style|-width)?\s*:/,
  );
  expect(source, 'scrolling to the end is observed').toMatch(/IntersectionObserver/);
  expect(css, 'the loading icon keeps spinning for as long as the button is busy').toMatch(
    /\.dsh-plugin-git-history-refresh\[aria-busy[^\]]*\] svg\s*\{[^}]*animation:\s*dsh-plugin-git-history-refresh-spin\s+0\.8s\s+linear\s+infinite;/,
  );
  expect(source, 'the refresh button uses the Lucide refresh icon').toMatch(/name:\s*["']refresh-cw["']/);
  expect(source, 'the loading state uses the Lucide loading icon').toMatch(/name:\s*["']loader-circle["']/);
  expect(source, 'the repository icon uses the shared DSH folder icon').toMatch(/IconFolderCloseRegular/);
  expect(source, 'the workspace hint uses the Lucide arrow icon').toMatch(/name:\s*["']arrow-right["']/);
  expect(css, 'the count keeps the label secondary text color for contrast').not.toMatch(
    /\.dsh-plugin-git-history-current-workspace-count\s*\{[^}]*--dsw-alias-label-tertiary/,
  );
  expect(css).toMatch(/\.dsh-plugin-git-history-visually-hidden\s*\{/);
  expect(css).not.toMatch(/\.dsh-plugin-git-history-(?:section-title|list-header|list-count)\b/);
  expect(css, 'commit subjects use normal weight by default').toMatch(
    /\.dsh-plugin-git-history-commit-subject\s*\{[^}]*font-weight:\s*400;/,
  );
  expect(css, 'the current commit subject is the only bold one').toMatch(
    /\.dsh-plugin-git-history-commit\[data-current[^\]]*\] \.dsh-plugin-git-history-commit-subject\s*\{[^}]*font-weight:\s*600;/,
  );
  expect(css, 'expanded rows use an active background instead of a chevron').toMatch(
    /\.dsh-plugin-git-history-commit\[data-expanded[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
  );
  expect(css).not.toMatch(/\.dsh-plugin-git-history-commit-chevron\b/);
  expect((css.match(/\{/g) ?? []).length, 'styles have balanced braces').toBe((css.match(/\}/g) ?? []).length);
  const allowedVariables = new Set([
    '--dsh-frame-top-clearance',
    '--dsh-plugin-git-history-gutter',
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
    '--dsw-alias-label-tertiary',
    '--dsw-alias-settings-card-fill',
    '--dsw-alias-settings-card-stroke',
    '--dsw-alias-state-business-primary',
    '--dsw-alias-state-error-primary',
    '--dsw-alias-state-success-primary',
    '--dsw-alias-state-warn-primary',
    '--dsw-focus-ring-color',
    '--dsw-focus-ring-width',
    '--dsw-radius-xl',
  ]);
  for (const match of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
    expectTruthy(allowedVariables.has(match[1]), `unexpected CSS variable ${match[1]}`);
  }
  for (const [, selector, body] of css.matchAll(/([^{}]+:hover[^{}]*)\{([^{}]*)\}/g)) {
    expect(body, `${selector.trim()} must use an interaction color instead of a background layer`).not.toMatch(
      /var\(--dsw-alias-bg-layer-\d+\)/,
    );
  }
  expect(css, 'the current commit ref needs a visible active fill in both themes').toMatch(
    /\.dsh-plugin-git-history-commit-ref\[data-current[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
  );
  expect(css, 'the overflow indicator is measured without occupying the summary row').toMatch(
    /\.dsh-plugin-git-history-commit-ref-overflow-measure\s*\{[^}]*position:\s*absolute;[^}]*visibility:\s*hidden;/,
  );
  expect(css, 'chips behind the overflow indicator leave the layout width intact without being visible').toMatch(
    /\.dsh-plugin-git-history-commit-ref\[data-overflow-hidden[^\]]*\]\s*\{[^}]*opacity:\s*0;/,
  );
  expect(css, 'expanded references wrap instead of clipping').toMatch(
    /\.dsh-plugin-git-history-commit-ref-list\s*\{[^}]*flex-wrap:\s*wrap;/,
  );
  expect(css).not.toMatch(/\.dsh-plugin-git-history-refs\b/);
});
