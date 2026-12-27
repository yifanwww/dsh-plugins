import { expect, test } from 'vitest';

import { DEFAULT_SETTINGS, normalizeSettings } from '../settings.js';
import { isThemePreset, resolveThemeName, THEME_PRESET_IDS, THEME_PRESETS } from '../theme.js';

test('defines every selectable preset with its light and dark Mermaid theme', () => {
  expect(THEME_PRESET_IDS).toEqual(['default', 'neo', 'redux', 'redux-color', 'classic', 'forest', 'neutral', 'base']);
  expect(Object.keys(THEME_PRESETS).sort()).toEqual([...THEME_PRESET_IDS].sort());
  expect(resolveThemeName('default', 'light')).toBe('default');
  expect(resolveThemeName('default', 'dark')).toBe('dark');
  expect(resolveThemeName('neo', 'light')).toBe('neo');
  expect(resolveThemeName('neo', 'dark')).toBe('neo-dark');
  expect(resolveThemeName('redux', 'light')).toBe('redux');
  expect(resolveThemeName('redux', 'dark')).toBe('redux-dark');
  expect(resolveThemeName('redux-color', 'light')).toBe('redux-color');
  expect(resolveThemeName('redux-color', 'dark')).toBe('redux-dark-color');
  expect(resolveThemeName('classic', 'light')).toBe('classic');
  expect(resolveThemeName('classic', 'dark')).toBe('classic-dark');
  expect(resolveThemeName('forest', 'light')).toBe('forest');
  expect(resolveThemeName('forest', 'dark')).toBe('forest');
  expect(resolveThemeName('neutral', 'light')).toBe('neutral');
  expect(resolveThemeName('neutral', 'dark')).toBe('neutral');
  expect(resolveThemeName('base', 'light')).toBe('base');
  expect(resolveThemeName('base', 'dark')).toBe('base');
});

test('recognizes only known theme presets', () => {
  for (const preset of THEME_PRESET_IDS) expect(isThemePreset(preset)).toBe(true);
  for (const value of [undefined, null, '', 'Dark', 'redux dark', 42, {}, []]) {
    expect(isThemePreset(value)).toBe(false);
  }
});

test('normalizes missing or invalid settings to the default preset', () => {
  expect(DEFAULT_SETTINGS).toStrictEqual({ theme: 'default' });
  expect(normalizeSettings(undefined)).toStrictEqual(DEFAULT_SETTINGS);
  expect(normalizeSettings(null)).toStrictEqual(DEFAULT_SETTINGS);
  expect(normalizeSettings('neo')).toStrictEqual(DEFAULT_SETTINGS);
  expect(normalizeSettings({ theme: 'dark' })).toStrictEqual(DEFAULT_SETTINGS);
  expect(normalizeSettings({ theme: 'redux-color' })).toStrictEqual({ theme: 'redux-color' });
  expect(normalizeSettings({ theme: 'forest', extra: true })).toStrictEqual({ theme: 'forest' });
});
