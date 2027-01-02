/**
 * Browser half of @dshai/command-palette.
 *
 * Registers two palette shortcuts, its locale dictionaries, a private command
 * registry and one root-scoped overlay. Session search, Go to navigation and
 * palette-owned actions share the overlay and input.
 */
import type { ComponentType } from 'react';
import { CommandHistory } from './command-history.js';
import { CommandRegistry } from './command-registry.js';
import type {
  SettingsNavigationService,
  SidebarPanelRegistration,
  SidebarRightService,
  SidebarRightTabsService,
  ThemeService,
  WorkspacesService,
} from './command-contracts.js';
import {
  CommandPaletteOverlay,
  type CommandPaletteOverlayInjected,
  type CommandPaletteOverlayProps,
} from './CommandPaletteOverlay.js';
import { en, NS, zh, type PaletteMessageKey, type PaletteTranslate } from './messages.js';
import { PaletteController, type PaletteMode } from './palette-controller.js';
import type { LocaleChoiceSource, ThemeChoiceSource } from './preference-picker.js';
import type { ObservableSnapshot, SessionSearchClient, ShortcutCatalogEntry } from './types.js';
import { WorkspaceAddController } from './workspace-add.js';

interface ShortcutResolution {
  readonly status: 'handled' | 'blocked' | 'pass';
  readonly run?: () => void;
  readonly reason?: string;
}

interface ShortcutCommand {
  readonly id: string;
  readonly label: () => string;
  readonly aliases: readonly string[];
  readonly defaults: Readonly<
    Record<string, Readonly<{ readonly code: string; readonly modifiers: readonly string[] }>>
  >;
  readonly regions: readonly string[];
  readonly modals: readonly string[];
  resolve(context: { readonly modal: string | null }): ShortcutResolution;
}

interface SlotRegistrationOptions {
  readonly name: 'shell.overlay';
  readonly id: string;
  readonly order?: number;
  readonly locale?: string;
  readonly inject: () => CommandPaletteOverlayInjected;
}

interface SlotEntryOptions {
  readonly id?: string;
  readonly order?: number;
  readonly label?: string | (() => string);
}

interface SlotEntry {
  readonly options: SlotEntryOptions;
}

interface LayoutService {
  selectPanel(panelId: string | null): void;
  toggleSidebar(): void;
  readonly panelInfo: ObservableSnapshot<{ readonly activePanelId: string | null }>;
}

interface SidebarRightScope {
  readonly sidebarRight: SidebarRightService;
  readonly sidebarRightTabs: SidebarRightTabsService;
  effect(effect: () => void | (() => void), label: string): void;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label: string): void;
  on(name: 'theme/change', listener: () => void): () => void;
  get(name: 'settingsNavigation'): SettingsNavigationService | undefined;
  get(name: 'workspaces'): WorkspacesService | undefined;
  get(name: 'theme'): ThemeService | undefined;
  inject(
    dependencies: readonly ['sidebarRight', 'sidebarRightTabs'],
    callback: (scope: SidebarRightScope) => void,
  ): void;
  slots: {
    entries(key: 'workspace.picker.directoryFlow'): readonly unknown[];
    entriesOfSlot(key: 'sidebar.panellist'): readonly SlotEntry[];
    subscribe(key: 'sidebar.panellist' | 'workspace.picker.directoryFlow', listener: () => void): () => void;
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<CommandPaletteOverlayProps>): () => void;
  };
  locale: {
    register(
      namespace: string,
      dictionaries: { en: Record<PaletteMessageKey, string>; zh: Record<PaletteMessageKey, string> },
    ): () => void;
    bind(namespace: string): PaletteTranslate;
    subscribe(listener: () => void): () => void;
    getSnapshot(): LocaleChoiceSource;
    setLocale(id: string): void;
  };
  shortcuts: {
    readonly catalog: ObservableSnapshot<readonly ShortcutCatalogEntry[]>;
    readonly fixedCatalog: ObservableSnapshot<readonly ShortcutCatalogEntry[]>;
    register(command: ShortcutCommand): () => void;
  };
  sessions: SessionSearchClient;
  uiWorkspace: {
    openSession(sessionId: string): void;
    startSession(workspaceId?: string, options?: { readonly clearPreviousDraft?: boolean }): void;
  };
  layout: LayoutService;
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'shortcuts', 'sessions', 'uiWorkspace', 'layout'];

