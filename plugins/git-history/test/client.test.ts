/**
 * Unit tests for the browser half's module and slot registration.
 *
 * These load the classic script through the page's module-loader facade with a
 * minimal React stand-in, then apply the returned plugin to a Client context
 * stand-in. They pin the package id, the main panel, the sidebar entry, the
 * settings card, and the locale dictionaries; painting the panel is left to
 * a running app.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import type { ClientContext, PluginSettingsService, SlotRegistrationOptions } from '../src/types.ts';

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
  await import(/* @vite-ignore */ `../lib/client.js?case=${loads}`);
  const registration = window.registration;
  assert.ok(registration, 'client.js must register a module');
  assert.equal(registration.id, '@dshai/git-history');
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  assert.match(source, /state:\s*['"]api\/dsh-plugin-git-history\/state['"]/);
  assert.doesNotMatch(source, /['"]\/api\/dsh-plugin-git-history\//);

  const plugin = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
    throw new Error(`unexpected module request: ${name}`);
  });
  assert.deepEqual(plugin.inject, ['slots', 'locale']);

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
  assert.equal(registrations.length, 3);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  const card = registrations.find((entry) => entry.options.name === 'settings.plugins.card');
  assert.ok(main, 'one main panel registration');
  assert.equal(main.options.key, 'git-history');
  assert.equal(main.options.locale, 'dsh-plugin-git-history');
  assert.equal(typeof main.component, 'function');
  assert.ok(sidebar, 'one sidebar entry registration');
  assert.equal(sidebar.options.id, 'git-history');
  assert.equal(sidebar.options.order, 30);
  assert.equal(sidebar.options.label?.(), 'Git History');
  assert.equal(typeof sidebar.component, 'function');
  assert.ok(card, 'one settings card registration');
  assert.equal(card.options.id, 'git-history');
  assert.equal(card.options.order, 20);
  assert.equal(card.options.label?.(), 'Git History');
  assert.equal(typeof card.component, 'function');
  const settingsCard = (card.component as unknown as (props: { t: (key: string) => string }) => JsxElement)({
    t: (key) => key,
  });
  const header = settingsCard.children[0];
  assert.ok(isJsxElement(header), 'the settings card starts with its heading button');
  assert.equal(header.type, 'button');
  assert.equal(header.props['aria-expanded'], false);
  const chevron = header.children[1];
  assert.ok(isJsxElement(chevron), 'the settings card heading has its chevron slot');
  const chevronIcon = chevron.children[0];
  assert.ok(isJsxElement(chevronIcon), 'the settings card heading has its chevron icon');
  assert.equal(chevronIcon.type, primitives.IconChevronRightOutlineRegular);
  assert.match(source, /IconChevronDownOutlineRegular/, 'the expanded heading uses the shared down chevron');
  assert.deepEqual(injectNames, ['pluginSettings']);
  assert.equal(claims, 1, 'the plugin claims the Plugins settings page');
  assert.deepEqual(
    [...owners].sort(),
    ['main', 'settings.plugins.card', 'sidebar.panellist'],
    'the main slot, sidebar list, and card slot are injected',
  );

  assert.equal(dictionaries.length, 1);
  assert.equal(dictionaries[0].namespace, 'dsh-plugin-git-history');
  assert.equal(dictionaries[0].dicts.en.title, 'Git History');
  assert.equal(dictionaries[0].dicts.zh.homeTitle, '欢迎使用 Git 历史');
  assert.equal(dictionaries[0].dicts.en.initialLoadSizeLabel, 'Initial load');
  assert.equal(dictionaries[0].dicts.en.loadMoreSizeLabel, 'Load more');
  assert.equal(dictionaries[0].dicts.zh.initialLoadSizeLabel, '首次加载');
  assert.equal(dictionaries[0].dicts.zh.loadMoreSizeLabel, '加载更多');
  assert.equal('loadMore' in dictionaries[0].dicts.en, false, 'the manual load-more label is gone');
  assert.equal(dictionaries[0].dicts.en.loadMoreFailed, 'Could not load more commits.');
  assert.equal(dictionaries[0].dicts.zh.loadMoreFailed, '无法加载更多提交。');
  assert.equal(dictionaries[0].dicts.en.refresh, 'Refresh');
  assert.equal(dictionaries[0].dicts.en.references, 'References');
  assert.equal(dictionaries[0].dicts.zh.references, '引用');
  assert.match(dictionaries[0].dicts.en.refsOverflowHint, /\{count\}/);
  assert.match(dictionaries[0].dicts.zh.refsOverflowHint, /\{count\}/);
  assert.equal(dictionaries[0].dicts.en.commitProgress, 'Loaded commits: {count} of {total}');
  assert.equal(dictionaries[0].dicts.zh.commitProgress, '已加载 {count} / {total} 个提交');
  assert.deepEqual(
    Object.keys(dictionaries[0].dicts.en).sort(),
    Object.keys(dictionaries[0].dicts.zh).sort(),
    'both locale dictionaries define the same keys',
  );

  assert.equal(typeof registration.meta, 'function', 'client.js must register stylesheet metadata');
  const stylesheets = registration.meta().stylesheets;
  assert.deepEqual(Object.keys(stylesheets), ['client.css']);
  const css = stylesheets['client.css'].text();
  assert.match(css, /\.dsh-plugin-git-history-page\s*\{/);
  assert.match(css, /\.dsh-plugin-git-history-card\s*\{/);
  assert.match(css, /\.dsh-plugin-git-history-graph\s*\{/);
  assert.match(css, /\.dsh-plugin-git-history-graph\[data-clipped[^\]]*\]\s*\{/);
  for (let colour = 0; colour < 8; colour += 1) {
    assert.match(css, new RegExp(`--dsh-plugin-git-history-graph-${colour}:`));
  }
  assert.match(css, /body\[data-ds-dark-theme\] \.dsh-plugin-git-history-page\s*\{/);
  assert.match(css, /@container git-history/);
  assert.match(css, /\.dsh-plugin-git-history-current-workspace-count\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/);
  assert.match(
    css,
    /\.dsh-plugin-git-history-current-workspace\s*\{[^}]*padding:\s*3px 10px;\s*font-size:\s*13px;\s*line-height:\s*20px;/,
    'the workspace label matches the 28px height of the switch button',
  );
  assert.match(css, /\.dsh-plugin-git-history-icon-button\s*\{[^}]*height:\s*28px;/);
  assert.doesNotMatch(css, /\.dsh-plugin-git-history-header-actions\b/, 'the refresh button moves next to the switch');
  assert.match(css, /\.dsh-plugin-git-history-icon-button:disabled\s*\{[^}]*opacity:\s*0\.55;/);
  assert.doesNotMatch(css, /\.dsh-plugin-git-history-button-primary\b/, 'the manual load-more button style is gone');
  assert.match(css, /\.dsh-plugin-git-history-more-status\s*\{/, 'auto loading shows a status line');
  assert.match(
    css,
    /\.dsh-plugin-git-history-home-loading\s*\{[^}]*padding:\s*28px 20px;[^}]*text-align:\s*center;/,
    'the loading workspace status keeps its centered area',
  );
  assert.doesNotMatch(
    css,
    /\.dsh-plugin-git-history-home-loading\s*\{[^}]*\bborder(?:-color|-radius|-style|-width)?\s*:/,
    'the loading workspace status has no border',
  );
  assert.match(source, /IntersectionObserver/, 'scrolling to the end is observed');
  assert.match(
    css,
    /\.dsh-plugin-git-history-refresh\[aria-busy[^\]]*\] svg\s*\{[^}]*animation:\s*dsh-plugin-git-history-refresh-spin\s+0\.8s\s+linear\s+infinite;/,
    'the loading icon keeps spinning for as long as the button is busy',
  );
  assert.match(source, /name:\s*["']refresh-cw["']/, 'the refresh button uses the Lucide refresh icon');
  assert.match(source, /name:\s*["']loader-circle["']/, 'the loading state uses the Lucide loading icon');
  assert.match(source, /IconFolderCloseRegular/, 'the repository icon uses the shared DSH folder icon');
  assert.match(source, /name:\s*["']arrow-right["']/, 'the workspace hint uses the Lucide arrow icon');
  assert.doesNotMatch(
    css,
    /\.dsh-plugin-git-history-current-workspace-count\s*\{[^}]*--dsw-alias-label-tertiary/,
    'the count keeps the label secondary text color for contrast',
  );
  assert.match(css, /\.dsh-plugin-git-history-visually-hidden\s*\{/);
  assert.doesNotMatch(css, /\.dsh-plugin-git-history-(?:section-title|list-header|list-count)\b/);
  assert.match(
    css,
    /\.dsh-plugin-git-history-commit-subject\s*\{[^}]*font-weight:\s*400;/,
    'commit subjects use normal weight by default',
  );
  assert.match(
    css,
    /\.dsh-plugin-git-history-commit\[data-current[^\]]*\] \.dsh-plugin-git-history-commit-subject\s*\{[^}]*font-weight:\s*600;/,
    'the current commit subject is the only bold one',
  );
  assert.match(
    css,
    /\.dsh-plugin-git-history-commit\[data-expanded[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
    'expanded rows use an active background instead of a chevron',
  );
  assert.doesNotMatch(css, /\.dsh-plugin-git-history-commit-chevron\b/);
  assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length, 'styles have balanced braces');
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
    /\.dsh-plugin-git-history-commit-ref\[data-current[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
    'the current commit ref needs a visible active fill in both themes',
  );
  assert.match(
    css,
    /\.dsh-plugin-git-history-commit-ref-overflow-measure\s*\{[^}]*position:\s*absolute;[^}]*visibility:\s*hidden;/,
    'the overflow indicator is measured without occupying the summary row',
  );
  assert.match(
    css,
    /\.dsh-plugin-git-history-commit-ref\[data-overflow-hidden[^\]]*\]\s*\{[^}]*opacity:\s*0;/,
    'chips behind the overflow indicator leave the layout width intact without being visible',
  );
  assert.match(
    css,
    /\.dsh-plugin-git-history-commit-ref-list\s*\{[^}]*flex-wrap:\s*wrap;/,
    'expanded references wrap instead of clipping',
  );
  assert.doesNotMatch(css, /\.dsh-plugin-git-history-refs\b/);

  const mark = sidebar.component({ size: 16 });
  assert.equal(mark.type, 'svg');
  assert.equal(mark.props.width, 16);
  assert.equal(mark.props.height, 16);
  assert.equal(mark.props.stroke, 'currentColor');
  assert.equal(mark.children.length, 5);
  const [first] = mark.children;
  assert.ok(isJsxElement(first));
  assert.equal(first.type, 'circle');
});
