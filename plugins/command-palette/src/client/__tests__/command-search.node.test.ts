import { describe, expect, test, vi } from 'vitest';
import { filterCommands, searchCommands } from '../command-search.js';
import { CommandRegistry } from '../command-registry.js';
import type {
  LocaleService,
  SettingsNavigationService,
  SidebarPanelRegistration,
  SidebarRightService,
  SidebarRightTabsService,
  ThemeService,
  WorkspaceCommandTarget,
} from '../command-registry.js';
import { en } from '../messages.js';
import type { PaletteTranslate } from '../messages.js';
import { makeCommand } from './fixtures.js';

const t: PaletteTranslate = (key, params = {}) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));

function createRegistry(options: {
  readonly panels?: readonly SidebarPanelRegistration[];
  readonly activePanelId?: string | null;
  readonly settings?: SettingsNavigationService;
  readonly selectPanel?: (panelId: string) => void;
  readonly newSession?: (workspaceId?: string) => void;
  readonly workspaces?: readonly WorkspaceCommandTarget[];
  readonly addWorkspace?: () => void;
  readonly toggleLeftSidebar?: () => void;
  readonly canAddWorkspace?: () => boolean;
  readonly locale?: LocaleService;
  readonly theme?: ThemeService;
  readonly shortcutIds?: readonly string[];
  readonly invokeShortcut?: (id: string) => boolean;
}) {
  let panels = [...(options.panels ?? [])];
  let workspaces = [...(options.workspaces ?? [])];
  let activePanelId = options.activePanelId ?? null;
  let settings = options.settings;
  let locale = options.locale;
  let theme = options.theme;
  let shortcutIds = [...(options.shortcutIds ?? [])];
  const panelListeners = new Set<() => void>();
  const workspaceListeners = new Set<() => void>();
  const activeListeners = new Set<() => void>();
  const localeListeners = new Set<() => void>();
  const directoryFlowListeners = new Set<() => void>();
  const shortcutListeners = new Set<() => void>();
  const selectPanel = options.selectPanel ?? vi.fn<(panelId: string) => void>();
  const newSession = options.newSession ?? vi.fn<(workspaceId?: string) => void>();
  const addWorkspace = options.addWorkspace ?? vi.fn();
  const toggleLeftSidebar = options.toggleLeftSidebar ?? vi.fn();
  const canAddWorkspace = options.canAddWorkspace ?? (() => false);
  const invokeShortcut = options.invokeShortcut ?? vi.fn<(id: string) => boolean>(() => true);
  const registry = new CommandRegistry({
    t,
    readPanels: () => panels,
    subscribePanels: (listener) => {
      panelListeners.add(listener);
      return () => {
        panelListeners.delete(listener);
      };
    },
    readActivePanelId: () => activePanelId,
    subscribeActivePanel: (listener) => {
      activeListeners.add(listener);
      return () => {
        activeListeners.delete(listener);
      };
    },
    subscribeLocale: (listener) => {
      localeListeners.add(listener);
      return () => {
        localeListeners.delete(listener);
      };
    },
    subscribeDirectoryFlow: (listener) => {
      directoryFlowListeners.add(listener);
      return () => {
        directoryFlowListeners.delete(listener);
      };
    },
    getSettingsNavigation: () => settings,
    selectPanel,
    newSession,
    readWorkspaces: () => workspaces,
    subscribeWorkspaces: (listener) => {
      workspaceListeners.add(listener);
      return () => {
        workspaceListeners.delete(listener);
      };
    },
    addWorkspace,
    toggleLeftSidebar,
    canAddWorkspace,
    getLocale: () => locale,
    getTheme: () => theme,
    hasShortcut: (id) => shortcutIds.includes(id),
    subscribeShortcuts: (listener) => {
      shortcutListeners.add(listener);
      return () => {
        shortcutListeners.delete(listener);
      };
    },
    invokeShortcut,
  });
  const disconnect = registry.connect();
  return {
    registry,
    disconnect,
    selectPanel,
    newSession,
    addWorkspace,
    toggleLeftSidebar,
    invokeShortcut,
    snapshot: () => registry.getSnapshot(),
    setPanels: (next: readonly SidebarPanelRegistration[]) => {
      panels = [...next];
      for (const listener of [...panelListeners]) listener();
    },
    setWorkspaces: (next: readonly WorkspaceCommandTarget[]) => {
      workspaces = [...next];
      for (const listener of [...workspaceListeners]) listener();
    },
    setActivePanelId: (next: string | null) => {
      activePanelId = next;
      for (const listener of [...activeListeners]) listener();
    },
    setSettings: (next: SettingsNavigationService | undefined) => {
      settings = next;
    },
    setLocaleService: (next: LocaleService | undefined) => {
      locale = next;
    },
    setTheme: (next: ThemeService | undefined) => {
      theme = next;
    },
    setShortcutIds: (next: readonly string[]) => {
      shortcutIds = [...next];
    },
    notifyShortcuts: () => {
      for (const listener of [...shortcutListeners]) listener();
    },
    notifyLocale: () => {
      for (const listener of [...localeListeners]) listener();
    },
    notifyDirectoryFlow: () => {
      for (const listener of [...directoryFlowListeners]) listener();
    },
  };
}

