/**
 * Structural contracts for palette commands and the client services they
 * compose. Command builders and the registry share these definitions without
 * importing the registry's runtime lifecycle.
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
