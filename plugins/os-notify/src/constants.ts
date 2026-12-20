import type { NotificationConfig, ToggleDefinition } from './types';

export const NS = 'os-notify';
export const ROUTE = '/api/dsh-plugin-os-notify/config';
/** The list of cards that the Plugins settings page (`dsh-plugin-settings-plugins`) declares. */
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
