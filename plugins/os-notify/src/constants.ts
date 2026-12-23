import type { NotificationConfig, ToggleDefinition } from './types';

export const NS = 'os-notify';
export const ROUTE = '/api/dsh-plugin-os-notify/config';
export const FOCUS_ROUTE = '/api/dsh-plugin-os-notify/focus-window';
/** The list of cards that the Plugins settings page (`@dshai/settings-plugins`) declares. */
export const CARD_SLOT = 'settings.plugins.card';

/** Mirrors the Host defaults; the engine still runs before the file loads. */
export const DEFAULT_CONFIG: Readonly<NotificationConfig> = Object.freeze({
  turnEnd: true,
  approval: true,
  whenFocused: false,
  includeSubagents: false,
  sound: true,
});

export const TOGGLES: readonly ToggleDefinition[] = [
  { key: 'turnEnd', label: 'turnEndLabel', hint: 'turnEndHint' },
  { key: 'approval', label: 'approvalLabel', hint: 'approvalHint' },
  { key: 'whenFocused', label: 'focusedLabel', hint: 'focusedHint' },
  { key: 'includeSubagents', label: 'subagentsLabel', hint: 'subagentsHint' },
  { key: 'sound', label: 'soundLabel', hint: 'soundHint' },
];
