/**
 * Source-level tests for the browser half's module and slot registration.
 *
 * They apply the source module to a Client context stand-in and pin the
 * package's service requirements, the two slots, the sidebar entry, and the
 * locale dictionaries. Painting the panel is left to the jsdom tests and a
 * running app.
 */
import type { ComponentType } from 'react';
import { expect, test } from 'vitest';
import { ROUTES } from '../constants.js';
import { apply, inject } from '../index.js';
import type { ClientContext, SlotRegistrationOptions } from '../types.js';

interface RegisteredSlot {
  options: SlotRegistrationOptions;
  component: ComponentType<any>;
}

function makeContext(): {
  ctx: ClientContext;
  registrations: RegisteredSlot[];
  dictionaries: Array<{ namespace: string; dicts: Record<string, Record<string, string>> }>;
} {
  const registrations: RegisteredSlot[] = [];
  const dictionaries: Array<{ namespace: string; dicts: Record<string, Record<string, string>> }> = [];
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
        return (key) => (key === 'panel' ? 'GitHub' : key);
      },
    },
    slots: {
      inject(_owner, callback) {
        callback();
        return () => {};
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
  };
  return { ctx, registrations, dictionaries };
}

test('registers the GitHub main panel and sidebar entry with only its required services', () => {
  expect([...inject]).toStrictEqual(['slots', 'locale']);
  const { ctx, registrations } = makeContext();
  apply(ctx);

  expect(registrations.length).toBe(2);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  expect(main, 'one main panel registration').toBeDefined();
  expect(main?.options.key).toBe('github');
  expect(typeof main?.component).toBe('function');
  expect(sidebar, 'one sidebar entry registration').toBeDefined();
  expect(sidebar?.options.id).toBe('github');
  expect(sidebar?.options.order).toBe(20);
  expect(sidebar?.options.label?.()).toBe('GitHub');
  expect(typeof sidebar?.component).toBe('function');

  const renderIcon = sidebar?.component as unknown as (props: { size: number }) => {
    type: unknown;
    props: { fill: unknown; children: { type: unknown; props: Record<string, unknown> } };
  };
  const mark = renderIcon({ size: 16 });
  expect(mark.type).toBe('svg');
  expect(mark.props.fill).toBe('currentColor');
  expect(mark.props.children.type).toBe('path');
  expect(String(mark.props.children.props.d)).toMatch(/^M6\.766 11\.328/);
});

test('registers matching English and Chinese dictionaries', () => {
  const { ctx, dictionaries } = makeContext();
  apply(ctx);

  expect(dictionaries.length).toBe(1);
  expect(dictionaries[0].namespace).toBe('dsh-plugin-github');
  expect(dictionaries[0].dicts.en.title).toBe('GitHub');
  expect(dictionaries[0].dicts.zh.homeTitle).toBe('欢迎使用 GitHub');
  expect(dictionaries[0].dicts.en.addRepository).toBe('Add repository');
  expect(dictionaries[0].dicts.en.removeRepository).toBe('Remove');
  expect(Object.keys(dictionaries[0].dicts.en).sort(), 'both locale dictionaries define the same keys').toStrictEqual(
    Object.keys(dictionaries[0].dicts.zh).sort(),
  );
});

test('browser requests stay relative to the page', () => {
  for (const [name, route] of Object.entries(ROUTES)) {
    expect(route.startsWith('/'), `${name} must not be root-relative`).toBe(false);
    expect(route, `${name} must address this plugin`).toMatch(/^api\/dsh-plugin-github\//);
  }
});