describe('Go to command registry', () => {
  test('derives sorted, namespaced Go to commands from live sidebar registrations', () => {
    const setup = createRegistry({
      panels: [
        { id: 'git-history', order: 30, label: 'Git History' },
        { id: 'plugins', order: 0, label: () => 'Plugins' },
        { id: 'schedules', order: 10, label: 'Automation tasks' },
        { id: 'github', order: 20, label: 'GitHub' },
        { id: 'notes', order: 5 },
        { order: 1, label: 'Missing id' },
      ],
      activePanelId: 'github',
      settings: { open: vi.fn() },
    });
    const commands = setup.snapshot();
    expect(commands.map((command) => command.id)).toEqual([
      'goto:panel:plugins',
      'goto:panel:notes',
      'goto:panel:schedules',
      'goto:panel:github',
      'goto:panel:git-history',
      'goto:settings',
      'action:newSession',
      'action:toggleLeftSidebar',
    ]);
    expect(commands.map((command) => command.title)).toEqual([
      'Go to Plugins',
      'Go to notes',
      'Go to Automation tasks',
      'Go to GitHub',
      'Go to Git History',
      'Go to Settings',
      'New session',
      'Toggle left sidebar',
    ]);
    expect(commands.map((command) => command.current)).toEqual([false, false, false, true, false, false, false, false]);
    expect(commands.map((command) => command.kind)).toEqual([
      'navigate',
      'navigate',
      'navigate',
      'navigate',
      'navigate',
      'navigate',
      'action',
      'action',
    ]);
    expect(commands[0]?.keywords).toContain('plugins');
    expect(commands[5]?.shortcutId).toBe('settings.open');
    expect(commands[6]?.shortcutId).toBe('session.new');
    expect(commands[7]?.shortcutId).toBe('sidebar.left.toggle');
  });

  test('adds Settings only while settingsNavigation is available and opens its general section', () => {
    const open = vi.fn<(target: { readonly section: string }) => void>();
    const setup = createRegistry({
      panels: [{ id: 'plugins', order: 0, label: 'Plugins' }],
    });
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'goto:panel:plugins',
      'action:newSession',
      'action:toggleLeftSidebar',
    ]);

    setup.setSettings({ open });
    const withSettings = setup.snapshot();
    const settings = withSettings.find((command) => command.id === 'goto:settings');
    expect(settings).toMatchObject({
      id: 'goto:settings',
      shortcutId: 'settings.open',
      title: 'Go to Settings',
      current: false,
    });
    expect(settings?.canRun()).toBe(true);
    settings?.run?.();
    expect(open).toHaveBeenCalledWith({ section: 'general' });

    setup.setSettings(undefined);
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'goto:panel:plugins',
      'action:newSession',
      'action:toggleLeftSidebar',
    ]);
  });

  test('adds Toggle right sidebar only while an on-screen session exists and runs the service', () => {
    let sessionId: string | undefined = 'session-1';
    const listeners = new Set<() => void>();
    const mounted = {
      getSnapshot: () => sessionId,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    };
    const notify = (): void => {
      for (const listener of [...listeners]) listener();
    };
    const toggleExpanded = vi.fn();
    const setup = createRegistry({ panels: [] });
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);

    const detach = setup.registry.attachSidebarRight({ mounted, toggleExpanded });
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:toggleLeftSidebar',
      'action:toggleRightSidebar',
    ]);
    const action = setup.snapshot().find((command) => command.id === 'action:toggleRightSidebar');
    expect(action).toMatchObject({
      title: 'Toggle right sidebar',
      shortcutId: 'sidebar.right.toggle',
      kind: 'action',
      current: false,
    });
    expect(action?.canRun()).toBe(true);
    action?.run?.();
    expect(toggleExpanded).toHaveBeenCalledTimes(1);

    sessionId = undefined;
    notify();
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);

    sessionId = 'blank-session';
    notify();
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:toggleLeftSidebar',
      'action:toggleRightSidebar',
    ]);

    detach();
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
  });

  test('adds New session, Add workspace while the directory flow is available, and Toggle left sidebar', () => {
    let flowAvailable = false;
    const newSession = vi.fn();
    const addWorkspace = vi.fn();
    const toggleLeftSidebar = vi.fn();
    const setup = createRegistry({
      panels: [],
      newSession,
      addWorkspace,
      toggleLeftSidebar,
      canAddWorkspace: () => flowAvailable,
    });
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
    const newSessionAction = setup.snapshot().find((command) => command.id === 'action:newSession');
    const toggleLeftAction = setup.snapshot().find((command) => command.id === 'action:toggleLeftSidebar');
    expect(newSessionAction).toMatchObject({
      title: 'New session',
      shortcutId: 'session.new',
      kind: 'action',
    });
    expect(toggleLeftAction).toMatchObject({
      title: 'Toggle left sidebar',
      shortcutId: 'sidebar.left.toggle',
      kind: 'action',
    });
    newSessionAction?.run?.();
    toggleLeftAction?.run?.();
    expect(newSession).toHaveBeenCalledTimes(1);
    expect(toggleLeftSidebar).toHaveBeenCalledTimes(1);

    flowAvailable = true;
    setup.notifyDirectoryFlow();
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:addWorkspace',
      'action:toggleLeftSidebar',
    ]);
    const addAction = setup.snapshot().find((command) => command.id === 'action:addWorkspace');
    expect(addAction).toMatchObject({
      title: 'Add workspace',
      shortcutId: 'workspace.add',
      kind: 'action',
    });
    expect(addAction?.canRun()).toBe(true);
    addAction?.run?.();
    expect(addWorkspace).toHaveBeenCalledTimes(1);

    flowAvailable = false;
    setup.notifyDirectoryFlow();
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
  });

  test('adds one workspace-picker action while live workspaces exist and keeps New session as the default', () => {
    const newSession = vi.fn();
    const setup = createRegistry({
      panels: [],
      newSession,
      workspaces: [
        { workspaceId: 'ws-alpha', title: 'Alpha', path: '/work/alpha' },
        { workspaceId: '', title: 'Missing id', path: '/work/missing' },
        { workspaceId: 'ws-alpha', title: 'Duplicate', path: '/work/duplicate' },
      ],
    });
    const commands = setup.snapshot();
    expect(commands.map((command) => command.id)).toEqual([
      'action:newSession',
      'action:newSessionInWorkspace',
      'action:toggleLeftSidebar',
    ]);
    expect(commands.map((command) => command.title)).toEqual([
      'New session',
      'New session in workspace',
      'Toggle left sidebar',
    ]);

    const defaultAction = commands[0];
    const workspaceAction = commands[1];
    expect(workspaceAction).toMatchObject({
      id: 'action:newSessionInWorkspace',
      title: 'New session in workspace',
      kind: 'action',
      current: false,
      followUp: 'workspacePicker',
    });
    expect(defaultAction?.shortcutId).toBe('session.new');
    expect(workspaceAction?.shortcutId).toBeUndefined();
    expect(workspaceAction?.keywords).toEqual(expect.arrayContaining(['new session', 'workspace', 'select workspace']));
    expect(defaultAction?.canRun()).toBe(true);
    expect(workspaceAction?.canRun()).toBe(true);
    expect(defaultAction).toHaveProperty('run');
    expect(workspaceAction).not.toHaveProperty('run');
    defaultAction?.run?.();
    expect(newSession).toHaveBeenCalledTimes(1);
    expect(newSession).toHaveBeenLastCalledWith();

    setup.setWorkspaces([{ workspaceId: '', title: 'Missing id', path: '/work/missing' }]);
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
    expect(workspaceAction?.canRun()).toBe(false);

    setup.setWorkspaces([{ workspaceId: 'ws-beta', title: 'Beta', path: '/work/beta' }]);
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:newSessionInWorkspace',
      'action:toggleLeftSidebar',
    ]);
    expect(
      setup
        .snapshot()
        .find((command) => command.id === 'action:newSessionInWorkspace')
        ?.canRun(),
    ).toBe(true);
  });

  test('refreshes panels, current view and localized labels on source changes', () => {
    const listener = vi.fn();
    let label = 'Notes';
    const setup = createRegistry({
      panels: [{ id: 'plugins', order: 0, label: 'Plugins' }],
    });
    const unsubscribe = setup.registry.subscribe(listener);

    setup.setPanels([
      { id: 'plugins', order: 0, label: 'Plugins' },
      { id: 'notes', order: 5, label: () => label },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(setup.snapshot().map((command) => command.title)).toEqual([
      'Go to Plugins',
      'Go to Notes',
      'New session',
      'Toggle left sidebar',
    ]);

    setup.setActivePanelId('notes');
    expect(listener).toHaveBeenCalledTimes(2);
    expect(setup.snapshot().find((command) => command.id === 'goto:panel:notes')?.current).toBe(true);

    label = '笔记';
    setup.notifyLocale();
    expect(listener).toHaveBeenCalledTimes(3);
    expect(setup.snapshot().map((command) => command.title)).toEqual([
      'Go to Plugins',
      'Go to 笔记',
      'New session',
      'Toggle left sidebar',
    ]);

    setup.disconnect();
    setup.setPanels([]);
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
  });

  test('skips panels that disappear before activation and swallows selection races', () => {
    const selectPanel = vi.fn<(panelId: string) => void>();
    const setup = createRegistry({
      panels: [
        { id: 'plugins', order: 0, label: 'Plugins' },
        { id: 'notes', order: 5, label: 'Notes' },
      ],
      selectPanel,
    });
    const notes = setup.snapshot().find((command) => command.id === 'goto:panel:notes');
    setup.setPanels([{ id: 'plugins', order: 0, label: 'Plugins' }]);
    expect(notes?.canRun()).toBe(false);
    notes?.run?.();
    expect(selectPanel).not.toHaveBeenCalled();

    const throwing = createRegistry({
      panels: [{ id: 'plugins', order: 0, label: 'Plugins' }],
      selectPanel: () => {
        throw new Error('panel disappeared');
      },
    });
    const command = throwing.snapshot()[0];
    expect(() => {
      command?.run?.();
    }).not.toThrow();
  });

  test('adds Open keyboard shortcuts while the shortcut reference is published and invokes it', () => {
    const invokeShortcut = vi.fn(() => true);
    const setup = createRegistry({
      panels: [],
      shortcutIds: ['shortcuts.open'],
      invokeShortcut,
    });
    const action = setup.snapshot().find((command) => command.id === 'action:openKeyboardShortcuts');
    expect(action).toMatchObject({
      id: 'action:openKeyboardShortcuts',
      shortcutId: 'shortcuts.open',
      title: 'Open keyboard shortcuts',
      kind: 'action',
      current: false,
    });
    expect(action?.keywords).toEqual(expect.arrayContaining(['keyboard shortcuts', 'shortcuts', 'hotkeys']));
    expect(action?.canRun()).toBe(true);
    action?.run?.();
    expect(invokeShortcut).toHaveBeenCalledWith('shortcuts.open');

    setup.setShortcutIds([]);
    setup.notifyShortcuts();
    expect(setup.snapshot().find((command) => command.id === 'action:openKeyboardShortcuts')).toBeUndefined();
    expect(action?.canRun()).toBe(false);
    action?.run?.();
    expect(invokeShortcut).toHaveBeenCalledTimes(1);
  });

  test('adds font size actions that step text, code and terminal sizes within their ranges', () => {
    let sizes: Record<'text' | 'code' | 'terminal', number> = { text: 14, code: 11, terminal: 13 };
    const setFontSize = vi.fn((role: 'text' | 'code' | 'terminal', px: number) => {
      sizes = { ...sizes, [role]: px };
    });
    const theme: ThemeService = {
      getTheme: () => ({
        preference: 'light',
        themes: [
          { id: 'light', colorScheme: 'light' },
          { id: 'dark', colorScheme: 'dark' },
        ],
        fontSizes: sizes,
      }),
      setTheme: vi.fn(),
      setFontSize,
    };
    const setup = createRegistry({ panels: [], theme });
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:changeTheme',
      'action:increaseFontSize',
      'action:decreaseFontSize',
      'action:restoreDefaultFontSize',
      'action:toggleLeftSidebar',
    ]);
    const increase = setup.snapshot().find((command) => command.id === 'action:increaseFontSize');
    const decrease = setup.snapshot().find((command) => command.id === 'action:decreaseFontSize');
    const restore = setup.snapshot().find((command) => command.id === 'action:restoreDefaultFontSize');
    expect(increase).toMatchObject({
      title: 'Increase font size',
      shortcutId: 'fontSize.increase',
      kind: 'action',
    });
    expect(decrease).toMatchObject({
      title: 'Decrease font size',
      shortcutId: 'fontSize.decrease',
      kind: 'action',
    });
    expect(restore).toMatchObject({
      id: 'action:restoreDefaultFontSize',
      title: 'Restore to default font size',
      kind: 'action',
    });
    expect(restore?.shortcutId).toBeUndefined();
    expect(increase?.keywords).toEqual(expect.arrayContaining(['font size', 'text size', 'zoom in']));
    expect(decrease?.keywords).toEqual(expect.arrayContaining(['font size', 'text size', 'zoom out']));
    expect(restore?.keywords).toEqual(
      expect.arrayContaining(['restore to default font size', 'reset font size', 'default font size']),
    );

    increase?.run?.();
    expect(setFontSize.mock.calls).toEqual([
      ['text', 15],
      ['code', 12],
      ['terminal', 14],
    ]);
    setFontSize.mockClear();
    decrease?.run?.();
    expect(setFontSize.mock.calls).toEqual([
      ['text', 14],
      ['code', 11],
      ['terminal', 13],
    ]);
    setFontSize.mockClear();

    sizes = { text: 20, code: 11, terminal: 16 };
    restore?.run?.();
    expect(setFontSize.mock.calls).toEqual([
      ['text', 14],
      ['terminal', 13],
    ]);
    setFontSize.mockClear();
    restore?.run?.();
    expect(setFontSize).not.toHaveBeenCalled();

    sizes = { text: 22, code: 16, terminal: 20 };
    increase?.run?.();
    expect(setFontSize).not.toHaveBeenCalled();
    sizes = { text: 10, code: 10, terminal: 10 };
    decrease?.run?.();
    expect(setFontSize).not.toHaveBeenCalled();
    sizes = { text: 22, code: 11, terminal: 20 };
    increase?.run?.();
    expect(setFontSize).toHaveBeenCalledTimes(1);
    expect(setFontSize).toHaveBeenCalledWith('code', 12);

    setup.setTheme(undefined);
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
    expect(increase?.canRun()).toBe(false);
    expect(restore?.canRun()).toBe(false);
    increase?.run?.();
    restore?.run?.();
    expect(setFontSize).toHaveBeenCalledTimes(1);
  });

  test('adds Change language and Change theme picker actions while their services are live', () => {
    let locales = [
      { id: 'zh', label: '中文', fallback: 'en' },
      { id: 'en', label: 'English' },
    ];
    const setLocale = vi.fn();
    const locale: LocaleService = {
      getSnapshot: () => ({ active: 'en', locales }),
      subscribe: () => () => {},
      setLocale,
    };
    const setTheme = vi.fn();
    const theme: ThemeService = {
      getTheme: () => ({
        preference: 'system',
        themes: [
          { id: 'light', colorScheme: 'light' },
          { id: 'dark', colorScheme: 'dark' },
        ],
        fontSizes: { text: 14, code: 11, terminal: 13 },
      }),
      setTheme,
      setFontSize: vi.fn(),
    };
    const setup = createRegistry({ panels: [], locale, theme });
    const ids = setup.snapshot().map((command) => command.id);
    expect(ids.indexOf('action:changeLanguage')).toBeLessThan(ids.indexOf('action:increaseFontSize'));
    expect(ids.indexOf('action:changeTheme')).toBeLessThan(ids.indexOf('action:increaseFontSize'));

    const changeLanguage = setup.snapshot().find((command) => command.id === 'action:changeLanguage');
    expect(changeLanguage).toMatchObject({
      id: 'action:changeLanguage',
      title: 'Change language',
      kind: 'action',
      current: false,
      followUp: 'languagePicker',
    });
    expect(changeLanguage).not.toHaveProperty('run');
    expect(changeLanguage?.keywords).toEqual(expect.arrayContaining(['change language', 'language', 'locale']));
    expect(changeLanguage?.canRun()).toBe(true);

    const changeTheme = setup.snapshot().find((command) => command.id === 'action:changeTheme');
    expect(changeTheme).toMatchObject({
      id: 'action:changeTheme',
      title: 'Change theme',
      kind: 'action',
      current: false,
      followUp: 'themePicker',
    });
    expect(changeTheme).not.toHaveProperty('run');
    expect(changeTheme?.keywords).toEqual(expect.arrayContaining(['change theme', 'theme', 'appearance', 'dark mode']));
    expect(changeTheme?.canRun()).toBe(true);

    locales = [];
    expect(changeLanguage?.canRun()).toBe(false);
    expect(changeTheme?.canRun()).toBe(true);

    setup.setLocaleService(undefined);
    expect(setup.snapshot().map((command) => command.id)).not.toContain('action:changeLanguage');
    setup.setTheme(undefined);
    expect(setup.snapshot().map((command) => command.id)).not.toContain('action:changeTheme');
    expect(changeLanguage?.canRun()).toBe(false);
    expect(changeTheme?.canRun()).toBe(false);
    expect(setLocale).not.toHaveBeenCalled();
    expect(setTheme).not.toHaveBeenCalled();
  });

  test('adds right-sidebar tab actions for live providers and on-screen sessions', () => {
    let sessionId: string | undefined = 'session-1';
    const mountedListeners = new Set<() => void>();
    const mounted = {
      getSnapshot: () => sessionId,
      subscribe: (listener: () => void) => {
        mountedListeners.add(listener);
        return () => {
          mountedListeners.delete(listener);
        };
      },
    };
    const notifyMounted = (): void => {
      for (const listener of [...mountedListeners]) listener();
    };
    const kinds = new Set(['files', 'browser', 'terminal']);
    const tabListeners = new Set<() => void>();
    const notifyTabs = (): void => {
      for (const listener of [...tabListeners]) listener();
    };
    const tabs: SidebarRightTabsService = {
      get: (kind) => (kinds.has(kind) ? { kind } : undefined),
      subscribe: (listener) => {
        tabListeners.add(listener);
        return () => {
          tabListeners.delete(listener);
        };
      },
    };
    const target = { sessionId: 'session-1', paneId: 'pane-1', host: 'dock' };
    const commandTarget = vi.fn((): typeof target | undefined => target);
    const openTabFromTarget = vi.fn();
    const service: SidebarRightService = {
      mounted,
      toggleExpanded: vi.fn(),
      commandTarget,
      openTabFromTarget,
    };
    const setup = createRegistry({ panels: [] });
    const detach = setup.registry.attachSidebarRight(service, tabs);
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:toggleLeftSidebar',
      'action:toggleRightSidebar',
      'action:workspaceFiles',
      'action:browser',
      'action:newTerminal',
    ]);
    const tabActions = [
      ['action:workspaceFiles', 'files', 'Workspace files', 'workspace.files'],
      ['action:browser', 'browser', 'Browser', 'browser.new'],
      ['action:newTerminal', 'terminal', 'New terminal', 'terminal.new'],
    ] as const;
    for (const [id, kind, title, shortcutId] of tabActions) {
      const action = setup.snapshot().find((command) => command.id === id);
      expect(action).toMatchObject({ title, shortcutId, kind: 'action', current: false });
      expect(action?.canRun()).toBe(true);
      action?.run?.();
      expect(openTabFromTarget).toHaveBeenLastCalledWith(kind, target);
    }
    expect(openTabFromTarget).toHaveBeenCalledTimes(3);
    expect(commandTarget).toHaveBeenCalledTimes(3);

    const browserAction = setup.snapshot().find((command) => command.id === 'action:browser');
    kinds.delete('browser');
    notifyTabs();
    expect(setup.snapshot().map((command) => command.id)).not.toContain('action:browser');
    expect(browserAction?.canRun()).toBe(false);
    browserAction?.run?.();
    expect(openTabFromTarget).toHaveBeenCalledTimes(3);

    commandTarget.mockReturnValueOnce(undefined);
    setup
      .snapshot()
      .find((command) => command.id === 'action:workspaceFiles')
      ?.run?.();
    expect(openTabFromTarget).toHaveBeenCalledTimes(3);
    openTabFromTarget.mockImplementationOnce(() => {
      throw new Error('provider disappeared');
    });
    expect(() => {
      setup
        .snapshot()
        .find((command) => command.id === 'action:workspaceFiles')
        ?.run?.();
    }).not.toThrow();

    sessionId = undefined;
    notifyMounted();
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);

    sessionId = 'session-2';
    notifyMounted();
    kinds.add('browser');
    notifyTabs();
    expect(setup.snapshot().map((command) => command.id)).toContain('action:browser');
    detach();
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
  });

  test('uses the built-in Workspace files command for navigator focus and falls back to public page opening', () => {
    const target = { sessionId: 'session-1', paneId: 'pane-1', host: 'dock' };
    const commandTarget = vi.fn(() => target);
    const openTabFromTarget = vi.fn();
    const invokeShortcut = vi.fn(() => true);
    const service: SidebarRightService = {
      mounted: { getSnapshot: () => 'session-1', subscribe: () => () => {} },
      toggleExpanded: vi.fn(),
      commandTarget,
      openTabFromTarget,
    };
    const tabs: SidebarRightTabsService = {
      get: (kind) => (kind === 'files' ? { kind } : undefined),
      subscribe: () => () => {},
    };
    const setup = createRegistry({
      panels: [],
      shortcutIds: ['workspace.files'],
      invokeShortcut,
    });
    setup.registry.attachSidebarRight(service, tabs);
    const files = setup.snapshot().find((command) => command.id === 'action:workspaceFiles');
    files?.run?.();
    expect(invokeShortcut).toHaveBeenCalledWith('workspace.files');
    expect(openTabFromTarget).not.toHaveBeenCalled();

    invokeShortcut.mockReturnValueOnce(false);
    files?.run?.();
    expect(openTabFromTarget).toHaveBeenCalledWith('files', target);
    expect(commandTarget).toHaveBeenCalledTimes(2);
  });
});

