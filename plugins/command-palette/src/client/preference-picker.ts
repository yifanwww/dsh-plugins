/**
 * Language and theme choices for the palette's follow-up picker steps.
 * Choices follow the live locale and theme snapshots, keep DSH's labels for
 * built-in preferences, and filter locally without contacting the Host.
 */
import type { PaletteTranslate } from './messages.js';
import { bestQueryTier, queryTokens } from './query-match.js';

export interface LocaleChoiceSource {
  readonly active: string;
  readonly locales: readonly {
    readonly id: string;
    readonly label: string;
    readonly fallback?: string;
  }[];
}

export interface ThemeChoiceSource {
  readonly preference: string;
  readonly themes: readonly {
    readonly id: string;
    readonly colorScheme?: 'light' | 'dark';
  }[];
}

export interface PreferencePickerChoice {
  readonly id: string;
  readonly label: string;
  readonly active: boolean;
}

/** Build localized language choices in the live locale service's display order. */
export function buildLanguagePickerChoices(snapshot: LocaleChoiceSource): readonly PreferencePickerChoice[] {
  const choices: PreferencePickerChoice[] = [];
  const seen = new Set<string>();
  for (const locale of snapshot.locales) {
    if (locale.id === '' || seen.has(locale.id)) continue;
    seen.add(locale.id);
    choices.push({
      id: locale.id,
      label: locale.label.trim() === '' ? locale.id : locale.label,
      active: locale.id === snapshot.active,
    });
  }
  return choices;
}

function themeLabel(id: string, t: PaletteTranslate): string {
  if (id === 'light') return t('themeLight');
  if (id === 'dark') return t('themeDark');
  if (id === 'system') return t('themeSystem');
  return id;
}

/**
 * Build theme choices from registered themes plus the `system` preference.
 * Built-in appearance choices lead in DSH Settings order, followed by any
 * custom themes registered with the live theme service.
 */
export function buildThemePickerChoices(
  snapshot: ThemeChoiceSource,
  t: PaletteTranslate,
): readonly PreferencePickerChoice[] {
  const registered: string[] = [];
  const seen = new Set<string>();
  for (const theme of snapshot.themes) {
    if (theme.id === '' || seen.has(theme.id)) continue;
    seen.add(theme.id);
    registered.push(theme.id);
  }
  const ordered: string[] = [];
  for (const id of ['light', 'dark'] as const) {
    if (seen.has(id)) ordered.push(id);
  }
  ordered.push('system');
  for (const id of registered) {
    if (id === 'light' || id === 'dark' || id === 'system') continue;
    ordered.push(id);
  }
  return ordered.map((id) => ({
    id,
    label: themeLabel(id, t),
    active: snapshot.preference === id,
  }));
}

/** Filter and rank preference choices locally by display label and id. */
export function filterPreferencePickerChoices(
  choices: readonly PreferencePickerChoice[],
  query: string,
): readonly PreferencePickerChoice[] {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return choices;
  const matches: Array<{ choice: PreferencePickerChoice; index: number; score: number }> = [];
  choices.forEach((choice, index) => {
    const score = bestQueryTier(tokens, [choice.label, choice.id]);
    if (score === undefined) return;
    matches.push({ choice, index, score });
  });
  matches.sort((left, right) => left.score - right.score || left.index - right.index);
  return matches.map(({ choice }) => choice);
}
