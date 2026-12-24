/**
 * Source-level tests for the browser half's module and slot registration.
 *
 * They apply the source module to a Client context stand-in and pin the
 * package's service requirements, the main panel, the sidebar entry, the
 * settings card, and the locale dictionaries. Rendering is covered by the
 * jsdom tests and a running app.
 */
import type { ComponentType } from 'react';
import { expect, test } from 'vitest';
import { ROUTES } from '../constants.js';
import { apply, inject } from '../index.js';
import type { ClientContext, PluginSettingsService, SlotRegistrationOptions } from '../types.js';

interface RegisteredSlot {
  options: SlotRegistrationOptions;
  component: ComponentType<any>;
}

function makeContext(): {
  ctx: ClientContext;
  registrations: RegisteredSlot[];
  dictionaries: Array<{ namespace: string; dicts: Record<string, Record<string, string>> }>;
  owners: string[];
  injectNames: string[] | undefined;
  claims: number;
} {
  const registrations: RegisteredSlot[] = [];
  const dictionaries: Array<{ namespace: string; dicts: Record<string, Record<string, string>> }> = [];
  const owners: string[] = [];
  let injectNames: string[] | undefined;
  let claims = 0;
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
        return (key) => dictionaries[0]?.dicts.en[key] ?? key;
      },
    },
    slots: {
      inject(owner, callback) {
        owners.push(owner);
        callback();
        return () => {};
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
  };
  return {
    ctx,
    registrations,
    dictionaries,
    owners,
    get injectNames() {
      return injectNames;
    },
    get claims() {
      return claims;
    },
  };
}

test('registers the Git History main panel, sidebar entry, and settings card', () => {
  expect([...inject]).toStrictEqual(['slots', 'locale']);
  const context = makeContext();
  const { ctx, registrations, owners } = context;
  apply(ctx);

  expect(registrations.length).toBe(3);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  const card = registrations.find((entry) => entry.options.name === 'settings.plugins.card');
  expect(main, 'one main panel registration').toBeDefined();
  expect(main?.options.key).toBe('git-history');
  expect(main?.options.locale).toBe('dsh-plugin-git-history');
  expect(typeof main?.component).toBe('function');
  expect(sidebar, 'one sidebar entry registration').toBeDefined();
  expect(sidebar?.options.id).toBe('git-history');
  expect(sidebar?.options.order).toBe(30);
  expect(sidebar?.options.label?.()).toBe('Git History');
  expect(typeof sidebar?.component).toBe('function');
  expect(card, 'one settings card registration').toBeDefined();
  expect(card?.options.id).toBe('git-history');
  expect(card?.options.order).toBe(20);
  expect(card?.options.label?.()).toBe('Git History');
  expect(typeof card?.component).toBe('function');
  expect(context.injectNames).toStrictEqual(['pluginSettings']);
  expect(context.claims, 'the plugin claims the Plugins settings page').toBe(1);
  expect([...owners].sort(), 'the main slot, sidebar list, and card slot are injected').toStrictEqual([
    'main',
    'settings.plugins.card',
    'sidebar.panellist',
  ]);

  const renderIcon = sidebar?.component as unknown as (props: { size: number }) => {
    type: unknown;
    props: { width: unknown; height: unknown; stroke: unknown; children: Array<{ type: unknown }> };
  };
  const mark = renderIcon({ size: 16 });
  expect(mark.type).toBe('svg');
  expect(mark.props.width).toBe(16);
  expect(mark.props.height).toBe(16);
  expect(mark.props.stroke).toBe('currentColor');
  expect(mark.props.children.length).toBe(5);
  expect(mark.props.children[0]?.type).toBe('circle');
});

test('registers matching English and Chinese dictionaries', () => {
  const { ctx, dictionaries } = makeContext();
  apply(ctx);

  expect(dictionaries.length).toBe(1);
  expect(dictionaries[0].namespace).toBe('dsh-plugin-git-history');
  const { en, zh } = dictionaries[0].dicts;
  expect(en.title).toBe('Git History');
  expect(zh.homeTitle).toBe('欢迎使用 Git 历史');
  expect(en.initialLoadSizeLabel).toBe('Initial load');
  expect(en.loadMoreSizeLabel).toBe('Load more');
  expect(zh.initialLoadSizeLabel).toBe('首次加载');
  expect(zh.loadMoreSizeLabel).toBe('加载更多');
  expect('loadMore' in en, 'the manual load-more label is gone').toBe(false);
  expect(en.loadMoreFailed).toBe('Could not load more commits.');
  expect(zh.loadMoreFailed).toBe('无法加载更多提交。');
  expect(en.refresh).toBe('Refresh');
  expect(en.references).toBe('References');
  expect(zh.references).toBe('引用');
  expect(en.refsOverflowHint).toMatch(/\{count\}/);
  expect(zh.refsOverflowHint).toMatch(/\{count\}/);
  expect(en.commitProgress).toBe('Loaded commits: {count} of {total}');
  expect(zh.commitProgress).toBe('已加载 {count} / {total} 个提交');
  expect(Object.keys(en).sort(), 'both locale dictionaries define the same keys').toStrictEqual(Object.keys(zh).sort());
});

test('browser requests stay relative to the page', () => {
  for (const [name, route] of Object.entries(ROUTES)) {
    expect(route.startsWith('/'), `${name} must not be root-relative`).toBe(false);
    expect(route, `${name} must address this plugin`).toMatch(/^api\/dsh-plugin-git-history\//);
  }
});
