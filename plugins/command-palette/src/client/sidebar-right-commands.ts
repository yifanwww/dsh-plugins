/** Right-sidebar toggle and tab actions backed by the optional attached services. */
import type {
  CommandRegistryOptions,
  PaletteCommand,
  SidebarRightService,
  SidebarRightTabsService,
} from './command-contracts.js';

export function buildSidebarRightCommands(
  options: CommandRegistryOptions,
  getSidebarRight: () => SidebarRightService | undefined,
  getSidebarRightTabs: () => SidebarRightTabsService | undefined,
): PaletteCommand[] {
  const t = options.t;
  const commands: PaletteCommand[] = [];

  const sidebarRight = getSidebarRight();
  if (sidebarRight !== undefined && sidebarRight.mounted.getSnapshot() !== undefined) {
    commands.push({
      id: 'action:toggleRightSidebar',
      shortcutId: 'sidebar.right.toggle',
      title: t('toggleRightSidebar'),
      target: t('toggleRightSidebar'),
      keywords: ['right sidebar', 'right panel', 'toggle right sidebar', 'sidebar'],
      kind: 'action',
      current: false,
      canRun: () => getSidebarRight()?.mounted.getSnapshot() !== undefined,
      run: () => {
        const service = getSidebarRight();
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
    const service = getSidebarRight();
    const tabs = getSidebarRightTabs();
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
        const service = getSidebarRight();
        if (service === undefined || !canOpenSidebarTab(action.kind)) return;
        try {
          const target = service.commandTarget?.();
          if (target === undefined) return;
          if (
            action.kind === 'files' &&
            options.hasShortcut?.('workspace.files') === true &&
            options.invokeShortcut?.('workspace.files') === true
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
