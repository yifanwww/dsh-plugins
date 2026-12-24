import type { Settings } from './types.js';

const SETTINGS_CHANGED_EVENT = 'dsh-plugin-git-history:settings-changed';

/** Tell an open Git History view that the settings card saved new values. */
export function announceSettings(settings: Settings): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<Settings>(SETTINGS_CHANGED_EVENT, { detail: settings }));
}

/** Listen for saved settings; returns the disposer. */
export function onSettingsChanged(listener: (settings: Settings) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event): void => {
    const detail = (event as CustomEvent<Settings>).detail;
    if (detail !== null && typeof detail === 'object') listener(detail);
  };
  window.addEventListener(SETTINGS_CHANGED_EVENT, handler);
  return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handler);
}