interface ShortcutInvocationContext {
  readonly source: 'menu';
  readonly region: 'page';
  readonly modal: null;
  readonly target: null;
}

interface ShortcutRegistryAccess {
  invoke?(id: string, context: ShortcutInvocationContext): void;
}

/**
 * DSH 0.4 publishes the shortcut catalog but no public command execution API.
 * The shipped shortcut service keeps its command registry on `registry`;
 * invoke only catalogued commands through that guarded hook so the palette
 * opens the real shortcut reference instead of synthesizing a key event.
 */
function invokeShortcutCommand(ctx: ClientContext, id: string): boolean {
  if (!ctx.shortcuts.catalog.getSnapshot().some((entry) => entry.id === id)) return false;
  const registry = (ctx.shortcuts as unknown as { readonly registry?: ShortcutRegistryAccess }).registry;
  if (registry !== undefined && typeof registry.invoke === 'function') {
    try {
      registry.invoke(id, { source: 'menu', region: 'page', modal: null, target: null });
      return true;
    } catch {
      // Fall through to the shortcut reference's Settings entry when the bridge disappears.
    }
  }
  if (id !== 'shortcuts.open') return false;
  const navigation = ctx.get('settingsNavigation');
  if (navigation === undefined) return false;
  try {
    navigation.open({ section: 'general' });
    return true;
  } catch {
    return false;
  }
}

