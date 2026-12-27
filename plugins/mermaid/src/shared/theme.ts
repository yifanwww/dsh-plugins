/**
 * Mermaid's built-in themes grouped into the presets offered by this plugin.
 *
 * A preset follows DSH's light or dark appearance. Themes without a dark
 * companion stay on their light variant in both appearances.
 */

export type ThemePreset = 'default' | 'neo' | 'redux' | 'redux-color' | 'classic' | 'forest' | 'neutral' | 'base';

export type MermaidThemeName =
  | 'default'
  | 'dark'
  | 'redux-color'
  | 'redux'
  | 'redux-dark'
  | 'redux-dark-color'
  | 'classic'
  | 'classic-dark'
  | 'forest'
  | 'neutral'
  | 'base'
  | 'neo'
  | 'neo-dark';

export interface ThemePresetPair {
  readonly light: MermaidThemeName;
  readonly dark: MermaidThemeName;
}

/** Presets in the order shown in the settings form. */
export const THEME_PRESET_IDS = [
  'default',
  'neo',
  'redux',
  'redux-color',
  'classic',
  'forest',
  'neutral',
  'base',
] as const satisfies readonly ThemePreset[];

export const THEME_PRESETS = {
  default: { light: 'default', dark: 'dark' },
  neo: { light: 'neo', dark: 'neo-dark' },
  redux: { light: 'redux', dark: 'redux-dark' },
  'redux-color': { light: 'redux-color', dark: 'redux-dark-color' },
  classic: { light: 'classic', dark: 'classic-dark' },
  forest: { light: 'forest', dark: 'forest' },
  neutral: { light: 'neutral', dark: 'neutral' },
  base: { light: 'base', dark: 'base' },
} as const satisfies Readonly<Record<ThemePreset, ThemePresetPair>>;

export const DEFAULT_THEME_PRESET: ThemePreset = 'default';

/**
 * Check whether an untrusted value names a supported theme preset.
 * @param value - candidate value from storage or a request.
 * @returns whether the value is a theme preset.
 */
export function isThemePreset(value: unknown): value is ThemePreset {
  return typeof value === 'string' && Object.hasOwn(THEME_PRESETS, value);
}

/**
 * Resolve the Mermaid theme name for a preset and DSH appearance.
 * @param preset - selected preset; unknown runtime values fall back to the default.
 * @param colorScheme - DSH's active light or dark appearance.
 * @returns the built-in Mermaid theme name to pass to `initialize()`.
 */
export function resolveThemeName(preset: ThemePreset, colorScheme: 'light' | 'dark'): MermaidThemeName {
  const pair = THEME_PRESETS[preset] ?? THEME_PRESETS.default;
  return colorScheme === 'dark' ? pair.dark : pair.light;
}
