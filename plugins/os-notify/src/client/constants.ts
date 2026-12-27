import type { NotificationConfig, ToggleDefinition } from './types.js';

export const NS = 'os-notify';
export const ROUTE = '/api/dsh-plugin-os-notify/config';
/** The Host route a Desktop notification click calls to bring the window forward. */
export const FOCUS_ROUTE = '/api/dsh-plugin-os-notify/focus-window';
/** The dsh slot that shows a bundle's own settings on its Plugins page. */
export const SETTINGS_SLOT = 'plugins.bundle.config';
/** This plugin's bundle key in the settings slot. */
export const BUNDLE_NAME = '@dshai/os-notify';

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
