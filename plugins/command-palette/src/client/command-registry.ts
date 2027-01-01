/**
 * Palette-private command registry for Go to navigation. Commands are derived
 * from live `sidebar.panellist` registrations and the optional Settings
 * navigation service, never from a hardcoded view list.
 */
import type { PaletteTranslate } from './messages.js';
import type { ObservableSnapshot } from './types.js';

export interface SidebarPanelRegistration {
  readonly id?: string;
  readonly order?: number;
  readonly label?: string | (() => string);
}

export interface SettingsNavigationService {
  open(target: { readonly section: string }): void;
}

export interface PaletteCommand {
  /** Stable namespaced id, separate from future palette action ids. */
  readonly id: string;
  readonly title: string;
  readonly target: string;
  readonly keywords: readonly string[];
  readonly kind: 'navigate';
  readonly current: boolean;
  canRun(): boolean;
  run(): void;
}

export interface CommandRegistryOptions {
  readonly t: PaletteTranslate;
  readonly readPanels: () => readonly SidebarPanelRegistration[];
  readonly subscribePanels: (listener: () => void) => () => void;
  readonly readActivePanelId: () => string | null;
  readonly subscribeActivePanel: (listener: () => void) => () => void;
  readonly subscribeLocale: (listener: () => void) => () => void;
  readonly getSettingsNavigation: () => SettingsNavigationService | undefined;
  readonly selectPanel: (panelId: string) => void;
}

function resolvePanelLabel(panel: SidebarPanelRegistration & { readonly id: string }): string {
  const resolved = typeof panel.label === 'function' ? panel.label() : panel.label;
  return resolved !== undefined && resolved.trim() !== '' ? resolved : panel.id;
}

export class CommandRegistry implements ObservableSnapshot<readonly PaletteCommand[]> {
  private readonly options: CommandRegistryOptions;
  private readonly listeners = new Set<() => void>();
  private snapshot: readonly PaletteCommand[];
  private settingsAvailable: boolean;

  constructor(options: CommandRegistryOptions) {
    this.options = options;
    this.settingsAvailable = options.getSettingsNavigation() !== undefined;
    this.snapshot = this.build();
  }

  readonly getSnapshot = (): readonly PaletteCommand[] => {
    const settingsAvailable = this.options.getSettingsNavigation() !== undefined;
    if (settingsAvailable !== this.settingsAvailable) {
      this.settingsAvailable = settingsAvailable;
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

  /** Subscribe to the live sources and return the cleanup for the plugin lifetime. */
  connect(): () => void {
    const disposers = [
      this.options.subscribePanels(this.refresh),
      this.options.subscribeActivePanel(this.refresh),
      this.options.subscribeLocale(this.refresh),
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
    return commands;
  }
}
