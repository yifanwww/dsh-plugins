/**
 * Browser half of @dshai/command-palette.
 *
 * Registers two palette shortcuts, its locale dictionaries, a private command
 * registry and one root-scoped overlay. Session search, Go to navigation and
 * palette-owned actions share the overlay and input.
 */
import type { ComponentType } from 'react';
import {
  CommandRegistry,
  type SettingsNavigationService,
  type SidebarPanelRegistration,
  type SidebarRightService,
  type WorkspacesService,
} from './command-registry.js';
import {
  CommandPaletteOverlay,
  type CommandPaletteOverlayInjected,
  type CommandPaletteOverlayProps,
} from './CommandPaletteOverlay.js';
import { en, NS, zh, type PaletteMessageKey, type PaletteTranslate } from './messages.js';
import { PaletteController, type PaletteMode } from './palette-controller.js';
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
  effect(effect: () => void | (() => void), label: string): void;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label: string): void;
  get(name: 'settingsNavigation'): SettingsNavigationService | undefined;
  get(name: 'workspaces'): WorkspacesService | undefined;
  inject(dependencies: readonly ['sidebarRight'], callback: (scope: SidebarRightScope) => void): void;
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
  };
  shortcuts: {
    readonly catalog: ObservableSnapshot<readonly ShortcutCatalogEntry[]>;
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

export function apply(ctx: ClientContext): void {
  const palette = new PaletteController();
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
  });
  ctx.effect(() => commands.connect(), 'command-palette: command registry');
  ctx.inject(['sidebarRight'], (scope) => {
    scope.effect(() => commands.attachSidebarRight(scope.sidebarRight), 'command-palette: right sidebar action');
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
          shortcuts: ctx.shortcuts.catalog,
          workspaceAdd,
          openSession: (sessionId) => {
            uiWorkspace.openSession(sessionId);
          },
          startSession: (workspaceId) => {
            uiWorkspace.startSession(workspaceId);
          },
        }),
      },
      CommandPaletteOverlay,
    ),
  );
}
