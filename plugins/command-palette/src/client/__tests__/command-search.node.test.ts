import { describe, expect, test, vi } from 'vitest';
import { filterCommands } from '../command-search.js';
import { CommandRegistry } from '../command-registry.js';
import type { SettingsNavigationService, SidebarPanelRegistration } from '../command-registry.js';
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
}) {
  let panels = [...(options.panels ?? [])];
  let activePanelId = options.activePanelId ?? null;
  let settings = options.settings;
  const panelListeners = new Set<() => void>();
  const activeListeners = new Set<() => void>();
  const localeListeners = new Set<() => void>();
  const selectPanel = options.selectPanel ?? vi.fn<(panelId: string) => void>();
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
    getSettingsNavigation: () => settings,
    selectPanel,
  });
  const disconnect = registry.connect();
  return {
    registry,
    disconnect,
    selectPanel,
    snapshot: () => registry.getSnapshot(),
    setPanels: (next: readonly SidebarPanelRegistration[]) => {
      panels = [...next];
      for (const listener of [...panelListeners]) listener();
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
    ]);
    expect(commands.map((command) => command.title)).toEqual([
      'Go to Plugins',
      'Go to notes',
      'Go to Automation tasks',
      'Go to GitHub',
      'Go to Git History',
      'Go to Settings',
    ]);
    expect(commands.map((command) => command.current)).toEqual([false, false, false, true, false, false]);
    expect(commands.every((command) => command.kind === 'navigate')).toBe(true);
    expect(commands[0]?.keywords).toContain('plugins');
    expect(commands.at(-1)?.target).toBe('Settings');
  });

  test('adds Settings only while settingsNavigation is available and opens its general section', () => {
    const open = vi.fn<(target: { readonly section: string }) => void>();
    const setup = createRegistry({
      panels: [{ id: 'plugins', order: 0, label: 'Plugins' }],
    });
    expect(setup.snapshot().map((command) => command.id)).toEqual(['goto:panel:plugins']);

    setup.setSettings({ open });
    const withSettings = setup.snapshot();
    const settings = withSettings.at(-1);
    expect(settings).toMatchObject({
      id: 'goto:settings',
      title: 'Go to Settings',
      target: 'Settings',
      current: false,
    });
    expect(settings?.canRun()).toBe(true);
    settings?.run();
    expect(open).toHaveBeenCalledWith({ section: 'general' });

    setup.setSettings(undefined);
    expect(setup.snapshot().map((command) => command.id)).toEqual(['goto:panel:plugins']);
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
    expect(setup.snapshot().map((command) => command.title)).toEqual(['Go to Plugins', 'Go to Notes']);

    setup.setActivePanelId('notes');
    expect(listener).toHaveBeenCalledTimes(2);
    expect(setup.snapshot().find((command) => command.id === 'goto:panel:notes')?.current).toBe(true);

    label = '笔记';
    setup.notifyLocale();
    expect(listener).toHaveBeenCalledTimes(3);
    expect(setup.snapshot().map((command) => command.title)).toEqual(['Go to Plugins', 'Go to 笔记']);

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
});