export function apply(ctx: ClientContext): void {
  const palette = new PaletteController();
  const recentCommands = new CommandHistory();
  const t = ctx.locale.bind(NS);
  const sessions = ctx.sessions;
  const uiWorkspace = ctx.uiWorkspace;

  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'command-palette: dictionaries');
  ctx.effect(
    () => () => {
      palette.dispose();
    },
    'command-palette: controller',
  );

  const workspaceAdd = new WorkspaceAddController({
    createWorkspace: async (path) => {
      const workspaces = ctx.get('workspaces');
      if (workspaces === undefined) throw new Error(t('workspaceServiceUnavailable'));
      return workspaces.create({ path });
    },
    startSession: (workspaceId) => {
      ctx.uiWorkspace.startSession(workspaceId, { clearPreviousDraft: false });
    },
  });
  ctx.effect(
    () => () => {
      workspaceAdd.dispose();
    },
    'command-palette: workspace add',
  );

  const commands = new CommandRegistry({
    t,
    readPanels: (): readonly SidebarPanelRegistration[] =>
      ctx.slots.entriesOfSlot('sidebar.panellist').map(({ options }) => ({
        id: options.id,
        order: options.order,
        label: options.label,
      })),
    subscribePanels: (listener) => ctx.slots.subscribe('sidebar.panellist', listener),
    readActivePanelId: () => ctx.layout.panelInfo.getSnapshot().activePanelId,
    subscribeActivePanel: (listener) => ctx.layout.panelInfo.subscribe(listener),
    subscribeLocale: (listener) => ctx.locale.subscribe(listener),
    subscribeDirectoryFlow: (listener) => ctx.slots.subscribe('workspace.picker.directoryFlow', listener),
    getSettingsNavigation: () => ctx.get('settingsNavigation'),
    selectPanel: (panelId) => {
      ctx.layout.selectPanel(panelId);
    },
    newSession: () => {
      ctx.uiWorkspace.startSession();
    },
    readWorkspaces: () => {
      const workspaces = ctx.get('workspaces');
      return workspaces?.list.getSnapshot().items ?? [];
    },
    subscribeWorkspaces: (listener) => {
      const workspaces = ctx.get('workspaces');
      return workspaces?.list.subscribe(listener) ?? (() => {});
    },
    addWorkspace: () => {
      workspaceAdd.request();
    },
    toggleLeftSidebar: () => {
      ctx.layout.toggleSidebar();
    },
    canAddWorkspace: () =>
      ctx.get('workspaces') !== undefined && ctx.slots.entries('workspace.picker.directoryFlow').length > 0,
    getLocale: () => ctx.locale,
    getTheme: () => ctx.get('theme'),
    hasShortcut: (id) => ctx.shortcuts.catalog.getSnapshot().some((entry) => entry.id === id),
    subscribeShortcuts: (listener) => ctx.shortcuts.catalog.subscribe(listener),
    invokeShortcut: (id) => invokeShortcutCommand(ctx, id),
  });
  ctx.effect(() => commands.connect(), 'command-palette: command registry');
  ctx.inject(['sidebarRight', 'sidebarRightTabs'], (scope) => {
    scope.effect(
      () => commands.attachSidebarRight(scope.sidebarRight, scope.sidebarRightTabs),
      'command-palette: right sidebar actions',
    );
  });

  const registerShortcut = (
    mode: PaletteMode,
    definition: Pick<ShortcutCommand, 'id' | 'label' | 'aliases' | 'defaults'>,
  ): (() => void) =>
    ctx.shortcuts.register({
      ...definition,
      regions: ['page', 'editable'],
      modals: ['commandPalette'],
      resolve: (context) => {
        if (palette.getSnapshot().open) {
          return {
            status: 'handled',
            run: () => {
              if (palette.getSnapshot().mode === mode) palette.close();
              else palette.switchMode(mode);
            },
          };
        }
        if (context.modal !== null) {
          return { status: 'blocked', reason: t('blockedDialog') };
        }
        return {
          status: 'handled',
          run: () => {
            palette.open(mode);
          },
        };
      },
    });

  ctx.effect(
    () =>
      registerShortcut('sessions', {
        id: 'palette.searchSessions',
        label: () => t('sessionSearchOpen'),
        aliases: ['command palette', 'session search', 'quick open'],
        defaults: {
          'desktop:macos': { code: 'KeyK', modifiers: ['primary', 'shift'] },
          'desktop:windows': { code: 'KeyK', modifiers: ['primary', 'shift'] },
          'desktop:linux': { code: 'KeyK', modifiers: ['primary', 'shift'] },
        },
      }),
    'command-palette: session shortcut',
  );

  ctx.effect(
    () =>
      registerShortcut('commands', {
        id: 'palette.searchCommands',
        label: () => t('commandSearchOpen'),
        aliases: ['command palette', 'command search', 'quick commands', 'go to'],
        defaults: {
          'desktop:macos': { code: 'KeyP', modifiers: ['primary', 'shift'] },
          'desktop:windows': { code: 'KeyP', modifiers: ['primary', 'shift'] },
          'desktop:linux': { code: 'KeyP', modifiers: ['primary', 'shift'] },
        },
      }),
    'command-palette: command shortcut',
  );

  const locales: ObservableSnapshot<LocaleChoiceSource> = {
    getSnapshot: () => ctx.locale.getSnapshot(),
    subscribe: (listener) => ctx.locale.subscribe(listener),
  };
  const themes: ObservableSnapshot<ThemeChoiceSource | undefined> = {
    getSnapshot: () => ctx.get('theme')?.getTheme(),
    subscribe: (listener) => ctx.on('theme/change', listener),
  };

  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      {
        name: 'shell.overlay',
        id: 'command-palette',
        order: 20,
        locale: NS,
        inject: () => ({
          palette,
          sessions,
          commands,
          recentCommands,
          shortcuts: ctx.shortcuts.catalog,
          fixedShortcuts: ctx.shortcuts.fixedCatalog,
          locales,
          themes,
          workspaceAdd,
          openSession: (sessionId) => {
            uiWorkspace.openSession(sessionId);
          },
          startSession: (workspaceId) => {
            uiWorkspace.startSession(workspaceId);
          },
          setLocale: (id) => {
            ctx.locale.setLocale(id);
          },
          setTheme: (id) => {
            ctx.get('theme')?.setTheme(id);
          },
        }),
      },
      CommandPaletteOverlay,
    ),
  );
}
