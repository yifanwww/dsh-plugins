/**
 * Palette-private command registry lifecycle. It owns live subscriptions and the
 * current command snapshot; built-in command definitions live in domain builders.
 */
import { buildActionCommands } from './action-commands.js';
import type {
  CommandRegistryOptions,
  PaletteCommand,
  SidebarRightService,
  SidebarRightTabsService,
} from './command-contracts.js';
import { buildNavigationCommands } from './navigation-commands.js';
import { buildSidebarRightCommands } from './sidebar-right-commands.js';
import type { ObservableSnapshot } from './types.js';

export type {
  CommandRegistryOptions,
  FontRole,
  LocaleService,
  PaletteActionCommand,
  PaletteCommand,
  PaletteCommandBase,
  PaletteFollowUp,
  PaletteFollowUpCommand,
  SettingsNavigationService,
  SidebarPanelRegistration,
  SidebarRightService,
  SidebarRightTabsService,
  SidebarRightTarget,
  ThemeService,
  WorkspaceCommandTarget,
  WorkspacesService,
} from './command-contracts.js';

export class CommandRegistry implements ObservableSnapshot<readonly PaletteCommand[]> {
  private readonly options: CommandRegistryOptions;
  private readonly listeners = new Set<() => void>();
  private snapshot: readonly PaletteCommand[];
  private settingsAvailable: boolean;
  private localeAvailable: boolean;
  private themeAvailable: boolean;
  private sidebarRight: SidebarRightService | undefined;
  private sidebarRightTabs: SidebarRightTabsService | undefined;
  private detachSidebarRight: (() => void) | undefined;

  constructor(options: CommandRegistryOptions) {
    this.options = options;
    this.settingsAvailable = options.getSettingsNavigation() !== undefined;
    this.localeAvailable = options.getLocale?.() !== undefined;
    this.themeAvailable = options.getTheme?.() !== undefined;
    this.snapshot = this.build();
  }

  readonly getSnapshot = (): readonly PaletteCommand[] => {
    const settingsAvailable = this.options.getSettingsNavigation() !== undefined;
    const localeAvailable = this.options.getLocale?.() !== undefined;
    const themeAvailable = this.options.getTheme?.() !== undefined;
    if (
      settingsAvailable !== this.settingsAvailable ||
      localeAvailable !== this.localeAvailable ||
      themeAvailable !== this.themeAvailable
    ) {
      this.settingsAvailable = settingsAvailable;
      this.localeAvailable = localeAvailable;
      this.themeAvailable = themeAvailable;
      this.snapshot = this.build();
    }
    return this.snapshot;
  };

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Observe the optional right-sidebar service and refresh its command while it is available. */
  attachSidebarRight(service: SidebarRightService, tabs?: SidebarRightTabsService): () => void {
    this.detachSidebarRight?.();
    this.sidebarRight = service;
    this.sidebarRightTabs = tabs;
    const disposers = [
      service.mounted.subscribe(this.refresh),
      ...(tabs === undefined ? [] : [tabs.subscribe(this.refresh)]),
    ];
    let active = true;
    const detach = (): void => {
      if (!active) return;
      active = false;
      for (const dispose of disposers) dispose();
      if (this.sidebarRight !== service) return;
      this.sidebarRight = undefined;
      this.sidebarRightTabs = undefined;
      this.refresh();
    };
    this.detachSidebarRight = detach;
    this.refresh();
    return detach;
  }

  /** Subscribe to the live sources and return the cleanup for the plugin lifetime. */
  connect(): () => void {
    const disposers = [
      this.options.subscribePanels(this.refresh),
      this.options.subscribeActivePanel(this.refresh),
      this.options.subscribeLocale(this.refresh),
      this.options.subscribeDirectoryFlow(this.refresh),
      this.options.subscribeWorkspaces(this.refresh),
      ...(this.options.subscribeShortcuts === undefined ? [] : [this.options.subscribeShortcuts(this.refresh)]),
    ];
    this.refresh();
    return () => {
      for (const dispose of disposers) dispose();
    };
  }

  private readonly refresh = (): void => {
    this.snapshot = this.build();
    for (const listener of [...this.listeners]) listener();
  };

  private build(): readonly PaletteCommand[] {
    return [
      ...buildNavigationCommands(this.options),
      ...buildActionCommands(this.options),
      ...buildSidebarRightCommands(
        this.options,
        () => this.sidebarRight,
        () => this.sidebarRightTabs,
      ),
    ];
  }
}
