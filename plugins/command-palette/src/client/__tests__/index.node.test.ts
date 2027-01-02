import { describe, expect, test, vi } from 'vitest';
import { apply, inject } from '../index.js';
import { en, NS, zh } from '../messages.js';
import { scriptedSearchClient } from './fixtures.js';

function translate(template: string, params: Record<string, unknown> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}

interface RegisteredShortcut {
  id: string;
  label: () => string;
  aliases: readonly string[];
  defaults: Record<string, unknown>;
  regions: readonly string[];
  modals: readonly string[];
  resolve(context: { modal: string | null }): {
    status: string;
    reason?: string;
    run?: () => void;
  };
}

interface RegisteredCommand {
  id: string;
  title: string;
  kind: string;
  current: boolean;
  followUp?: string;
  canRun(): boolean;
  run?(): void;
}

describe('command palette client wiring', () => {
  test('registers both shortcuts, commands, dictionaries and overlay, and gates opening on modals', async () => {
    const scripts = scriptedSearchClient();
    const openSession = vi.fn();
    const selectPanel = vi.fn();
    const openSettings = vi.fn();
    const toggleExpanded = vi.fn();
    const toggleSidebar = vi.fn();
    const startSession = vi.fn();
    const createWorkspace = vi.fn(async () => ({ workspaceId: 'workspace-1' }));
    const workspaceListeners = new Set<() => void>();
    let workspaceItems = [{ workspaceId: 'ws-alpha', title: 'Alpha', path: '/work/alpha' }];
    const workspaceList = {
      getSnapshot: () => ({ items: workspaceItems }),
      subscribe: (listener: () => void) => {
        workspaceListeners.add(listener);
        return () => {
          workspaceListeners.delete(listener);
        };
      },
    };
    const cleanup: Array<void | (() => void)> = [];
    const registeredShortcuts: Array<Record<string, unknown>> = [];
    const registeredLocales: Array<{ namespace: string; dictionaries: unknown }> = [];
    const registeredSlots: Array<{ options: Record<string, unknown>; component: unknown }> = [];
    const shortcutCatalog = {
      getSnapshot: () => [],
      subscribe: () => () => {},
    };
    const ctx = {
      effect(effect: () => void | (() => void)) {
        cleanup.push(effect());
      },
      get(name: string) {
        if (name === 'settingsNavigation') return { open: openSettings };
        if (name === 'workspaces') return { create: createWorkspace, list: workspaceList };
        return undefined;
      },
      inject(
        dependencies: readonly string[],
        callback: (scope: {
          readonly sidebarRight: {
            readonly mounted: {
              getSnapshot(): string | undefined;
              subscribe(listener: () => void): () => void;
            };
            toggleExpanded(): void;
          };
          effect(effect: () => void | (() => void)): void;
        }) => void,
      ) {
        if (!dependencies.includes('sidebarRight')) return;
        callback({
          sidebarRight: {
            mounted: {
              getSnapshot: () => 'session-1',
              subscribe: () => () => {},
            },
            toggleExpanded,
          },
          effect(effect: () => void | (() => void)) {
            cleanup.push(effect());
          },
        });
      },
      slots: {
        entries(_key: string) {
          return [{}];
        },
        entriesOfSlot() {
          return [
            { options: { id: 'plugins', order: 0, label: 'Plugins' } },
            { options: { id: 'git-history', order: 30, label: 'Git History' } },
          ];
        },
        subscribe() {
          return () => {};
        },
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
        subscribe() {
          return () => {};
        },
      },
      shortcuts: {
        catalog: shortcutCatalog,
        register(command: Record<string, unknown>) {
          registeredShortcuts.push(command);
          return () => {};
        },
      },
      sessions: scripts.client,
      uiWorkspace: { openSession, startSession },
      layout: {
        selectPanel,
        toggleSidebar,
        panelInfo: {
          getSnapshot: () => ({ activePanelId: 'plugins' }),
          subscribe: () => () => {},
        },
      },
    };

    expect(inject).toEqual(['slots', 'locale', 'shortcuts', 'sessions', 'uiWorkspace', 'layout']);
    apply(ctx as never);

    expect(registeredLocales).toEqual([{ namespace: NS, dictionaries: { en, zh } }]);
    expect(registeredShortcuts).toHaveLength(2);
    const sessionShortcut = registeredShortcuts[0] as unknown as RegisteredShortcut;
    const commandShortcut = registeredShortcuts[1] as unknown as RegisteredShortcut;

    expect(sessionShortcut.id).toBe('palette.searchSessions');
    expect(sessionShortcut.label()).toBe('Search sessions in palette');
    expect(sessionShortcut.aliases).toEqual(['command palette', 'session search', 'quick open']);
    expect(sessionShortcut.defaults).toEqual({
      'desktop:macos': { code: 'KeyK', modifiers: ['primary', 'shift'] },
      'desktop:windows': { code: 'KeyK', modifiers: ['primary', 'shift'] },
      'desktop:linux': { code: 'KeyK', modifiers: ['primary', 'shift'] },
    });
    expect(sessionShortcut.regions).toEqual(['page', 'editable']);
    expect(sessionShortcut.modals).toEqual(['commandPalette']);

    expect(commandShortcut.id).toBe('palette.searchCommands');
    expect(commandShortcut.label()).toBe('Search commands in palette');
    expect(commandShortcut.aliases).toEqual(['command palette', 'command search', 'quick commands', 'go to']);
    expect(commandShortcut.defaults).toEqual({
      'desktop:macos': { code: 'KeyP', modifiers: ['primary', 'shift'] },
      'desktop:windows': { code: 'KeyP', modifiers: ['primary', 'shift'] },
      'desktop:linux': { code: 'KeyP', modifiers: ['primary', 'shift'] },
    });
    expect(commandShortcut.regions).toEqual(['page', 'editable']);
    expect(commandShortcut.modals).toEqual(['commandPalette']);

    expect(registeredSlots).toHaveLength(1);
    const slot = registeredSlots[0] as {
      options: {
        name: string;
        id: string;
        locale: string;
        inject: () => {
          palette: {
            getSnapshot(): {
              open: boolean;
              mode: string;
              initialInput: string;
            };
          };
          sessions: unknown;
          commands: {
            getSnapshot(): readonly RegisteredCommand[];
          };
          shortcuts: unknown;
          workspaceAdd: {
            getSnapshot(): { open: boolean; busy: boolean; error: string | null };
            picked(path: string): void;
          };
          openSession(id: string): void;
          startSession(workspaceId: string): void;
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
    expect(injected.shortcuts).toBe(shortcutCatalog);

    const commands = injected.commands.getSnapshot();
    expect(commands.map((command) => command.title)).toEqual([
      'Go to Plugins',
      'Go to Git History',
      'Go to Settings',
      'New session',
      'New session in workspace',
      'Add workspace',
      'Toggle left sidebar',
      'Toggle right sidebar',
    ]);
    expect(commands.map((command) => command.kind)).toEqual([
      'navigate',
      'navigate',
      'navigate',
      'action',
      'action',
      'action',
      'action',
      'action',
    ]);
    expect(commands.map((command) => command.current)).toEqual([true, false, false, false, false, false, false, false]);
    expect(commands[0]?.canRun()).toBe(true);
    commands[0]?.run?.();
    expect(selectPanel).toHaveBeenCalledWith('plugins');
    commands[2]?.run?.();
    expect(openSettings).toHaveBeenCalledWith({ section: 'general' });
    commands[3]?.run?.();
    expect(startSession).toHaveBeenCalledTimes(1);
    expect(startSession).toHaveBeenLastCalledWith();
    expect(commands[4]).toMatchObject({
      id: 'action:newSessionInWorkspace',
      title: 'New session in workspace',
      followUp: 'workspacePicker',
    });
    expect(commands[4]?.canRun()).toBe(true);
    expect(commands[5]?.canRun()).toBe(true);
    commands[5]?.run?.();
    expect(injected.workspaceAdd.getSnapshot().open).toBe(true);
    injected.workspaceAdd.picked('/work/project');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createWorkspace).toHaveBeenCalledWith({ path: '/work/project' });
    expect(startSession).toHaveBeenLastCalledWith('workspace-1', { clearPreviousDraft: false });
    commands[6]?.run?.();
    expect(toggleSidebar).toHaveBeenCalledTimes(1);
    expect(commands[7]?.canRun()).toBe(true);
    commands[7]?.run?.();
    expect(toggleExpanded).toHaveBeenCalledTimes(1);
    injected.startSession('ws-alpha');
    expect(startSession).toHaveBeenLastCalledWith('ws-alpha');

    workspaceItems = [...workspaceItems, { workspaceId: 'ws-beta', title: 'Beta', path: '/work/beta' }];
    for (const listener of workspaceListeners) listener();
    expect(
      injected.commands.getSnapshot().filter((command) => command.id === 'action:newSessionInWorkspace'),
    ).toHaveLength(1);
    workspaceItems = [];
    for (const listener of workspaceListeners) listener();
    expect(
      injected.commands.getSnapshot().filter((command) => command.id === 'action:newSessionInWorkspace'),
    ).toHaveLength(0);

    injected.openSession('session-1');
    expect(openSession).toHaveBeenCalledWith('session-1');

    expect(sessionShortcut.resolve({ modal: 'other' })).toEqual({
      status: 'blocked',
      reason: 'Close the open dialog first',
    });
    expect(commandShortcut.resolve({ modal: 'other' })).toEqual({
      status: 'blocked',
      reason: 'Close the open dialog first',
    });

    const openSessions = sessionShortcut.resolve({ modal: null });
    expect(openSessions.status).toBe('handled');
    openSessions.run?.();
    expect(injected.palette.getSnapshot()).toMatchObject({
      open: true,
      mode: 'sessions',
      initialInput: '',
    });

    const switchToCommands = commandShortcut.resolve({ modal: 'commandPalette' });
    expect(switchToCommands.status).toBe('handled');
    switchToCommands.run?.();
    expect(injected.palette.getSnapshot()).toMatchObject({
      open: true,
      mode: 'commands',
      initialInput: '>',
    });

    const closeCommands = commandShortcut.resolve({ modal: 'commandPalette' });
    expect(closeCommands.status).toBe('handled');
    closeCommands.run?.();
    expect(injected.palette.getSnapshot().open).toBe(false);

    const openCommands = commandShortcut.resolve({ modal: null });
    expect(openCommands.status).toBe('handled');
    openCommands.run?.();
    expect(injected.palette.getSnapshot()).toMatchObject({
      open: true,
      mode: 'commands',
      initialInput: '>',
    });

    const switchToSessions = sessionShortcut.resolve({ modal: 'commandPalette' });
    switchToSessions.run?.();
    expect(injected.palette.getSnapshot()).toMatchObject({
      open: true,
      mode: 'sessions',
      initialInput: '',
    });

    const closeInsidePalette = sessionShortcut.resolve({ modal: 'commandPalette' });
    expect(closeInsidePalette.status).toBe('handled');
    closeInsidePalette.run?.();
    expect(injected.palette.getSnapshot().open).toBe(false);
  });
});
