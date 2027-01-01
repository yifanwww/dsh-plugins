import { describe, expect, test, vi } from 'vitest';
import { filterCommands } from '../command-search.js';
import { CommandRegistry } from '../command-registry.js';
import type {
  SettingsNavigationService,
  SidebarPanelRegistration,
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
}) {
  let panels = [...(options.panels ?? [])];
  let workspaces = [...(options.workspaces ?? [])];
  let activePanelId = options.activePanelId ?? null;
  let settings = options.settings;
  const panelListeners = new Set<() => void>();
  const workspaceListeners = new Set<() => void>();
  const activeListeners = new Set<() => void>();
  const localeListeners = new Set<() => void>();
  const directoryFlowListeners = new Set<() => void>();
  const selectPanel = options.selectPanel ?? vi.fn<(panelId: string) => void>();
  const newSession = options.newSession ?? vi.fn<(workspaceId?: string) => void>();
  const addWorkspace = options.addWorkspace ?? vi.fn();
  const toggleLeftSidebar = options.toggleLeftSidebar ?? vi.fn();
  const canAddWorkspace = options.canAddWorkspace ?? (() => false);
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
  });
  const disconnect = registry.connect();
  return {
    registry,
    disconnect,
    selectPanel,
    newSession,
    addWorkspace,
    toggleLeftSidebar,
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
    expect(commands[5]?.target).toBe('Settings');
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
      target: 'Settings',
      current: false,
    });
    expect(settings?.canRun()).toBe(true);
    settings?.run();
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
      target: 'Toggle right sidebar',
      kind: 'action',
      current: false,
    });
    expect(action?.canRun()).toBe(true);
    action?.run();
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
    newSessionAction?.run();
    toggleLeftAction?.run();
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
    addAction?.run();
    expect(addWorkspace).toHaveBeenCalledTimes(1);

    flowAvailable = false;
    setup.notifyDirectoryFlow();
    expect(setup.snapshot().map((command) => command.id)).toEqual(['action:newSession', 'action:toggleLeftSidebar']);
  });

  test('adds New session in each live workspace and targets that workspace while New session keeps the default', () => {
    const newSession = vi.fn<(workspaceId?: string) => void>();
    const setup = createRegistry({
      panels: [],
      newSession,
      workspaces: [
        { workspaceId: 'ws-alpha', title: 'Alpha', path: '/work/alpha' },
        { workspaceId: 'ws-default', title: 'default-workspace', path: '/home/me/default-workspace' },
        { workspaceId: 'ws-path', title: '   ', path: '/work/Project Beta/' },
        { workspaceId: 'ws-app-a', title: 'app', path: 'C:\\a\\app' },
        { workspaceId: 'ws-app-b', title: 'app', path: 'D:\\b\\app' },
        { workspaceId: 'ws-same-a', title: 'same', path: '/work/same' },
        { workspaceId: 'ws-same-b', title: 'same', path: '/work/same' },
        { workspaceId: '', title: 'Missing id', path: '/work/missing' },
        { workspaceId: 'ws-alpha', title: 'Duplicate', path: '/work/duplicate' },
      ],
    });
    const commands = setup.snapshot();
    expect(commands.map((command) => command.id)).toEqual([
      'action:newSession',
      'action:newSessionInWorkspace:ws-alpha',
      'action:newSessionInWorkspace:ws-default',
      'action:newSessionInWorkspace:ws-path',
      'action:newSessionInWorkspace:ws-app-a',
      'action:newSessionInWorkspace:ws-app-b',
      'action:newSessionInWorkspace:ws-same-a',
      'action:newSessionInWorkspace:ws-same-b',
      'action:toggleLeftSidebar',
    ]);
    expect(commands.map((command) => command.title)).toEqual([
      'New session',
      'New session in Alpha',
      'New session in Default workspace',
      'New session in Project Beta',
      'New session in app (a\\app)',
      'New session in app (b\\app)',
      'New session in same (ws-same-a)',
      'New session in same (ws-same-b)',
      'Toggle left sidebar',
    ]);

    const defaultAction = commands[0];
    const alphaAction = commands[1];
    expect(alphaAction).toMatchObject({
      title: 'New session in Alpha',
      target: 'New session in Alpha',
      kind: 'action',
      current: false,
    });
    expect(defaultAction?.shortcutId).toBe('session.new');
    expect(alphaAction?.shortcutId).toBeUndefined();
    expect(alphaAction?.keywords).toEqual(
      expect.arrayContaining(['new session', 'workspace', 'Alpha', '/work/alpha', 'ws-alpha']),
    );
    expect(defaultAction?.canRun()).toBe(true);
    expect(alphaAction?.canRun()).toBe(true);
    defaultAction?.run();
    expect(newSession).toHaveBeenLastCalledWith();
    alphaAction?.run();
    expect(newSession).toHaveBeenLastCalledWith('ws-alpha');
    expect(newSession).toHaveBeenCalledTimes(2);

    setup.setWorkspaces([{ workspaceId: 'ws-beta', title: 'Beta', path: '/work/beta' }]);
    expect(setup.snapshot().map((command) => command.id)).toEqual([
      'action:newSession',
      'action:newSessionInWorkspace:ws-beta',
      'action:toggleLeftSidebar',
    ]);
    expect(alphaAction?.canRun()).toBe(false);
    alphaAction?.run();
    expect(newSession).toHaveBeenCalledTimes(2);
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
    notes?.run();
    expect(selectPanel).not.toHaveBeenCalled();

    const throwing = createRegistry({
      panels: [{ id: 'plugins', order: 0, label: 'Plugins' }],
      selectPanel: () => {
        throw new Error('panel disappeared');
      },
    });
    const command = throwing.snapshot()[0];
    expect(() => {
      command?.run();
    }).not.toThrow();
  });
});

