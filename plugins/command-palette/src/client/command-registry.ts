/**
 * Palette-private command registry. Go to commands are derived from live
 * `sidebar.panellist` registrations and the optional Settings navigation
 * service; palette-owned actions compose other public client services.
 */
import type { PaletteTranslate } from './messages.js';
import type { LocaleChoiceSource, ThemeChoiceSource } from './preference-picker.js';
import type { ObservableSnapshot } from './types.js';

export interface SidebarPanelRegistration {
  readonly id?: string;
  readonly order?: number;
  readonly label?: string | (() => string);
}

export interface SettingsNavigationService {
  open(target: { readonly section: string }): void;
}

export type FontRole = 'text' | 'code' | 'terminal';

export interface LocaleService extends ObservableSnapshot<LocaleChoiceSource> {
  setLocale(id: string): void;
}

export interface ThemeService {
  getTheme(): ThemeChoiceSource & { readonly fontSizes: Readonly<Record<FontRole, number>> };
  setTheme(id: string): void;
  setFontSize(role: FontRole, px: number): void;
}

export type SidebarRightTarget = unknown;

export interface SidebarRightService {
  readonly mounted: ObservableSnapshot<string | undefined>;
  toggleExpanded(): void;
  commandTarget?(): SidebarRightTarget | undefined;
  openTabFromTarget?(kind: string, target: SidebarRightTarget): void;
}

export interface SidebarRightTabsService {
  get(kind: string): unknown;
  subscribe(listener: () => void): () => void;
}

export interface WorkspaceCommandTarget {
  readonly workspaceId: string;
  readonly title: string;
  readonly path: string;
}

export interface WorkspacesService {
  readonly list: ObservableSnapshot<{ readonly items: readonly WorkspaceCommandTarget[] }>;
  create(input: { readonly path: string }): Promise<{ readonly workspaceId: string }>;
}

export interface PaletteCommandBase {
  /** Stable namespaced id, separate between generated Go to and action commands. */
  readonly id: string;
  /** Matching dsh shortcut command id, when this action has a keyboard shortcut. */
  readonly shortcutId?: string;
  readonly title: string;
  readonly target: string;
  readonly keywords: readonly string[];
  readonly kind: 'navigate' | 'action';
  readonly current: boolean;
  canRun(): boolean;
}

export interface PaletteActionCommand extends PaletteCommandBase {
  readonly followUp?: undefined;
  run(): void;
}

export type PaletteFollowUp = 'workspacePicker' | 'languagePicker' | 'themePicker';

export interface PaletteFollowUpCommand extends PaletteCommandBase {
  /** Keep the palette open and replace its content with the follow-up picker. */
  readonly followUp: PaletteFollowUp;
  readonly run?: undefined;
}

export type PaletteCommand = PaletteActionCommand | PaletteFollowUpCommand;

export interface CommandRegistryOptions {
  readonly t: PaletteTranslate;
  readonly readPanels: () => readonly SidebarPanelRegistration[];
  readonly subscribePanels: (listener: () => void) => () => void;
  readonly readActivePanelId: () => string | null;
  readonly subscribeActivePanel: (listener: () => void) => () => void;
  readonly subscribeLocale: (listener: () => void) => () => void;
  readonly subscribeDirectoryFlow: (listener: () => void) => () => void;
  readonly getSettingsNavigation: () => SettingsNavigationService | undefined;
  readonly selectPanel: (panelId: string) => void;
  readonly newSession: () => void;
  readonly readWorkspaces: () => readonly WorkspaceCommandTarget[];
  readonly subscribeWorkspaces: (listener: () => void) => () => void;
  readonly addWorkspace: () => void;
  readonly toggleLeftSidebar: () => void;
  readonly canAddWorkspace: () => boolean;
  readonly getLocale?: () => LocaleService | undefined;
  readonly getTheme?: () => ThemeService | undefined;
  readonly hasShortcut?: (id: string) => boolean;
  readonly subscribeShortcuts?: (listener: () => void) => () => void;
  readonly invokeShortcut?: (id: string) => boolean;
}

