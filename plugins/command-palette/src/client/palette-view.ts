/**
 * Pure view-model rules for the palette's search and follow-up picker views.
 * The overlay owns interaction state; these helpers derive the rows, labels,
 * status text and empty-state presentation from the active view.
 */
import type { PaletteCommand, PaletteFollowUp } from './command-contracts.js';
import type { CommandSearchResult, CommandSearchResultGroup } from './command-search.js';
import type { PaletteMessageKey, PaletteTranslate } from './messages.js';
import type { PaletteMode } from './palette-controller.js';
import type { PreferencePickerChoice } from './preference-picker.js';
import type { SessionSearchState } from './search-controller.js';
import type { SessionSearchResult, SessionSearchResultSet } from './session-search.js';
import type { SessionSearchHighlightSpan } from './types.js';
import type { WorkspacePickerChoice } from './workspace-picker.js';

export type PaletteEntry =
  | { readonly key: string; readonly kind: 'session'; readonly result: SessionSearchResult }
  | {
      readonly key: string;
      readonly kind: 'command';
      readonly command: PaletteCommand;
      readonly group: CommandSearchResultGroup;
      readonly highlights: readonly SessionSearchHighlightSpan[];
    }
  | { readonly key: string; readonly kind: 'workspace'; readonly workspace: WorkspacePickerChoice }
  | {
      readonly key: string;
      readonly kind: 'preference';
      readonly view: 'languages' | 'themes';
      readonly choice: PreferencePickerChoice;
    };

export type PaletteView = 'search' | 'workspaces' | 'languages' | 'themes';
export type PickerView = Exclude<PaletteView, 'search'>;

export const PICKER_VIEWS: Readonly<Record<PaletteFollowUp, PickerView>> = {
  workspacePicker: 'workspaces',
  languagePicker: 'languages',
  themePicker: 'themes',
};

export interface PickerCopy {
  readonly searchLabel: PaletteMessageKey;
  readonly placeholder: PaletteMessageKey;
  readonly resultsLabel: PaletteMessageKey;
  readonly empty: PaletteMessageKey;
}

export const PICKER_COPY: Readonly<Record<PickerView, PickerCopy>> = {
  workspaces: {
    searchLabel: 'searchWorkspacesLabel',
    placeholder: 'placeholderWorkspaces',
    resultsLabel: 'workspaceResultsLabel',
    empty: 'statusNoWorkspaces',
  },
  languages: {
    searchLabel: 'searchLanguagesLabel',
    placeholder: 'placeholderLanguages',
    resultsLabel: 'languageResultsLabel',
    empty: 'statusNoLanguages',
  },
  themes: {
    searchLabel: 'searchThemesLabel',
    placeholder: 'placeholderThemes',
    resultsLabel: 'themeResultsLabel',
    empty: 'statusNoThemes',
  },
};

export interface PaletteEntrySources {
  readonly view: PaletteView;
  readonly mode: PaletteMode;
  readonly workspaceResults: readonly WorkspacePickerChoice[];
  readonly languageResults: readonly PreferencePickerChoice[];
  readonly themeResults: readonly PreferencePickerChoice[];
  readonly commandResults: readonly CommandSearchResult[];
  readonly sessionResults: SessionSearchResultSet;
}

/** Build the active list rows without mixing sessions, commands and picker choices. */
export function buildPaletteEntries(sources: PaletteEntrySources): readonly PaletteEntry[] {
  const { view, mode } = sources;
  if (view === 'workspaces') {
    return sources.workspaceResults.map((workspace) => ({
      key: `workspace:${workspace.workspaceId}`,
      kind: 'workspace',
      workspace,
    }));
  }
  if (view === 'languages') {
    return sources.languageResults.map((choice) => ({
      key: `language:${choice.id}`,
      kind: 'preference',
      view: 'languages',
      choice,
    }));
  }
  if (view === 'themes') {
    return sources.themeResults.map((choice) => ({
      key: `theme:${choice.id}`,
      kind: 'preference',
      view: 'themes',
      choice,
    }));
  }
  if (mode === 'commands') {
    return sources.commandResults.map(({ command, group, highlights }) => ({
      key: `command:${command.id}`,
      kind: 'command',
      command,
      group,
      highlights,
    }));
  }
  return sources.sessionResults.items.map((result) => ({
    key: `session:${result.id}`,
    kind: 'session',
    result,
  }));
}

function statusTone(state: SessionSearchState, hasResults: boolean): 'error' | 'warning' | 'muted' {
  if (state.status === 'error') return 'error';
  if (state.status === 'unavailable' || state.status === 'loading') return 'warning';
  if (!state.complete) return 'warning';
  return hasResults ? 'muted' : 'warning';
}

function statusText(state: SessionSearchState, resultCount: number, hasMore: boolean, t: PaletteTranslate): string {
  if (state.status === 'loading') return t('statusLoading');
  if (state.status === 'unavailable') return t('statusUnavailable');
  if (state.status === 'error') return t('statusError');
  if (!state.complete) {
    return state.progress?.state === 'indexing' ? t('statusIndexing') : t('statusIncomplete');
  }
  if (resultCount === 0 && !hasMore) return t('statusNoMatches');
  return '';
}

export interface PaletteViewCopy {
  readonly showContent: boolean;
  readonly loading: boolean;
  readonly tone: 'error' | 'warning' | 'muted';
  readonly status: string;
  readonly searchLabel: string;
  readonly placeholder: string;
  readonly resultsLabel: string;
}

export interface PaletteViewInput {
  readonly view: PaletteView;
  readonly mode: PaletteMode;
  readonly hasSessionQuery: boolean;
  readonly searchState: SessionSearchState;
  readonly sessionResultCount: number;
  readonly sessionHasMore: boolean;
  readonly entryCount: number;
  readonly t: PaletteTranslate;
}

/** Derive the overlay's mode/view copy, content visibility and status presentation. */
export function describePaletteView(input: PaletteViewInput): PaletteViewCopy {
  const { view, mode, hasSessionQuery, searchState, sessionResultCount, sessionHasMore, entryCount, t } = input;
  const picker = view === 'search' ? undefined : PICKER_COPY[view];
  const pickerEmpty = picker !== undefined && entryCount === 0;
  const commandEmpty = mode === 'commands' && entryCount === 0;
  const showContent = view !== 'search' || mode === 'commands' || hasSessionQuery;
  const loading = view === 'search' && mode === 'sessions' && searchState.status === 'loading';
  const tone: PaletteViewCopy['tone'] =
    picker !== undefined
      ? pickerEmpty
        ? 'warning'
        : 'muted'
      : mode === 'commands'
        ? commandEmpty
          ? 'warning'
          : 'muted'
        : statusTone(searchState, sessionResultCount > 0);
  const status =
    picker !== undefined
      ? pickerEmpty
        ? t(picker.empty)
        : ''
      : mode === 'commands'
        ? commandEmpty
          ? t('statusNoCommands')
          : ''
        : hasSessionQuery
          ? statusText(searchState, sessionResultCount, sessionHasMore, t)
          : '';
  const searchLabel =
    picker !== undefined ? t(picker.searchLabel) : mode === 'commands' ? t('searchCommandsLabel') : t('searchLabel');
  const placeholder =
    picker !== undefined ? t(picker.placeholder) : mode === 'commands' ? t('placeholderCommands') : t('placeholder');
  const resultsLabel =
    picker !== undefined ? t(picker.resultsLabel) : mode === 'commands' ? t('commandResultsLabel') : t('resultsLabel');
  return { showContent, loading, tone, status, searchLabel, placeholder, resultsLabel };
}
