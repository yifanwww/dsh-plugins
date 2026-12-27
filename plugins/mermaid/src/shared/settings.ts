/** Mermaid plugin settings shared by the Host and browser halves. */
import { DEFAULT_THEME_PRESET, isThemePreset, type ThemePreset } from './theme.js';

export interface MermaidSettings {
  readonly theme: ThemePreset;
}

export const DEFAULT_SETTINGS: Readonly<MermaidSettings> = Object.freeze({
  theme: DEFAULT_THEME_PRESET,
});

/** Document-relative authenticated route path used by the browser. */
export const SETTINGS_PATH = 'api/dsh-plugin-mermaid/settings';

/** Root-relative route path registered by the Host. */
export const SETTINGS_ROUTE = `/${SETTINGS_PATH}`;

/**
 * Coerce a stored or loaded value into complete settings.
 * @param value - parsed JSON from storage or a response body.
 * @returns normalized settings; an unknown theme falls back to the default.
 */
export function normalizeSettings(value: unknown): MermaidSettings {
  const source: Record<string, unknown> =
    value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return { theme: isThemePreset(source.theme) ? source.theme : DEFAULT_SETTINGS.theme };
}
