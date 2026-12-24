/**
 * Unit tests for the browser half's module and slot registration.
 *
 * These load the classic script through the page's module-loader facade with a
 * minimal React stand-in, then apply the returned plugin to a Client context
 * stand-in. They pin the package id, the main panel, the sidebar entry, the
 * settings card, and the locale dictionaries; painting the panel is left to
 * a running app.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';
import type { ClientContext, PluginSettingsService, SlotRegistrationOptions } from '../types.js';

let loads = 0;

interface JsxElement {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

function isJsxElement(value: unknown): value is JsxElement {
  return typeof value === 'object' && value !== null && 'props' in value && 'children' in value;
}

type TestComponent = (props: { size?: number }) => JsxElement;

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

test('client.js registers the Git History main panel, sidebar entry, and settings card', async (t) => {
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
  expect(registration.id).toBe('@dshai/git-history');
  const source = readFileSync(new URL('../../../lib/client.js', import.meta.url), 'utf8');
  expect(source).toMatch(/state:\s*['"]api\/dsh-plugin-git-history\/state['"]/);
  expect(source).not.toMatch(/['"]\/api\/dsh-plugin-git-history\//);

  const plugin = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
    throw new Error(`unexpected module request: ${name}`);
  });
  expect(plugin.inject).toStrictEqual(['slots', 'locale']);

  const registrations: RegisteredSlot[] = [];
  const dictionaries: Array<{ namespace: string; dicts: Record<string, Record<string, string>> }> = [];
  const owners: string[] = [];
  let injectNames: string[] | undefined;
  let claims = 0;
  let labels: ((key: string) => string) | undefined;
  const ctx: ClientContext = {
    effect(callback) {
      const dispose = callback();
      return typeof dispose === 'function' ? dispose : () => {};
    },
    inject(names, callback) {
      injectNames = [...names];
      callback({
        ...ctx,
        pluginSettings: {
          contribute() {
            claims += 1;
            return () => {
              claims -= 1;
            };
          },
        } satisfies PluginSettingsService,
      });
      return () => {};
    },
    locale: {
      register(namespace, dicts) {
        dictionaries.push({ namespace, dicts });
        return () => {};
      },
      bind() {
        labels = (key) => dictionaries[0].dicts.en[key] ?? key;
        return labels;
      },
    },
    slots: {
      inject(owner, callback) {
        owners.push(owner);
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
  expect(registrations.length).toBe(3);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  const card = registrations.find((entry) => entry.options.name === 'settings.plugins.card');
  expectTruthy(main, 'one main panel registration');
  expect(main.options.key).toBe('git-history');
  expect(main.options.locale).toBe('dsh-plugin-git-history');
  expect(typeof main.component).toBe('function');
  expectTruthy(sidebar, 'one sidebar entry registration');
  expect(sidebar.options.id).toBe('git-history');
  expect(sidebar.options.order).toBe(30);
  expect(sidebar.options.label?.()).toBe('Git History');
  expect(typeof sidebar.component).toBe('function');
  expectTruthy(card, 'one settings card registration');
  expect(card.options.id).toBe('git-history');
  expect(card.options.order).toBe(20);
  expect(card.options.label?.()).toBe('Git History');
  expect(typeof card.component).toBe('function');
  const settingsCard = (card.component as unknown as (props: { t: (key: string) => string }) => JsxElement)({
    t: (key) => key,
  });
  const header = settingsCard.children[0];
  expectTruthy(isJsxElement(header), 'the settings card starts with its heading button');
  expect(header.type).toBe('button');
  expect(header.props['aria-expanded']).toBe(false);
  const chevron = header.children[1];
  expectTruthy(isJsxElement(chevron), 'the settings card heading has its chevron slot');
  const chevronIcon = chevron.children[0];
  expectTruthy(isJsxElement(chevronIcon), 'the settings card heading has its chevron icon');
  expect(chevronIcon.type).toBe(primitives.IconChevronRightOutlineRegular);
  expect(source, 'the expanded heading uses the shared down chevron').toMatch(/IconChevronDownOutlineRegular/);
  expect(injectNames).toStrictEqual(['pluginSettings']);
  expect(claims, 'the plugin claims the Plugins settings page').toBe(1);
  expect([...owners].sort(), 'the main slot, sidebar list, and card slot are injected').toStrictEqual([
    'main',
    'settings.plugins.card',
    'sidebar.panellist',
  ]);

  expect(dictionaries.length).toBe(1);
  expect(dictionaries[0].namespace).toBe('dsh-plugin-git-history');
  expect(dictionaries[0].dicts.en.title).toBe('Git History');
  expect(dictionaries[0].dicts.zh.homeTitle).toBe('欢迎使用 Git 历史');
  expect(dictionaries[0].dicts.en.initialLoadSizeLabel).toBe('Initial load');
  expect(dictionaries[0].dicts.en.loadMoreSizeLabel).toBe('Load more');
  expect(dictionaries[0].dicts.zh.initialLoadSizeLabel).toBe('首次加载');
  expect(dictionaries[0].dicts.zh.loadMoreSizeLabel).toBe('加载更多');
  expect('loadMore' in dictionaries[0].dicts.en, 'the manual load-more label is gone').toBe(false);
  expect(dictionaries[0].dicts.en.loadMoreFailed).toBe('Could not load more commits.');
  expect(dictionaries[0].dicts.zh.loadMoreFailed).toBe('无法加载更多提交。');
  expect(dictionaries[0].dicts.en.refresh).toBe('Refresh');
  expect(dictionaries[0].dicts.en.references).toBe('References');
  expect(dictionaries[0].dicts.zh.references).toBe('引用');
  expect(dictionaries[0].dicts.en.refsOverflowHint).toMatch(/\{count\}/);
  expect(dictionaries[0].dicts.zh.refsOverflowHint).toMatch(/\{count\}/);
  expect(dictionaries[0].dicts.en.commitProgress).toBe('Loaded commits: {count} of {total}');
  expect(dictionaries[0].dicts.zh.commitProgress).toBe('已加载 {count} / {total} 个提交');
  expect(Object.keys(dictionaries[0].dicts.en).sort(), 'both locale dictionaries define the same keys').toStrictEqual(
    Object.keys(dictionaries[0].dicts.zh).sort(),
  );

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

  const mark = sidebar.component({ size: 16 });
  expect(mark.type).toBe('svg');
  expect(mark.props.width).toBe(16);
  expect(mark.props.height).toBe(16);
  expect(mark.props.stroke).toBe('currentColor');
  expect(mark.children.length).toBe(5);
  const [first] = mark.children;
  expectTruthy(isJsxElement(first));
  expect(first.type).toBe('circle');
});