describe('command search ranking', () => {
  const commands = [
    makeCommand({
      id: 'goto:panel:plugins',
      title: 'Go to Plugins',
      keywords: ['plugins', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:panel:git-history',
      title: 'Go to Git History',
      keywords: ['git-history', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:panel:schedules',
      title: 'Go to Automation tasks',
      keywords: ['schedules', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:settings',
      title: 'Go to Settings',
      keywords: ['settings', 'preferences', 'go to', 'goto'],
    }),
  ];

  test('shows all commands for an empty query and filters by title and keywords', () => {
    expect(filterCommands(commands, '')).toBe(commands);
    expect(filterCommands(commands, '  ')).toBe(commands);
    expect(filterCommands(commands, 'plugins').map((command) => command.id)).toEqual(['goto:panel:plugins']);
    expect(filterCommands(commands, 'git hist').map((command) => command.id)).toEqual(['goto:panel:git-history']);
    expect(filterCommands(commands, 'automation').map((command) => command.id)).toEqual(['goto:panel:schedules']);
    expect(filterCommands(commands, 'preferences').map((command) => command.id)).toEqual(['goto:settings']);
    expect(filterCommands(commands, 'goto settings').map((command) => command.id)).toEqual(['goto:settings']);
    expect(filterCommands(commands, 'PLUGINS').map((command) => command.id)).toEqual(['goto:panel:plugins']);
    expect(filterCommands(commands, 'zzzz')).toEqual([]);
  });

  test('rejects scattered character subsequences in displayed titles', () => {
    const actions = [
      makeCommand({ id: 'git-history', title: 'Go to Git History' }),
      makeCommand({ id: 'github', title: 'Go to GitHub' }),
      makeCommand({ id: 'automation', title: 'Go to Automation tasks' }),
      makeCommand({ id: 'toggle-right', title: 'Toggle right sidebar' }),
    ];
    expect(
      filterCommands(actions, 'git')
        .map((command) => command.id)
        .sort(),
    ).toEqual(['git-history', 'github']);
  });

  test('orders title matches alphabetically by displayed title and keeps registry order for ties', () => {
    const ranked = [
      makeCommand({ id: 'later', title: 'Go to MyPlugins' }),
      makeCommand({ id: 'exact', title: 'Go to Plugins' }),
      makeCommand({ id: 'also', title: 'Go to Plugins' }),
    ];
    expect(filterCommands(ranked, 'plugins').map((command) => command.id)).toEqual(['later', 'exact', 'also']);
  });

  test('orders title matches alphabetically instead of by match quality', () => {
    const ranked = [
      makeCommand({ id: 'prefix', title: 'Plugins archive' }),
      makeCommand({ id: 'word', title: 'Go to Plugins' }),
      makeCommand({ id: 'manage', title: 'Manage plugins' }),
    ];
    expect(filterCommands(ranked, 'plugins').map((command) => command.id)).toEqual(['word', 'manage', 'prefix']);
  });

  test('ranks New session ahead of the workspace picker action and matches workspace-selection keywords', () => {
    const actions = [
      makeCommand({
        id: 'action:newSession',
        title: 'New session',
        keywords: ['new session', 'new chat', 'session', 'conversation'],
        kind: 'action',
      }),
      makeCommand({
        id: 'action:newSessionInWorkspace',
        title: 'New session in workspace',
        keywords: [
          'new session',
          'new chat',
          'session',
          'conversation',
          'workspace',
          'workspaces',
          'select workspace',
          'choose workspace',
        ],
        kind: 'action',
        followUp: 'workspacePicker',
      }),
    ];
    expect(filterCommands(actions, 'new session').map((command) => command.id)).toEqual([
      'action:newSession',
      'action:newSessionInWorkspace',
    ]);
    expect(filterCommands(actions, 'workspace').map((command) => command.id)).toEqual(['action:newSessionInWorkspace']);
    expect(filterCommands(actions, 'select workspace').map((command) => command.id)).toEqual([
      'action:newSessionInWorkspace',
    ]);
    expect(filterCommands(actions, 'alpha')).toEqual([]);
  });

  test('ranks title matches ahead of keyword-only matches', () => {
    const actions = [
      makeCommand({
        id: 'action:workspaceFiles',
        title: 'Workspace files',
        keywords: ['workspace files', 'files', 'file tree', 'explorer', 'workspace', 'browse files'],
        kind: 'action',
      }),
      makeCommand({
        id: 'action:browser',
        title: 'Browser',
        keywords: ['browser', 'web', 'webpage', 'web page', 'website'],
        kind: 'action',
      }),
    ];
    expect(filterCommands(actions, 'browse').map((command) => command.id)).toEqual([
      'action:browser',
      'action:workspaceFiles',
    ]);
    expect(filterCommands(actions, 'bro').map((command) => command.id)).toEqual([
      'action:browser',
      'action:workspaceFiles',
    ]);
    expect(filterCommands(actions, 'explorer').map((command) => command.id)).toEqual(['action:workspaceFiles']);
  });

  test('requires the whole query in one field instead of combining title and keyword matches', () => {
    const actions = [
      makeCommand({
        id: 'label-only',
        title: 'Open hotkeys',
        kind: 'action',
      }),
      makeCommand({
        id: 'action:openKeyboardShortcuts',
        title: 'Open keyboard shortcuts',
        keywords: ['keyboard shortcuts', 'shortcuts', 'keybindings', 'hotkeys', 'keys'],
        kind: 'action',
      }),
      makeCommand({
        id: 'keyword-only',
        title: 'Toolkit',
        keywords: ['open hotkeys'],
        kind: 'action',
      }),
    ];
    expect(filterCommands(actions, 'open hotkeys').map((command) => command.id)).toEqual([
      'label-only',
      'keyword-only',
    ]);
    expect(searchCommands(actions, 'open hotkeys').map(({ command, group }) => ({ id: command.id, group }))).toEqual([
      { id: 'label-only', group: 'other' },
      { id: 'keyword-only', group: 'similar' },
    ]);
    expect(
      searchCommands(actions, 'open hotkeys', ['keyword-only']).map(({ command, group }) => ({
        id: command.id,
        group,
      })),
    ).toEqual([
      { id: 'label-only', group: 'other' },
      { id: 'keyword-only', group: 'similar' },
    ]);
  });

  test('matches query characters in order and does not combine title with keywords', () => {
    const actions = [
      makeCommand({ id: 'add-workspace', title: 'Add workspace', kind: 'action' }),
      makeCommand({ id: 'new-terminal', title: 'New terminal', kind: 'action' }),
      makeCommand({
        id: 'change-theme',
        title: 'Change theme',
        keywords: ['appearance', 'switch theme'],
        kind: 'action',
      }),
    ];
    expect(filterCommands(actions, 'a w').map((command) => command.id)).toEqual(['add-workspace']);
  });

  test('keeps title matches ahead of keyword-only matches even when keyword text matches more closely', () => {
    const actions = [
      makeCommand({
        id: 'keyword-exact',
        title: 'Toolbox',
        keywords: ['xyz'],
        kind: 'action',
      }),
      makeCommand({
        id: 'title-prefix',
        title: 'Xyz archive',
        kind: 'action',
      }),
    ];
    expect(filterCommands(actions, 'xyz').map((command) => command.id)).toEqual(['title-prefix', 'keyword-exact']);
    expect(searchCommands(actions, 'xyz').map(({ command, group }) => ({ id: command.id, group }))).toEqual([
      { id: 'title-prefix', group: 'other' },
      { id: 'keyword-exact', group: 'similar' },
    ]);
  });
});

describe('recently used command ordering', () => {
  const commands = [
    makeCommand({
      id: 'goto:panel:plugins',
      title: 'Go to Plugins',
      keywords: ['plugins', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:panel:git-history',
      title: 'Go to Git History',
      keywords: ['git-history', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:panel:schedules',
      title: 'Go to Automation tasks',
      keywords: ['schedules', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:settings',
      title: 'Go to Settings',
      keywords: ['settings', 'preferences', 'go to', 'goto'],
    }),
  ];

  test('puts available recent commands first for an empty query and orders the rest alphabetically', () => {
    const results = searchCommands(commands, '', ['goto:settings', 'missing', 'goto:settings', 'goto:panel:plugins']);
    expect(results.map(({ command }) => command.id)).toEqual([
      'goto:settings',
      'goto:panel:plugins',
      'goto:panel:schedules',
      'goto:panel:git-history',
    ]);
    expect(results.map(({ group }) => group)).toEqual(['recent', 'recent', 'other', 'other']);
    expect(filterCommands(commands, '', ['goto:settings', 'goto:panel:plugins']).map(({ id }) => id)).toEqual([
      'goto:settings',
      'goto:panel:plugins',
      'goto:panel:schedules',
      'goto:panel:git-history',
    ]);
    expect(filterCommands(commands, '')).toBe(commands);
  });

  test('leads with recent title matches and keeps recent keyword-only matches in Similar', () => {
    const keywordOnly = makeCommand({
      id: 'keyword-only',
      title: 'Toolbox',
      keywords: ['xyz'],
      kind: 'action',
    });
    const titleMatch = makeCommand({
      id: 'title-match',
      title: 'Xyz archive',
      kind: 'action',
    });
    const candidates = [titleMatch, keywordOnly];
    expect(
      searchCommands(candidates, 'xyz', ['keyword-only']).map(({ command, group }) => ({ id: command.id, group })),
    ).toEqual([
      { id: 'title-match', group: 'other' },
      { id: 'keyword-only', group: 'similar' },
    ]);
    expect(
      searchCommands(candidates, 'xyz', ['title-match']).map(({ command, group }) => ({ id: command.id, group })),
    ).toEqual([
      { id: 'title-match', group: 'recent' },
      { id: 'keyword-only', group: 'similar' },
    ]);
    expect(searchCommands(candidates, 'xyz').map(({ command, group }) => ({ id: command.id, group }))).toEqual([
      { id: 'title-match', group: 'other' },
      { id: 'keyword-only', group: 'similar' },
    ]);
    expect(filterCommands(candidates, 'xyz').map(({ id }) => id)).toEqual(['title-match', 'keyword-only']);
    expect(filterCommands(candidates, 'xyz', ['keyword-only']).map(({ id }) => id)).toEqual([
      'title-match',
      'keyword-only',
    ]);

    const settingsOnly = searchCommands(commands, 'settings', ['goto:panel:plugins', 'goto:settings']);
    expect(settingsOnly.map(({ command, group }) => ({ id: command.id, group }))).toEqual([
      { id: 'goto:settings', group: 'recent' },
    ]);
  });

  test('keeps recent keyword-only matches in Similar in alphabetical order', () => {
    const recentKeyword = makeCommand({
      id: 'change-theme',
      title: 'Change theme',
      keywords: ['light mode'],
      kind: 'action',
    });
    const alphaKeyword = makeCommand({
      id: 'alpha',
      title: 'Alpha',
      keywords: ['light mode'],
      kind: 'action',
    });
    const recentTitle = makeCommand({ id: 'git-history', title: 'Go to Git History' });
    expect(
      searchCommands([recentKeyword, alphaKeyword, recentTitle], 'gh', ['change-theme', 'git-history']).map(
        ({ command, group }) => ({ id: command.id, group }),
      ),
    ).toEqual([
      { id: 'git-history', group: 'recent' },
      { id: 'alpha', group: 'similar' },
      { id: 'change-theme', group: 'similar' },
    ]);
  });

  test('orders multiple matching recent commands by recency before alphabetically ordered matches', () => {
    const results = searchCommands(commands, 'go', ['goto:panel:schedules', 'goto:panel:plugins']);
    expect(results.map(({ command, group }) => ({ id: command.id, group }))).toEqual([
      { id: 'goto:panel:schedules', group: 'recent' },
      { id: 'goto:panel:plugins', group: 'recent' },
      { id: 'goto:panel:git-history', group: 'other' },
      { id: 'goto:settings', group: 'other' },
    ]);
  });

  test('groups direct-name matches before keyword-only similar commands', () => {
    const similar = makeCommand({
      id: 'similar',
      title: 'Toolbox',
      keywords: ['git log'],
      kind: 'action',
    });
    const direct = makeCommand({
      id: 'direct',
      title: 'Git log',
      kind: 'action',
    });
    const actions = [similar, direct];
    expect(searchCommands(actions, 'git log').map(({ command, group }) => ({ id: command.id, group }))).toEqual([
      { id: 'direct', group: 'other' },
      { id: 'similar', group: 'similar' },
    ]);
    expect(searchCommands([similar], 'git log').map(({ group }) => group)).toEqual(['similar']);
    expect(searchCommands(actions, '').map(({ group }) => group)).toEqual(['other', 'other']);
  });
});
