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
    let shortcutEntries = [
      { id: 'shortcuts.open', keys: [], aria: undefined },
      { id: 'workspace.files', keys: [], aria: undefined },
      { id: 'browser.new', keys: [], aria: undefined },
      { id: 'terminal.new', keys: [], aria: undefined },
    ];
    const shortcutListeners = new Set<() => void>();
    const shortcutCatalog = {
      getSnapshot: () => shortcutEntries,
      subscribe: (listener: () => void) => {
        shortcutListeners.add(listener);
        return () => {
          shortcutListeners.delete(listener);
        };
      },
    };
    const fixedShortcutCatalog = {
      getSnapshot: () => [],
      subscribe: () => () => {},
    };
    const invokeShortcut = vi.fn<(id: string, context: unknown) => void>();
    let themeSizes = { text: 14, code: 11, terminal: 13 };
    let themePreference = 'light';
    const themeListeners = new Set<() => void>();
    const themeThemes = [
      { id: 'light', colorScheme: 'light' as const },
      { id: 'dark', colorScheme: 'dark' as const },
    ];
    const setFontSize = vi.fn((role: 'text' | 'code' | 'terminal', px: number) => {
      themeSizes = { ...themeSizes, [role]: px };
    });
    const setTheme = vi.fn((id: string) => {
      themePreference = id;
      for (const listener of [...themeListeners]) listener();
    });
    const theme = {
      getTheme: () => ({ preference: themePreference, themes: themeThemes, fontSizes: themeSizes }),
      setTheme,
      setFontSize,
    };
    let localeSnapshot: {
      active: string;
      locales: { id: string; label: string; fallback?: string }[];
      revision: number;
    } = {
      active: 'en',
      locales: [
        { id: 'zh', label: '中文', fallback: 'en' },
        { id: 'en', label: 'English' },
      ],
      revision: 0,
    };
    const localeListeners = new Set<() => void>();
    const setLocale = vi.fn((id: string) => {
      localeSnapshot = { ...localeSnapshot, active: id, revision: localeSnapshot.revision + 1 };
      for (const listener of [...localeListeners]) listener();
    });
    const sidebarTarget = { sessionId: 'session-1', paneId: 'pane-1', host: 'dock' };
    const commandTarget = vi.fn(() => sidebarTarget);
    const openTabFromTarget = vi.fn();
    const sidebarTabKinds = new Set(['files', 'browser', 'terminal']);
    const sidebarTabListeners = new Set<() => void>();
    const sidebarRightTabs = {
      get: (kind: string) => (sidebarTabKinds.has(kind) ? { kind } : undefined),
      subscribe: (listener: () => void) => {
        sidebarTabListeners.add(listener);
        return () => {
          sidebarTabListeners.delete(listener);
        };
      },
    };
    const ctx = {
      effect(effect: () => void | (() => void)) {
        cleanup.push(effect());
      },
      on(name: string, listener: () => void) {
        if (name !== 'theme/change') return () => {};
        themeListeners.add(listener);
        return () => {
          themeListeners.delete(listener);
        };
      },
      get(name: string) {
        if (name === 'settingsNavigation') return { open: openSettings };
        if (name === 'workspaces') return { create: createWorkspace, list: workspaceList };
        if (name === 'theme') return theme;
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
            commandTarget(): unknown;
            openTabFromTarget(kind: string, target: unknown): void;
          };
          readonly sidebarRightTabs: {
            get(kind: string): unknown;
            subscribe(listener: () => void): () => void;
          };
          effect(effect: () => void | (() => void)): void;
        }) => void,
      ) {
        if (!dependencies.includes('sidebarRight') || !dependencies.includes('sidebarRightTabs')) return;
        callback({
          sidebarRight: {
            mounted: {
              getSnapshot: () => 'session-1',
              subscribe: () => () => {},
            },
            toggleExpanded,
            commandTarget,
            openTabFromTarget,
          },
          sidebarRightTabs,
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
        subscribe(listener: () => void) {
          localeListeners.add(listener);
          return () => {
            localeListeners.delete(listener);
          };
        },
        getSnapshot() {
          return localeSnapshot;
        },
        setLocale,
      },
      shortcuts: {
        catalog: shortcutCatalog,
        fixedCatalog: fixedShortcutCatalog,
        registry: { invoke: invokeShortcut },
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
          recentCommands: {
            getSnapshot(): readonly string[];
            subscribe(listener: () => void): () => void;
            record(commandId: string): void;
            remove(commandId: string): void;
          };
          shortcuts: unknown;
          fixedShortcuts: unknown;
          locales: {
            getSnapshot(): { active: string; locales: readonly { id: string; label: string }[] };
            subscribe(listener: () => void): () => void;
          };
          themes: {
            getSnapshot(): { preference: string; themes: readonly { id: string }[] } | undefined;
            subscribe(listener: () => void): () => void;
          };
          workspaceAdd: {
            getSnapshot(): { open: boolean; busy: boolean; error: string | null };
            picked(path: string): void;
          };
          openSession(id: string): void;
          startSession(workspaceId: string): void;
          setLocale(id: string): void;
          setTheme(id: string): void;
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
    expect(injected.fixedShortcuts).toBe(fixedShortcutCatalog);
    expect(injected.recentCommands.getSnapshot()).toEqual([]);
    injected.recentCommands.record('goto:panel:plugins');
    expect(injected.recentCommands.getSnapshot()).toEqual(['goto:panel:plugins']);
    injected.recentCommands.remove('goto:panel:plugins');
    expect(injected.recentCommands.getSnapshot()).toEqual([]);

    const commands = injected.commands.getSnapshot();
    expect(commands.map((command) => command.title)).toEqual([
      'Go to Plugins',
      'Go to Git History',
      'Go to Settings',
      'Open keyboard shortcuts',
      'New session',
      'New session in workspace',
      'Add workspace',
      'Change language',
      'Change theme',
      'Increase font size',
      'Decrease font size',
      'Restore to default font size',
      'Toggle left sidebar',
      'Toggle right sidebar',
      'Workspace files',
      'Browser',
      'New terminal',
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
      'action',
      'action',
      'action',
      'action',
      'action',
      'action',
      'action',
      'action',
      'action',
    ]);
    expect(commands.map((command) => command.current)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    const command = (id: string): RegisteredCommand | undefined =>
      injected.commands.getSnapshot().find((entry) => entry.id === id);

    const plugins = command('goto:panel:plugins');
    expect(plugins?.canRun()).toBe(true);
    plugins?.run?.();
    expect(selectPanel).toHaveBeenCalledWith('plugins');
    command('goto:settings')?.run?.();
    expect(openSettings).toHaveBeenCalledWith({ section: 'general' });
    const keyboardShortcuts = command('action:openKeyboardShortcuts');
    expect(keyboardShortcuts).toMatchObject({
      title: 'Open keyboard shortcuts',
      kind: 'action',
      current: false,
    });
    expect(keyboardShortcuts?.canRun()).toBe(true);
    keyboardShortcuts?.run?.();
    expect(invokeShortcut).toHaveBeenCalledWith('shortcuts.open', {
      source: 'menu',
      region: 'page',
      modal: null,
      target: null,
    });
    openSettings.mockClear();
    invokeShortcut.mockImplementationOnce(() => {
      throw new Error('shortcut bridge unavailable');
    });
    keyboardShortcuts?.run?.();
    expect(openSettings).toHaveBeenCalledWith({ section: 'general' });
    const newSession = command('action:newSession');
    expect(newSession?.canRun()).toBe(true);
    newSession?.run?.();
    expect(startSession).toHaveBeenCalledTimes(1);
    expect(startSession).toHaveBeenLastCalledWith();
    const newSessionInWorkspace = command('action:newSessionInWorkspace');
    expect(newSessionInWorkspace).toMatchObject({
      id: 'action:newSessionInWorkspace',
      title: 'New session in workspace',
      followUp: 'workspacePicker',
    });
    expect(newSessionInWorkspace?.canRun()).toBe(true);
    const addWorkspace = command('action:addWorkspace');
    expect(addWorkspace?.canRun()).toBe(true);
    addWorkspace?.run?.();
    expect(injected.workspaceAdd.getSnapshot().open).toBe(true);
    injected.workspaceAdd.picked('/work/project');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createWorkspace).toHaveBeenCalledWith({ path: '/work/project' });
    expect(startSession).toHaveBeenLastCalledWith('workspace-1', { clearPreviousDraft: false });
    const changeLanguage = command('action:changeLanguage');
    expect(changeLanguage).toMatchObject({
      id: 'action:changeLanguage',
      title: 'Change language',
      kind: 'action',
      followUp: 'languagePicker',
    });
    expect(changeLanguage?.canRun()).toBe(true);
    expect(changeLanguage).not.toHaveProperty('run');
    const changeTheme = command('action:changeTheme');
    expect(changeTheme).toMatchObject({
      id: 'action:changeTheme',
      title: 'Change theme',
      kind: 'action',
      followUp: 'themePicker',
    });
    expect(changeTheme?.canRun()).toBe(true);
    expect(changeTheme).not.toHaveProperty('run');
    command('action:increaseFontSize')?.run?.();
    expect(setFontSize.mock.calls).toEqual([
      ['text', 15],
      ['code', 12],
      ['terminal', 14],
    ]);
    setFontSize.mockClear();
    command('action:decreaseFontSize')?.run?.();
    expect(setFontSize.mock.calls).toEqual([
      ['text', 14],
      ['code', 11],
      ['terminal', 13],
    ]);
    setFontSize.mockClear();
    themeSizes = { text: 20, code: 14, terminal: 16 };
    command('action:restoreDefaultFontSize')?.run?.();
    expect(setFontSize.mock.calls).toEqual([
      ['text', 14],
      ['code', 11],
      ['terminal', 13],
    ]);
    command('action:toggleLeftSidebar')?.run?.();
    expect(toggleSidebar).toHaveBeenCalledTimes(1);
    expect(command('action:toggleRightSidebar')?.canRun()).toBe(true);
    command('action:toggleRightSidebar')?.run?.();
    expect(toggleExpanded).toHaveBeenCalledTimes(1);
    invokeShortcut.mockClear();
    expect(command('action:workspaceFiles')?.canRun()).toBe(true);
    command('action:workspaceFiles')?.run?.();
    expect(invokeShortcut).toHaveBeenCalledWith('workspace.files', {
      source: 'menu',
      region: 'page',
      modal: null,
      target: null,
    });
    expect(openTabFromTarget).not.toHaveBeenCalled();
    invokeShortcut.mockImplementationOnce(() => {
      throw new Error('shortcut bridge unavailable');
    });
    command('action:workspaceFiles')?.run?.();
    expect(openTabFromTarget).toHaveBeenLastCalledWith('files', sidebarTarget);
    const tabActions = [
      ['action:browser', 'browser'],
      ['action:newTerminal', 'terminal'],
    ] as const;
    for (const [id, kind] of tabActions) {
      expect(command(id)?.canRun()).toBe(true);
      command(id)?.run?.();
      expect(openTabFromTarget).toHaveBeenLastCalledWith(kind, sidebarTarget);
    }
    expect(openTabFromTarget).toHaveBeenCalledTimes(3);

    sidebarTabKinds.delete('browser');
    for (const listener of sidebarTabListeners) listener();
    expect(command('action:browser')).toBeUndefined();
    expect(command('action:workspaceFiles')).toBeDefined();
    sidebarTabKinds.add('browser');
    for (const listener of sidebarTabListeners) listener();
    expect(command('action:browser')).toBeDefined();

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

    shortcutEntries = shortcutEntries.filter((entry) => entry.id !== 'shortcuts.open');
    for (const listener of shortcutListeners) listener();
    expect(command('action:openKeyboardShortcuts')).toBeUndefined();

    injected.openSession('session-1');
    expect(openSession).toHaveBeenCalledWith('session-1');

    const localeSubscriber = vi.fn();
    const disposeLocales = injected.locales.subscribe(localeSubscriber);
    injected.setLocale('zh');
    expect(setLocale).toHaveBeenCalledWith('zh');
    expect(injected.locales.getSnapshot().active).toBe('zh');
    expect(localeSubscriber).toHaveBeenCalledTimes(1);
    disposeLocales();

    const themeSubscriber = vi.fn();
    const disposeThemes = injected.themes.subscribe(themeSubscriber);
    injected.setTheme('dark');
    expect(setTheme).toHaveBeenCalledWith('dark');
    expect(injected.themes.getSnapshot()?.preference).toBe('dark');
    expect(themeSubscriber).toHaveBeenCalledTimes(1);
    disposeThemes();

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