function resolvePanelLabel(panel: SidebarPanelRegistration & { readonly id: string }): string {
  const resolved = typeof panel.label === 'function' ? panel.label() : panel.label;
  return resolved !== undefined && resolved.trim() !== '' ? resolved : panel.id;
}

const FONT_ROLES: readonly FontRole[] = ['text', 'code', 'terminal'];
const FONT_SIZE_SPECS: Readonly<
  Record<FontRole, { readonly min: number; readonly max: number; readonly default: number }>
> = {
  text: { min: 10, max: 22, default: 14 },
  code: { min: 10, max: 16, default: 11 },
  terminal: { min: 10, max: 20, default: 13 },
};

function stepFontSizes(theme: ThemeService, delta: 1 | -1): void {
  const sizes = theme.getTheme().fontSizes;
  for (const role of FONT_ROLES) {
    const spec = FONT_SIZE_SPECS[role];
    const next = Math.max(spec.min, Math.min(spec.max, sizes[role] + delta));
    if (next !== sizes[role]) theme.setFontSize(role, next);
  }
}

function restoreDefaultFontSizes(theme: ThemeService): void {
  const sizes = theme.getTheme().fontSizes;
  for (const role of FONT_ROLES) {
    const next = FONT_SIZE_SPECS[role].default;
    if (next !== sizes[role]) theme.setFontSize(role, next);
  }
}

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
    const t = this.options.t;
    const activePanelId = this.options.readActivePanelId();
    const panels = this.options
      .readPanels()
      .map((panel, index) => ({ panel, index }))
      .filter(
        (entry): entry is { panel: SidebarPanelRegistration & { readonly id: string }; index: number } =>
          typeof entry.panel.id === 'string' && entry.panel.id !== '',
      )
      .sort((left, right) => (left.panel.order ?? 0) - (right.panel.order ?? 0) || left.index - right.index);

    const commands: PaletteCommand[] = [];
    const seen = new Set<string>();
    for (const { panel } of panels) {
      if (seen.has(panel.id)) continue;
      seen.add(panel.id);
      const panelId = panel.id;
      const label = resolvePanelLabel(panel);
      commands.push({
        id: `goto:panel:${panelId}`,
        title: t('goToPanel', { name: label }),
        target: label,
        keywords: [panelId, 'go to', 'goto'],
        kind: 'navigate',
        current: activePanelId === panelId,
        canRun: () => this.options.readPanels().some((registered) => registered.id === panelId),
        run: () => {
          if (!this.options.readPanels().some((registered) => registered.id === panelId)) return;
          try {
            this.options.selectPanel(panelId);
          } catch {
            // The sidebar panel can disappear between the snapshot and activation.
          }
        },
      });
    }

    const settingsNavigation = this.options.getSettingsNavigation();
    if (settingsNavigation !== undefined) {
      commands.push({
        id: 'goto:settings',
        shortcutId: 'settings.open',
        title: t('goToSettings'),
        target: t('settingsDestination'),
        keywords: ['settings', 'preferences', 'go to', 'goto'],
        kind: 'navigate',
        current: false,
        canRun: () => this.options.getSettingsNavigation() !== undefined,
        run: () => {
          const navigation = this.options.getSettingsNavigation();
          if (navigation === undefined) return;
          try {
            navigation.open({ section: 'general' });
          } catch {
            // Keep the palette usable if the optional Settings surface went away.
          }
        },
      });
    }

    if (this.options.hasShortcut?.('shortcuts.open') === true) {
      commands.push({
        id: 'action:openKeyboardShortcuts',
        shortcutId: 'shortcuts.open',
        title: t('openKeyboardShortcuts'),
        target: t('openKeyboardShortcuts'),
        keywords: ['keyboard shortcuts', 'shortcuts', 'keybindings', 'hotkeys', 'keys'],
        kind: 'action',
        current: false,
        canRun: () => this.options.hasShortcut?.('shortcuts.open') === true,
        run: () => {
          if (this.options.hasShortcut?.('shortcuts.open') !== true) return;
          try {
            this.options.invokeShortcut?.('shortcuts.open');
          } catch {
            // The shortcut reference can disappear between activation and run.
          }
        },
      });
    }

    commands.push({
      id: 'action:newSession',
      shortcutId: 'session.new',
      title: t('newSession'),
      target: t('newSession'),
      keywords: ['new session', 'new chat', 'session', 'conversation'],
      kind: 'action',
      current: false,
      canRun: () => true,
      run: () => {
        try {
          this.options.newSession();
        } catch {
          // The workspace navigation service can disappear between activation and run.
        }
      },
    });

    const hasWorkspaces = (): boolean =>
      this.options.readWorkspaces().some((workspace) => workspace.workspaceId !== '');
    if (hasWorkspaces()) {
      commands.push({
        id: 'action:newSessionInWorkspace',
        title: t('newSessionInWorkspace'),
        target: t('newSessionInWorkspace'),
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
        current: false,
        followUp: 'workspacePicker',
        canRun: hasWorkspaces,
      });
    }

    if (this.options.canAddWorkspace()) {
      commands.push({
        id: 'action:addWorkspace',
        shortcutId: 'workspace.add',
        title: t('addWorkspace'),
        target: t('addWorkspace'),
        keywords: ['add workspace', 'open folder', 'workspace', 'project', 'folder'],
        kind: 'action',
        current: false,
        canRun: () => this.options.canAddWorkspace(),
        run: () => {
          if (!this.options.canAddWorkspace()) return;
          try {
            this.options.addWorkspace();
          } catch {
            // The directory flow can unload between activation and run.
          }
        },
      });
    }

    const locale = this.options.getLocale?.();
    if (locale !== undefined) {
      commands.push({
        id: 'action:changeLanguage',
        title: t('changeLanguage'),
        target: t('changeLanguage'),
        keywords: [
          'change language',
          'switch language',
          'select language',
          'language',
          'languages',
          'locale',
          'locale settings',
        ],
        kind: 'action',
        current: false,
        followUp: 'languagePicker',
        canRun: () => {
          const service = this.options.getLocale?.();
          return service !== undefined && service.getSnapshot().locales.length > 0;
        },
      });
    }

    const theme = this.options.getTheme?.();
    if (theme !== undefined) {
      commands.push({
        id: 'action:changeTheme',
        title: t('changeTheme'),
        target: t('changeTheme'),
        keywords: [
          'change theme',
          'switch theme',
          'select theme',
          'theme',
          'themes',
          'appearance',
          'color scheme',
          'dark mode',
          'light mode',
          'system theme',
        ],
        kind: 'action',
        current: false,
        followUp: 'themePicker',
        canRun: () => this.options.getTheme?.() !== undefined,
      });
      commands.push({
        id: 'action:increaseFontSize',
        shortcutId: 'fontSize.increase',
        title: t('increaseFontSize'),
        target: t('increaseFontSize'),
        keywords: ['font size', 'text size', 'increase font size', 'larger', 'bigger', 'zoom in', 'font', 'text'],
        kind: 'action',
        current: false,
        canRun: () => this.options.getTheme?.() !== undefined,
        run: () => {
          const service = this.options.getTheme?.();
          if (service === undefined) return;
          try {
            stepFontSizes(service, 1);
          } catch {
            // The theme service can disappear between activation and run.
          }
        },
      });
      commands.push({
        id: 'action:decreaseFontSize',
        shortcutId: 'fontSize.decrease',
        title: t('decreaseFontSize'),
        target: t('decreaseFontSize'),
        keywords: ['font size', 'text size', 'decrease font size', 'smaller', 'zoom out', 'font', 'text'],
        kind: 'action',
        current: false,
        canRun: () => this.options.getTheme?.() !== undefined,
        run: () => {
          const service = this.options.getTheme?.();
          if (service === undefined) return;
          try {
            stepFontSizes(service, -1);
          } catch {
            // The theme service can disappear between activation and run.
          }
        },
      });
      commands.push({
        id: 'action:restoreDefaultFontSize',
        title: t('restoreDefaultFontSize'),
        target: t('restoreDefaultFontSize'),
        keywords: [
          'restore default font size',
          'restore to default font size',
          'restore font size',
          'reset font size',
          'default font size',
          'font size',
          'text size',
          'reset',
          'font',
          'text',
        ],
        kind: 'action',
        current: false,
        canRun: () => this.options.getTheme?.() !== undefined,
        run: () => {
          const service = this.options.getTheme?.();
          if (service === undefined) return;
          try {
            restoreDefaultFontSizes(service);
          } catch {
            // The theme service can disappear between activation and run.
          }
        },
      });
    }

    commands.push({
      id: 'action:toggleLeftSidebar',
      shortcutId: 'sidebar.left.toggle',
      title: t('toggleLeftSidebar'),
      target: t('toggleLeftSidebar'),
      keywords: ['left sidebar', 'sidebar', 'toggle left sidebar', 'navigation'],
      kind: 'action',
      current: false,
      canRun: () => true,
      run: () => {
        try {
          this.options.toggleLeftSidebar();
        } catch {
          // The layout service can disappear between activation and run.
        }
      },
    });

    const sidebarRight = this.sidebarRight;
    if (sidebarRight !== undefined && sidebarRight.mounted.getSnapshot() !== undefined) {
      commands.push({
        id: 'action:toggleRightSidebar',
        shortcutId: 'sidebar.right.toggle',
        title: t('toggleRightSidebar'),
        target: t('toggleRightSidebar'),
        keywords: ['right sidebar', 'right panel', 'toggle right sidebar', 'sidebar'],
        kind: 'action',
        current: false,
        canRun: () => this.sidebarRight?.mounted.getSnapshot() !== undefined,
        run: () => {
          const service = this.sidebarRight;
          if (service === undefined || service.mounted.getSnapshot() === undefined) return;
          try {
            service.toggleExpanded();
          } catch {
            // The session surface can disappear before its store accepts the action.
          }
        },
      });
    }

    const canOpenSidebarTab = (kind: string): boolean => {
      const service = this.sidebarRight;
      const tabs = this.sidebarRightTabs;
      return (
        service !== undefined &&
        tabs !== undefined &&
        service.mounted.getSnapshot() !== undefined &&
        tabs.get(kind) !== undefined &&
        typeof service.commandTarget === 'function' &&
        typeof service.openTabFromTarget === 'function'
      );
    };
    const sidebarTabActions: readonly {
      readonly kind: string;
      readonly id: string;
      readonly shortcutId: string;
      readonly titleKey: 'workspaceFiles' | 'browser' | 'newTerminal';
      readonly keywords: readonly string[];
    }[] = [
      {
        kind: 'files',
        id: 'action:workspaceFiles',
        shortcutId: 'workspace.files',
        titleKey: 'workspaceFiles',
        keywords: ['workspace files', 'files', 'file tree', 'explorer', 'workspace', 'browse files'],
      },
      {
        kind: 'browser',
        id: 'action:browser',
        shortcutId: 'browser.new',
        titleKey: 'browser',
        keywords: ['browser', 'web', 'webpage', 'web page', 'website'],
      },
      {
        kind: 'terminal',
        id: 'action:newTerminal',
        shortcutId: 'terminal.new',
        titleKey: 'newTerminal',
        keywords: ['new terminal', 'terminal', 'shell', 'console'],
      },
    ];
    for (const action of sidebarTabActions) {
      if (!canOpenSidebarTab(action.kind)) continue;
      commands.push({
        id: action.id,
        shortcutId: action.shortcutId,
        title: t(action.titleKey),
        target: t(action.titleKey),
        keywords: action.keywords,
        kind: 'action',
        current: false,
        canRun: () => canOpenSidebarTab(action.kind),
        run: () => {
          const service = this.sidebarRight;
          if (service === undefined || !canOpenSidebarTab(action.kind)) return;
          try {
            const target = service.commandTarget?.();
            if (target === undefined) return;
            if (
              action.kind === 'files' &&
              this.options.hasShortcut?.('workspace.files') === true &&
              this.options.invokeShortcut?.('workspace.files') === true
            ) {
              return;
            }
            service.openTabFromTarget?.(action.kind, target);
          } catch {
            // The right-sidebar tab or its provider can disappear between activation and run.
          }
        },
      });
    }
    return commands;
  }
}
