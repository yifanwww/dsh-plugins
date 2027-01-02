/** Palette-owned actions over shortcuts, sessions, workspaces, locale, theme and layout. */
import type { CommandRegistryOptions, FontRole, PaletteCommand, ThemeService } from './command-contracts.js';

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

export function buildActionCommands(options: CommandRegistryOptions): PaletteCommand[] {
  const t = options.t;
  const commands: PaletteCommand[] = [];

  if (options.hasShortcut?.('shortcuts.open') === true) {
    commands.push({
      id: 'action:openKeyboardShortcuts',
      shortcutId: 'shortcuts.open',
      title: t('openKeyboardShortcuts'),
      target: t('openKeyboardShortcuts'),
      keywords: ['keyboard shortcuts', 'shortcuts', 'keybindings', 'hotkeys', 'keys'],
      kind: 'action',
      current: false,
      canRun: () => options.hasShortcut?.('shortcuts.open') === true,
      run: () => {
        if (options.hasShortcut?.('shortcuts.open') !== true) return;
        try {
          options.invokeShortcut?.('shortcuts.open');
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
        options.newSession();
      } catch {
        // The workspace navigation service can disappear between activation and run.
      }
    },
  });

  const hasWorkspaces = (): boolean => options.readWorkspaces().some((workspace) => workspace.workspaceId !== '');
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

  if (options.canAddWorkspace()) {
    commands.push({
      id: 'action:addWorkspace',
      shortcutId: 'workspace.add',
      title: t('addWorkspace'),
      target: t('addWorkspace'),
      keywords: ['add workspace', 'open folder', 'workspace', 'project', 'folder'],
      kind: 'action',
      current: false,
      canRun: () => options.canAddWorkspace(),
      run: () => {
        if (!options.canAddWorkspace()) return;
        try {
          options.addWorkspace();
        } catch {
          // The directory flow can unload between activation and run.
        }
      },
    });
  }

  const locale = options.getLocale?.();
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
        const service = options.getLocale?.();
        return service !== undefined && service.getSnapshot().locales.length > 0;
      },
    });
  }

  const theme = options.getTheme?.();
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
      canRun: () => options.getTheme?.() !== undefined,
    });
    commands.push({
      id: 'action:increaseFontSize',
      shortcutId: 'fontSize.increase',
      title: t('increaseFontSize'),
      target: t('increaseFontSize'),
      keywords: ['font size', 'text size', 'increase font size', 'larger', 'bigger', 'zoom in', 'font', 'text'],
      kind: 'action',
      current: false,
      canRun: () => options.getTheme?.() !== undefined,
      run: () => {
        const service = options.getTheme?.();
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
      canRun: () => options.getTheme?.() !== undefined,
      run: () => {
        const service = options.getTheme?.();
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
      canRun: () => options.getTheme?.() !== undefined,
      run: () => {
        const service = options.getTheme?.();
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
        options.toggleLeftSidebar();
      } catch {
        // The layout service can disappear between activation and run.
      }
    },
  });

  return commands;
}