describe('command search ranking', () => {
  const commands = [
    makeCommand({
      id: 'goto:panel:plugins',
      title: 'Go to Plugins',
      target: 'Plugins',
      keywords: ['plugins', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:panel:git-history',
      title: 'Go to Git History',
      target: 'Git History',
      keywords: ['git-history', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:panel:schedules',
      title: 'Go to Automation tasks',
      target: 'Automation tasks',
      keywords: ['schedules', 'go to', 'goto'],
    }),
    makeCommand({
      id: 'goto:settings',
      title: 'Go to Settings',
      target: 'Settings',
      keywords: ['settings', 'preferences', 'go to', 'goto'],
    }),
  ];

  test('shows all commands for an empty query and filters by label, title and keywords', () => {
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

  test('ranks an exact destination ahead of a title substring and keeps order for ties', () => {
    const ranked = [
      makeCommand({ id: 'later', title: 'Go to MyPlugins', target: 'Other' }),
      makeCommand({ id: 'exact', title: 'Go to Plugins', target: 'Plugins' }),
      makeCommand({ id: 'also', title: 'Go to Plugins', target: 'Plugins' }),
    ];
    expect(filterCommands(ranked, 'plugins').map((command) => command.id)).toEqual(['exact', 'also', 'later']);
  });

  test('ranks New session ahead of workspace-targeted new sessions and matches workspace labels, paths and IDs', () => {
    const actions = [
      makeCommand({
        id: 'action:newSession',
        title: 'New session',
        target: 'New session',
        keywords: ['new session', 'new chat', 'session', 'conversation'],
        kind: 'action',
      }),
      makeCommand({
        id: 'action:newSessionInWorkspace:alpha',
        title: 'New session in Alpha',
        target: 'New session in Alpha',
        keywords: [
          'new session',
          'new chat',
          'session',
          'conversation',
          'workspace',
          'Alpha',
          '/work/alpha',
          'alpha-id',
        ],
        kind: 'action',
      }),
    ];
    expect(filterCommands(actions, 'new session').map((command) => command.id)).toEqual([
      'action:newSession',
      'action:newSessionInWorkspace:alpha',
    ]);
    expect(filterCommands(actions, 'alpha').map((command) => command.id)).toEqual([
      'action:newSessionInWorkspace:alpha',
    ]);
    expect(filterCommands(actions, 'work/alpha').map((command) => command.id)).toEqual([
      'action:newSessionInWorkspace:alpha',
    ]);
    expect(filterCommands(actions, 'alpha-id').map((command) => command.id)).toEqual([
      'action:newSessionInWorkspace:alpha',
    ]);
  });
});
