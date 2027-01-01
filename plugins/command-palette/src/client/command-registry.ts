/**
 * Palette-private command registry. Go to commands are derived from live
 * `sidebar.panellist` registrations and the optional Settings navigation
 * service; palette-owned actions compose other public client services.
 */
import type { PaletteTranslate } from './messages.js';
import { workspaceDisplayLabel } from './session-search.js';
import type { ObservableSnapshot } from './types.js';

export interface SidebarPanelRegistration {
  readonly id?: string;
  readonly order?: number;
  readonly label?: string | (() => string);
}

export interface SettingsNavigationService {
  open(target: { readonly section: string }): void;
}

export interface SidebarRightService {
  readonly mounted: ObservableSnapshot<string | undefined>;
  toggleExpanded(): void;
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

export interface PaletteCommand {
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
  run(): void;
}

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
  readonly newSession: (workspaceId?: string) => void;
  readonly readWorkspaces: () => readonly WorkspaceCommandTarget[];
  readonly subscribeWorkspaces: (listener: () => void) => () => void;
  readonly addWorkspace: () => void;
  readonly toggleLeftSidebar: () => void;
  readonly canAddWorkspace: () => boolean;
}

function resolvePanelLabel(panel: SidebarPanelRegistration & { readonly id: string }): string {
  const resolved = typeof panel.label === 'function' ? panel.label() : panel.label;
  return resolved !== undefined && resolved.trim() !== '' ? resolved : panel.id;
}

/** Shortest trailing path segment run that tells same-titled workspaces apart, preserving separators. */
function distinguishingWorkspacePathSuffixes(
  workspaces: readonly { readonly id: string; readonly title: string; readonly path: string }[],
): ReadonlyMap<string, string> {
  const rows = workspaces.map((workspace) => ({
    ...workspace,
    parts: workspace.path.split(/([\\/])/),
  }));
  const suffix = (parts: readonly string[], count: number): string => parts.slice(-(2 * count - 1)).join('');
  const suffixes = new Map<string, string>();
  for (const row of rows) {
    const peers = rows.filter((other) => other !== row && other.title === row.title);
    if (peers.length === 0) continue;
    let count = 1;
    while (
      2 * count - 1 < row.parts.length &&
      (suffix(row.parts, count) === '' || peers.some((peer) => suffix(peer.parts, count) === suffix(row.parts, count)))
    ) {
      count += 1;
    }
    suffixes.set(row.id, suffix(row.parts, count));
  }
  return suffixes;
}

export class CommandRegistry implements ObservableSnapshot<readonly PaletteCommand[]> {
  private readonly options: CommandRegistryOptions;
  private readonly listeners = new Set<() => void>();
  private snapshot: readonly PaletteCommand[];
  private settingsAvailable: boolean;
  private sidebarRight: SidebarRightService | undefined;
  private detachSidebarRight: (() => void) | undefined;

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

  /** Observe the optional right-sidebar service and refresh its command while it is available. */
  attachSidebarRight(service: SidebarRightService): () => void {
    this.detachSidebarRight?.();
    this.sidebarRight = service;
    this.detachSidebarRight = service.mounted.subscribe(this.refresh);
    this.refresh();
    return () => {
      if (this.sidebarRight !== service) return;
      this.detachSidebarRight?.();
      this.detachSidebarRight = undefined;
      this.sidebarRight = undefined;
      this.refresh();
    };
  }

  /** Subscribe to the live sources and return the cleanup for the plugin lifetime. */
  connect(): () => void {
    const disposers = [
      this.options.subscribePanels(this.refresh),
      this.options.subscribeActivePanel(this.refresh),
      this.options.subscribeLocale(this.refresh),
      this.options.subscribeDirectoryFlow(this.refresh),
      this.options.subscribeWorkspaces(this.refresh),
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

    const workspaceTargets: WorkspaceCommandTarget[] = [];
    const seenWorkspaces = new Set<string>();
    for (const workspace of this.options.readWorkspaces()) {
      if (workspace.workspaceId === '' || seenWorkspaces.has(workspace.workspaceId)) continue;
      seenWorkspaces.add(workspace.workspaceId);
      workspaceTargets.push(workspace);
    }
    const defaultWorkspaceLabel = t('defaultWorkspace');
    const labeledWorkspaces = workspaceTargets.map((workspace) => ({
      workspace,
      label: workspaceDisplayLabel(workspace, defaultWorkspaceLabel),
    }));
    const pathSuffixes = distinguishingWorkspacePathSuffixes(
      labeledWorkspaces.map(({ workspace, label }) => ({
        id: workspace.workspaceId,
        title: label,
        path: workspace.path,
      })),
    );
    const candidates = labeledWorkspaces.map(({ workspace, label }) => {
      const suffix = pathSuffixes.get(workspace.workspaceId);
      return {
        workspace,
        label,
        displayLabel: suffix === undefined || suffix === '' ? label : `${label} (${suffix})`,
      };
    });
    const displayLabelCounts = new Map<string, number>();
    for (const { displayLabel } of candidates) {
      displayLabelCounts.set(displayLabel, (displayLabelCounts.get(displayLabel) ?? 0) + 1);
    }
    for (const { workspace, label, displayLabel: candidate } of candidates) {
      const workspaceId = workspace.workspaceId;
      const displayLabel = (displayLabelCounts.get(candidate) ?? 0) > 1 ? `${label} (${workspaceId})` : candidate;
      const title = t('newSessionInWorkspace', { workspace: displayLabel });
      commands.push({
        id: `action:newSessionInWorkspace:${workspaceId}`,
        title,
        target: title,
        keywords: [
          'new session',
          'new chat',
          'session',
          'conversation',
          'workspace',
          label,
          workspace.path,
          workspaceId,
        ],
        kind: 'action',
        current: false,
        canRun: () => this.options.readWorkspaces().some((registered) => registered.workspaceId === workspaceId),
        run: () => {
          if (!this.options.readWorkspaces().some((registered) => registered.workspaceId === workspaceId)) return;
          try {
            this.options.newSession(workspaceId);
          } catch {
            // The workspace navigation service can disappear between activation and run.
          }
        },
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
    return commands;
  }
}
