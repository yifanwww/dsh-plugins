import { describe, expect, test, vi } from 'vitest';
import { apply, inject } from '../index.js';
import { en, NS, zh } from '../messages.js';
import { scriptedSearchClient } from './fixtures.js';

function translate(template: string, params: Record<string, unknown> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}

describe('command palette client wiring', () => {
  test('registers the shortcut, dictionaries and overlay, and gates opening on modals', () => {
    const scripts = scriptedSearchClient();
    const openSession = vi.fn();
    const cleanup: Array<void | (() => void)> = [];
    const registeredShortcuts: Array<Record<string, unknown>> = [];
    const registeredLocales: Array<{ namespace: string; dictionaries: unknown }> = [];
    const registeredSlots: Array<{ options: Record<string, unknown>; component: unknown }> = [];
    const ctx = {
      effect(effect: () => void | (() => void)) {
        cleanup.push(effect());
      },
      slots: {
        inject(_owner: string, callback: () => void | (() => void)) {
          cleanup.push(callback());
        },
        register(options: Record<string, unknown>, component: unknown) {
          registeredSlots.push({ options, component });
          return () => {};
        },
      },
      locale: {
        register(namespace: string, dictionaries: unknown) {
          registeredLocales.push({ namespace, dictionaries });
          return () => {};
        },
        bind() {
          return (key: keyof typeof en, params?: Record<string, unknown>) => translate(en[key], params);
        },
      },
      shortcuts: {
        register(command: Record<string, unknown>) {
          registeredShortcuts.push(command);
          return () => {};
        },
      },
      sessions: scripts.client,
      uiWorkspace: { openSession },
    };

    expect(inject).toEqual(['slots', 'locale', 'shortcuts', 'sessions', 'uiWorkspace']);
    apply(ctx as never);

    expect(registeredLocales).toEqual([{ namespace: NS, dictionaries: { en, zh } }]);
    expect(registeredShortcuts).toHaveLength(1);
    const shortcut = registeredShortcuts[0] as {
      id: string;
      label: () => string;
      aliases: readonly string[];
      defaults: Record<string, unknown>;
      modals: readonly string[];
      resolve(context: { modal: string | null }): {
        status: string;
        reason?: string;
        run?: () => void;
      };
    };
    expect(shortcut.id).toBe('palette.searchSessions');
    expect(shortcut.label()).toBe('Search sessions in palette');
    expect(shortcut.aliases).toEqual(['command palette', 'session search', 'quick open']);
    expect(shortcut.defaults).toEqual({
      'desktop:macos': { code: 'KeyK', modifiers: ['primary', 'shift'] },
      'desktop:windows': { code: 'KeyK', modifiers: ['primary', 'shift'] },
      'desktop:linux': { code: 'KeyK', modifiers: ['primary', 'shift'] },
    });
    expect(shortcut.modals).toEqual(['commandPalette']);

    expect(registeredSlots).toHaveLength(1);
    const slot = registeredSlots[0] as {
      options: {
        name: string;
        id: string;
        locale: string;
        inject: () => {
          palette: { getSnapshot(): { open: boolean } };
          sessions: unknown;
          openSession(id: string): void;
        };
      };
      component: unknown;
    };
    expect(slot.options).toMatchObject({
      name: 'shell.overlay',
      id: 'command-palette',
      locale: NS,
    });
    const injected = slot.options.inject();
    expect(injected.sessions).toBe(scripts.client);
    injected.openSession('session-1');
    expect(openSession).toHaveBeenCalledWith('session-1');

    expect(shortcut.resolve({ modal: 'other' })).toEqual({
      status: 'blocked',
      reason: 'Close the open dialog first',
    });
    const open = shortcut.resolve({ modal: null });
    expect(open.status).toBe('handled');
    open.run?.();
    expect(injected.palette.getSnapshot().open).toBe(true);
    const closeInsidePalette = shortcut.resolve({ modal: 'commandPalette' });
    expect(closeInsidePalette.status).toBe('handled');
    closeInsidePalette.run?.();
    expect(injected.palette.getSnapshot().open).toBe(false);
  });
});
