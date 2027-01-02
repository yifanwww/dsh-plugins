import { describe, expect, test } from 'vitest';
import { en } from '../messages.js';
import type { PaletteTranslate } from '../messages.js';
import {
  buildLanguagePickerChoices,
  buildThemePickerChoices,
  filterPreferencePickerChoices,
} from '../preference-picker.js';

const t: PaletteTranslate = (key, params = {}) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));

describe('language picker choices', () => {
  test('builds self-described choices from the live locale catalog and marks the active locale', () => {
    const choices = buildLanguagePickerChoices({
      active: 'en',
      locales: [
        { id: 'zh', label: '中文', fallback: 'en' },
        { id: 'en', label: 'English' },
        { id: 'ja', label: '日本語' },
        { id: 'en', label: 'Duplicate' },
        { id: '', label: 'Missing id' },
        { id: 'xx', label: '   ' },
      ],
    });
    expect(choices).toEqual([
      { id: 'zh', label: '中文', active: false },
      { id: 'en', label: 'English', active: true },
      { id: 'ja', label: '日本語', active: false },
      { id: 'xx', label: 'xx', active: false },
    ]);

    expect(
      buildLanguagePickerChoices({
        active: 'zh',
        locales: [{ id: 'zh', label: '中文' }],
      }),
    ).toEqual([{ id: 'zh', label: '中文', active: true }]);
  });

  test('filters and ranks languages locally by label and id', () => {
    const choices = buildLanguagePickerChoices({
      active: 'en',
      locales: [
        { id: 'zh', label: '中文' },
        { id: 'en', label: 'English' },
        { id: 'en-GB', label: 'English (UK)' },
        { id: 'ja', label: '日本語' },
      ],
    });
    expect(filterPreferencePickerChoices(choices, '')).toBe(choices);
    expect(filterPreferencePickerChoices(choices, '  ')).toBe(choices);
    expect(filterPreferencePickerChoices(choices, '中文').map((choice) => choice.id)).toEqual(['zh']);
    expect(filterPreferencePickerChoices(choices, 'zh').map((choice) => choice.id)).toEqual(['zh']);
    expect(filterPreferencePickerChoices(choices, 'english').map((choice) => choice.id)).toEqual(['en', 'en-GB']);
    expect(filterPreferencePickerChoices(choices, 'EN').map((choice) => choice.id)).toEqual(['en', 'en-GB']);
    expect(filterPreferencePickerChoices(choices, 'zzzz')).toEqual([]);
  });
});

describe('theme picker choices', () => {
  test('lists built-in appearance preferences first, then custom themes, and marks the preference', () => {
    const choices = buildThemePickerChoices(
      {
        preference: 'system',
        themes: [
          { id: 'light', colorScheme: 'light' },
          { id: 'dark', colorScheme: 'dark' },
          { id: 'solarized', colorScheme: 'dark' },
          { id: 'dark', colorScheme: 'dark' },
          { id: '', colorScheme: 'light' },
        ],
      },
      t,
    );
    expect(choices).toEqual([
      { id: 'light', label: 'Light', active: false },
      { id: 'dark', label: 'Dark', active: false },
      { id: 'system', label: 'System', active: true },
      { id: 'solarized', label: 'solarized', active: false },
    ]);

    expect(
      buildThemePickerChoices(
        {
          preference: 'solarized',
          themes: [
            { id: 'light', colorScheme: 'light' },
            { id: 'dark', colorScheme: 'dark' },
            { id: 'solarized', colorScheme: 'dark' },
          ],
        },
        t,
      ).find((choice) => choice.active),
    ).toEqual({ id: 'solarized', label: 'solarized', active: true });
  });

  test('offers System even when no registered theme is published', () => {
    expect(buildThemePickerChoices({ preference: 'light', themes: [] }, t)).toEqual([
      { id: 'system', label: 'System', active: false },
    ]);
  });

  test('filters and ranks themes locally by label and id', () => {
    const choices = buildThemePickerChoices(
      {
        preference: 'light',
        themes: [
          { id: 'light', colorScheme: 'light' },
          { id: 'dark', colorScheme: 'dark' },
          { id: 'solarized-dark', colorScheme: 'dark' },
          { id: 'midnight', colorScheme: 'dark' },
        ],
      },
      t,
    );
    expect(filterPreferencePickerChoices(choices, '')).toBe(choices);
    expect(filterPreferencePickerChoices(choices, 'dark').map((choice) => choice.id)).toEqual([
      'dark',
      'solarized-dark',
    ]);
    expect(filterPreferencePickerChoices(choices, 'system').map((choice) => choice.id)).toEqual(['system']);
    expect(filterPreferencePickerChoices(choices, 'mid').map((choice) => choice.id)).toEqual(['midnight']);
    expect(filterPreferencePickerChoices(choices, 'zzzz')).toEqual([]);
  });
});
