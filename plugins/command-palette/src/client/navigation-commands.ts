/** Go to commands generated from live sidebar panels and optional Settings navigation. */
import type { CommandRegistryOptions, PaletteCommand, SidebarPanelRegistration } from './command-contracts.js';

function resolvePanelLabel(panel: SidebarPanelRegistration & { readonly id: string }): string {
  const resolved = typeof panel.label === 'function' ? panel.label() : panel.label;
  return resolved !== undefined && resolved.trim() !== '' ? resolved : panel.id;
}

export function buildNavigationCommands(options: CommandRegistryOptions): PaletteCommand[] {
  const t = options.t;
  const activePanelId = options.readActivePanelId();
  const panels = options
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
      canRun: () => options.readPanels().some((registered) => registered.id === panelId),
      run: () => {
        if (!options.readPanels().some((registered) => registered.id === panelId)) return;
        try {
          options.selectPanel(panelId);
        } catch {
          // The sidebar panel can disappear between the snapshot and activation.
        }
      },
    });
  }

  const settingsNavigation = options.getSettingsNavigation();
  if (settingsNavigation !== undefined) {
    commands.push({
      id: 'goto:settings',
      shortcutId: 'settings.open',
      title: t('goToSettings'),
      target: t('settingsDestination'),
      keywords: ['settings', 'preferences', 'go to', 'goto'],
      kind: 'navigate',
      current: false,
      canRun: () => options.getSettingsNavigation() !== undefined,
      run: () => {
        const navigation = options.getSettingsNavigation();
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
