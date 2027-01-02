import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CompositionEvent as ReactCompositionEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import {
  IconCloseOutlineMedium,
  IconSearchOutlineMedium,
  Modal,
  ShortcutKeys,
} from '@deepseek-ai/dsh-client-ui-primitives';
import { filterCommands } from './command-search.js';
import type { PaletteCommand, PaletteFollowUp } from './command-registry.js';
import { COMMAND_PREFIX, paletteModeForInput, type PaletteController, type PaletteMode } from './palette-controller.js';
import { metadataSegments, snippetSegments } from './highlight.js';
import type { TextSegment } from './highlight.js';
import type { PaletteMessageKey, PaletteTranslate } from './messages.js';
import {
  buildLanguagePickerChoices,
  buildThemePickerChoices,
  filterPreferencePickerChoices,
  type LocaleChoiceSource,
  type PreferencePickerChoice,
  type ThemeChoiceSource,
} from './preference-picker.js';
import { buildSessionIndex, deriveSearchResults, matchSessionMetadata, sanitizeSearchQuery } from './session-search.js';
import type { SessionSearchResult } from './session-search.js';
import type { SessionSearchState } from './search-controller.js';
import type {
  SessionId,
  SessionListState,
  SessionSearchClient,
  ObservableSnapshot,
  SnapshotSelectorHook,
  ShortcutCatalogEntry,
  WorkspaceSnapshot,
} from './types.js';
import { useSessionSearch } from './use-session-search.js';
import type { WorkspaceAddController } from './workspace-add.js';
import {
  buildWorkspacePickerChoices,
  filterWorkspacePickerChoices,
  type WorkspacePickerChoice,
} from './workspace-picker.js';
import styles from './CommandPaletteOverlay.module.css';

export interface DirectoryFlowOwnerProps {
  readonly open: boolean;
  readonly busy: boolean;
  readonly onPicked: (path: string) => void;
  readonly onCancel: () => void;
  readonly onError: (message: string) => void;
}

export type DirectoryFlowRenderer = (
  name: 'directory.browser',
  owner: DirectoryFlowOwnerProps,
  options?: { readonly fallback?: ReactNode },
) => ReactNode;

export interface CommandPaletteOverlayInjected {
  readonly palette: PaletteController;
  readonly sessions: SessionSearchClient;
  readonly commands: ObservableSnapshot<readonly PaletteCommand[]>;
  readonly shortcuts: ObservableSnapshot<readonly ShortcutCatalogEntry[]>;
  readonly fixedShortcuts?: ObservableSnapshot<readonly ShortcutCatalogEntry[]>;
  readonly locales: ObservableSnapshot<LocaleChoiceSource>;
  readonly themes: ObservableSnapshot<ThemeChoiceSource | undefined>;
  readonly workspaceAdd: WorkspaceAddController;
  readonly openSession: (sessionId: SessionId) => void;
  readonly startSession: (workspaceId: string) => void;
  readonly setLocale: (id: string) => void;
  readonly setTheme: (id: string) => void;
}

export interface CommandPaletteOverlayProps extends CommandPaletteOverlayInjected {
  readonly useSessions: SnapshotSelectorHook<SessionListState>;
  readonly useWorkspaces: SnapshotSelectorHook<WorkspaceSnapshot>;
  readonly renderFactorySlot: DirectoryFlowRenderer;
  readonly t: PaletteTranslate;
}

type Entry =
  | { readonly key: string; readonly kind: 'session'; readonly result: SessionSearchResult }
  | { readonly key: string; readonly kind: 'command'; readonly command: PaletteCommand }
  | { readonly key: string; readonly kind: 'workspace'; readonly workspace: WorkspacePickerChoice }
  | {
      readonly key: string;
      readonly kind: 'preference';
      readonly view: 'languages' | 'themes';
      readonly choice: PreferencePickerChoice;
    };

type PaletteView = 'search' | 'workspaces' | 'languages' | 'themes';
type PickerView = Exclude<PaletteView, 'search'>;

const PICKER_VIEWS: Readonly<Record<PaletteFollowUp, PickerView>> = {
  workspacePicker: 'workspaces',
  languagePicker: 'languages',
  themePicker: 'themes',
};

const PICKER_COPY: Readonly<
  Record<
    PickerView,
    {
      readonly searchLabel: PaletteMessageKey;
      readonly placeholder: PaletteMessageKey;
      readonly resultsLabel: PaletteMessageKey;
      readonly empty: PaletteMessageKey;
    }
  >
> = {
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

const EMPTY_SHORTCUTS: readonly ShortcutCatalogEntry[] = [];
const EMPTY_SHORTCUT_CATALOG: ObservableSnapshot<readonly ShortcutCatalogEntry[]> = {
  getSnapshot: () => EMPTY_SHORTCUTS,
  subscribe: () => () => {},
};

function Segments({ segments }: { readonly segments: readonly TextSegment[] }): ReactNode {
  return (
    <>
      {segments.map((segment, index) =>
        segment.marked ? (
          <mark key={index} className={styles.mark}>
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

function SkeletonRows(): ReactNode {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <div key={row} className={styles.skeletonRow}>
          <span className={styles.skeletonTitle} />
          <span className={styles.skeletonMeta} />
        </div>
      ))}
    </div>
  );
}

function statusTone(state: SessionSearchState, hasResults: boolean): string {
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

interface PaletteDialogProps extends CommandPaletteOverlayProps {
  readonly initialInput: string;
  readonly requestId: number;
}

function PaletteDialog({
  palette,
  sessions,
  commands: commandRegistry,
  shortcuts: shortcutCatalog,
  fixedShortcuts,
  locales: localeCatalog,
  themes: themeCatalog,
  openSession,
  startSession,
  setLocale,
  setTheme,
  useSessions,
  useWorkspaces,
  t,
  initialInput,
  requestId,
}: PaletteDialogProps): ReactNode {
  const search = useSessionSearch(sessions);
  const sessionList = useSessions((snapshot) => snapshot);
  const workspaceSnapshot = useWorkspaces((snapshot) => snapshot);
  const registeredCommands = useSyncExternalStore(
    commandRegistry.subscribe,
    commandRegistry.getSnapshot,
    commandRegistry.getSnapshot,
  );
  const registeredShortcuts = useSyncExternalStore(
    shortcutCatalog.subscribe,
    shortcutCatalog.getSnapshot,
    shortcutCatalog.getSnapshot,
  );
  const fixedShortcutCatalog = fixedShortcuts ?? EMPTY_SHORTCUT_CATALOG;
  const registeredFixedShortcuts = useSyncExternalStore(
    fixedShortcutCatalog.subscribe,
    fixedShortcutCatalog.getSnapshot,
    fixedShortcutCatalog.getSnapshot,
  );
  const localeSnapshot = useSyncExternalStore(
    localeCatalog.subscribe,
    localeCatalog.getSnapshot,
    localeCatalog.getSnapshot,
  );
  const themeSnapshot = useSyncExternalStore(
    themeCatalog.subscribe,
    themeCatalog.getSnapshot,
    themeCatalog.getSnapshot,
  );
  const [rawQuery, setRawQuery] = useState(initialInput);
  const [mode, setMode] = useState<PaletteMode>(() => paletteModeForInput(initialInput));
  const [view, setView] = useState<PaletteView>('search');
  const [commandQuery, setCommandQuery] = useState(() =>
    paletteModeForInput(initialInput) === 'commands' ? initialInput.slice(COMMAND_PREFIX.length) : '',
  );
  const [pickerQuery, setPickerQuery] = useState('');
  const [composing, setComposing] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const activeRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(requestId);
  const listId = useId();
  const optionId = (index: number): string => `${listId}-option-${index}`;

  const query = search.state.query;
  const defaultWorkspaceLabel = t('defaultWorkspace');
  const index = useMemo(
    () => buildSessionIndex(sessionList, workspaceSnapshot, defaultWorkspaceLabel),
    [sessionList, workspaceSnapshot, defaultWorkspaceLabel],
  );
  const local = useMemo(() => matchSessionMetadata(index, query), [index, query]);
  const results = useMemo(
    () => deriveSearchResults(local, search.state, search.state.visibleLimit),
    [
      local,
      search.state.query,
      search.state.status,
      search.state.items,
      search.state.hasMore,
      search.state.complete,
      search.state.visibleLimit,
    ],
  );
  const commandResults = useMemo(
    () => filterCommands(registeredCommands, commandQuery),
    [registeredCommands, commandQuery],
  );
  const workspaceChoices = useMemo(
    () => buildWorkspacePickerChoices(workspaceSnapshot.items, defaultWorkspaceLabel),
    [workspaceSnapshot.items, defaultWorkspaceLabel],
  );
  const workspaceResults = useMemo(
    () => (view === 'workspaces' ? filterWorkspacePickerChoices(workspaceChoices, pickerQuery) : []),
    [view, workspaceChoices, pickerQuery],
  );
  const languageChoices = useMemo(() => buildLanguagePickerChoices(localeSnapshot), [localeSnapshot]);
  const languageResults = useMemo(
    () => (view === 'languages' ? filterPreferencePickerChoices(languageChoices, pickerQuery) : []),
    [view, languageChoices, pickerQuery],
  );
  const themeChoices = useMemo(
    () => (themeSnapshot === undefined ? [] : buildThemePickerChoices(themeSnapshot, t)),
    [themeSnapshot, t, localeSnapshot],
  );
  const themeResults = useMemo(
    () => (view === 'themes' ? filterPreferencePickerChoices(themeChoices, pickerQuery) : []),
    [view, themeChoices, pickerQuery],
  );
  const shortcutsById = useMemo(
    () => new Map([...registeredShortcuts, ...registeredFixedShortcuts].map((shortcut) => [shortcut.id, shortcut])),
    [registeredShortcuts, registeredFixedShortcuts],
  );
  const entries = useMemo<readonly Entry[]>(() => {
    if (view === 'workspaces') {
      return workspaceResults.map((workspace) => ({
        key: `workspace:${workspace.workspaceId}`,
        kind: 'workspace',
        workspace,
      }));
    }
    if (view === 'languages') {
      return languageResults.map((choice) => ({
        key: `language:${choice.id}`,
        kind: 'preference',
        view: 'languages',
        choice,
      }));
    }
    if (view === 'themes') {
      return themeResults.map((choice) => ({
        key: `theme:${choice.id}`,
        kind: 'preference',
        view: 'themes',
        choice,
      }));
    }
    if (mode === 'commands') {
      return commandResults.map((command) => ({
        key: `command:${command.id}`,
        kind: 'command',
        command,
      }));
    }
    const sessionEntries: Entry[] = results.items.map((result) => ({
      key: `session:${result.id}`,
      kind: 'session',
      result,
    }));
    return sessionEntries;
  }, [view, workspaceResults, languageResults, themeResults, mode, commandResults, results]);

  const foundIndex = activeKey === null ? -1 : entries.findIndex((entry) => entry.key === activeKey);
  const activeIndex = entries.length === 0 ? -1 : foundIndex >= 0 ? foundIndex : 0;
  const hasSessionQuery = query !== '';
  const pickerCopy = view === 'search' ? undefined : PICKER_COPY[view];
  const pickerChoices =
    view === 'workspaces'
      ? workspaceResults
      : view === 'languages'
        ? languageResults
        : view === 'themes'
          ? themeResults
          : [];
  const showContent = view !== 'search' || mode === 'commands' || hasSessionQuery;
  const loading = view === 'search' && mode === 'sessions' && search.state.status === 'loading';
  const tone =
    pickerCopy !== undefined
      ? pickerChoices.length === 0
        ? 'warning'
        : 'muted'
      : mode === 'commands'
        ? commandResults.length === 0
          ? 'warning'
          : 'muted'
        : statusTone(search.state, results.items.length > 0);
  const status =
    pickerCopy !== undefined
      ? pickerChoices.length === 0
        ? t(pickerCopy.empty)
        : ''
      : mode === 'commands'
        ? commandResults.length === 0
          ? t('statusNoCommands')
          : ''
        : hasSessionQuery
          ? statusText(search.state, results.items.length, results.hasMore, t)
          : '';
  const searchAriaLabel =
    pickerCopy !== undefined
      ? t(pickerCopy.searchLabel)
      : mode === 'commands'
        ? t('searchCommandsLabel')
        : t('searchLabel');
  const inputPlaceholder =
    pickerCopy !== undefined
      ? t(pickerCopy.placeholder)
      : mode === 'commands'
        ? t('placeholderCommands')
        : t('placeholder');
  const resultsAriaLabel =
    pickerCopy !== undefined
      ? t(pickerCopy.resultsLabel)
      : mode === 'commands'
        ? t('commandResultsLabel')
        : t('resultsLabel');

  useEffect(() => {
    const body = bodyRef.current;
    if (body !== null) body.scrollTop = 0;
  }, [rawQuery, view]);

  useEffect(() => {
    const active = activeRef.current;
    if (active !== null && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, entries.length]);

  const setActive = useCallback((key: string): void => {
    setActiveKey(key);
  }, []);

  const openPicker = useCallback(
    (nextView: PickerView): void => {
      setView(nextView);
      setRawQuery('');
      setCommandQuery('');
      setPickerQuery('');
      setActiveKey(null);
      setComposing(false);
      search.setQuery('');
    },
    [search],
  );

  const activate = useCallback(
    (entry: Entry | undefined): void => {
      if (entry === undefined) return;
      if (entry.kind === 'command') {
        if (!entry.command.canRun()) return;
        if (entry.command.followUp !== undefined) {
          openPicker(PICKER_VIEWS[entry.command.followUp]);
          return;
        }
        palette.close();
        entry.command.run();
        return;
      }
      if (entry.kind === 'preference') {
        const id = entry.choice.id;
        if (entry.view === 'languages') {
          if (!localeSnapshot.locales.some((locale) => locale.id === id)) return;
          palette.close();
          try {
            setLocale(id);
          } catch {
            // The locale service can disappear between activation and run.
          }
          return;
        }
        if (
          themeSnapshot === undefined ||
          (id !== 'system' && !themeSnapshot.themes.some((theme) => theme.id === id))
        ) {
          return;
        }
        palette.close();
        try {
          setTheme(id);
        } catch {
          // The theme service can disappear between activation and run.
        }
        return;
      }
      if (entry.kind === 'workspace') {
        const workspaceId = entry.workspace.workspaceId;
        if (!workspaceSnapshot.items.some((workspace) => workspace.workspaceId === workspaceId)) return;
        palette.close();
        try {
          startSession(workspaceId);
        } catch {
          // The workspace navigation service can disappear between activation and run.
        }
        return;
      }
      palette.close();
      openSession(entry.result.id);
    },
    [
      localeSnapshot.locales,
      openSession,
      openPicker,
      palette,
      setLocale,
      setTheme,
      startSession,
      themeSnapshot,
      workspaceSnapshot.items,
    ],
  );

  const loadMoreAtEnd = useCallback((): void => {
    if (view !== 'search' || mode !== 'sessions' || !results.hasMore || search.state.status === 'loading') return;
    search.loadMore();
  }, [view, mode, results.hasMore, search]);

  const onBodyScroll = (): void => {
    const body = bodyRef.current;
    if (body === null) return;
    if (body.scrollTop > 0 && Math.ceil(body.scrollTop + body.clientHeight) >= body.scrollHeight) {
      loadMoreAtEnd();
    }
  };

  const applyQuery = useCallback(
    (value: string): void => {
      const sanitized = sanitizeSearchQuery(value);
      const nextMode = paletteModeForInput(sanitized);
      setRawQuery(sanitized);
      setMode(nextMode);
      setCommandQuery(nextMode === 'commands' ? sanitized.slice(COMMAND_PREFIX.length) : '');
      setActiveKey(null);
      palette.setMode(nextMode);
      search.setQuery(nextMode === 'sessions' ? sanitized : '');
    },
    [palette, search],
  );

  const applyPickerQuery = useCallback((value: string): void => {
    const sanitized = sanitizeSearchQuery(value);
    setRawQuery(sanitized);
    setPickerQuery(sanitized);
    setActiveKey(null);
  }, []);

  useEffect(() => {
    if (requestIdRef.current === requestId) return;
    requestIdRef.current = requestId;
    setView('search');
    setPickerQuery('');
    applyQuery(initialInput);
  }, [applyQuery, initialInput, requestId]);

  const onInputChange = (value: string): void => {
    const sanitized = sanitizeSearchQuery(value);
    if (composing) {
      setRawQuery(sanitized);
      return;
    }
    if (view !== 'search') applyPickerQuery(value);
    else applyQuery(value);
  };

  const onCompositionStart = (): void => {
    setComposing(true);
  };

  const onCompositionEnd = (event: ReactCompositionEvent<HTMLInputElement>): void => {
    setComposing(false);
    if (view !== 'search') applyPickerQuery(event.currentTarget.value);
    else applyQuery(event.currentTarget.value);
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || composing || event.keyCode === 229) return;
    if (entries.length === 0) return;
    let nextIndex = activeIndex;
    let reachedEnd = false;
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = Math.min(entries.length - 1, activeIndex + 1);
        reachedEnd = true;
        break;
      case 'ArrowUp':
        nextIndex = Math.max(0, activeIndex - 1);
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = entries.length - 1;
        reachedEnd = true;
        break;
      case 'Enter':
        event.preventDefault();
        event.stopPropagation();
        activate(entries[activeIndex]);
        return;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const next = entries[nextIndex];
    if (next !== undefined) {
      setActiveKey(next.key);
      if (reachedEnd && nextIndex === entries.length - 1) loadMoreAtEnd();
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        palette.close();
      }}
      title={t('title')}
      headless
      shortcutModal="commandPalette"
      className={styles.dialog}
    >
      <div className={styles.header}>
        <IconSearchOutlineMedium size={18} className={styles.searchIcon} />
        <input
          data-modal-autofocus
          className={styles.input}
          type="text"
          role="combobox"
          aria-label={searchAriaLabel}
          aria-expanded={entries.length > 0}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
          placeholder={inputPlaceholder}
          value={rawQuery}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          enterKeyHint="search"
          onChange={(event) => {
            onInputChange(event.currentTarget.value);
          }}
          onCompositionStart={onCompositionStart}
          onCompositionEnd={onCompositionEnd}
          onKeyDown={onInputKeyDown}
        />
        <button
          type="button"
          className={styles.closeButton}
          aria-label={t('close')}
          onClick={() => {
            palette.close();
          }}
        >
          <IconCloseOutlineMedium size={14} />
        </button>
      </div>

      {!showContent ? (
        <div className={styles.intro}>
          <span className={styles.introGlyph} aria-hidden="true">
            <IconSearchOutlineMedium size={22} />
          </span>
          <p className={styles.introText}>{t('emptyHint')}</p>
        </div>
      ) : (
        <div className={styles.body} ref={bodyRef} onScroll={onBodyScroll}>
          {entries.length > 0 && (
            <div id={listId} className={styles.list} role="listbox" aria-label={resultsAriaLabel}>
              {entries.map((entry, position) => {
                const active = position === activeIndex;
                if (entry.kind === 'command') {
                  const command = entry.command;
                  const shortcut = command.shortcutId === undefined ? undefined : shortcutsById.get(command.shortcutId);
                  const shortcutKeys = shortcut !== undefined && shortcut.keys.length > 0 ? shortcut.keys : undefined;
                  const accessibilityLabel = [command.title, ...(command.current ? [t('currentView')] : [])].join(
                    ' — ',
                  );
                  return (
                    <div
                      key={entry.key}
                      id={optionId(position)}
                      ref={
                        active
                          ? (node) => {
                              activeRef.current = node;
                            }
                          : undefined
                      }
                      role="option"
                      aria-selected={active}
                      aria-label={accessibilityLabel}
                      aria-keyshortcuts={shortcutKeys === undefined ? undefined : shortcut?.aria}
                      className={styles.row}
                      data-active={active ? 'true' : undefined}
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onMouseMove={() => {
                        setActive(entry.key);
                      }}
                      onClick={() => {
                        activate(entry);
                      }}
                    >
                      <span className={styles.rowContent}>
                        <span className={styles.rowTitle}>
                          <Segments segments={metadataSegments(command.title, commandQuery)} />
                        </span>
                        {command.current && (
                          <span className={styles.rowMeta}>
                            <span className={styles.currentView}>{t('currentView')}</span>
                          </span>
                        )}
                      </span>
                      {shortcutKeys !== undefined && (
                        <span className={styles.rowShortcut} aria-hidden="true">
                          <ShortcutKeys keys={shortcutKeys} />
                        </span>
                      )}
                    </div>
                  );
                }
                if (entry.kind === 'workspace') {
                  const workspace = entry.workspace;
                  const accessibilityLabel = [workspace.title, ...(workspace.path !== '' ? [workspace.path] : [])].join(
                    ' — ',
                  );
                  return (
                    <div
                      key={entry.key}
                      id={optionId(position)}
                      ref={
                        active
                          ? (node) => {
                              activeRef.current = node;
                            }
                          : undefined
                      }
                      role="option"
                      aria-selected={active}
                      aria-label={accessibilityLabel}
                      className={styles.row}
                      data-active={active ? 'true' : undefined}
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onMouseMove={() => {
                        setActive(entry.key);
                      }}
                      onClick={() => {
                        activate(entry);
                      }}
                    >
                      <span className={styles.rowContent}>
                        <span className={styles.rowTitle}>
                          <Segments segments={metadataSegments(workspace.title, pickerQuery)} />
                        </span>
                        {workspace.path !== '' && (
                          <span className={styles.rowMeta}>
                            <span className={styles.workspace}>
                              <Segments segments={metadataSegments(workspace.path, pickerQuery)} />
                            </span>
                          </span>
                        )}
                      </span>
                    </div>
                  );
                }
                if (entry.kind === 'preference') {
                  const choice = entry.choice;
                  const accessibilityLabel = [choice.label, ...(choice.active ? [t('currentPreference')] : [])].join(
                    ' — ',
                  );
                  return (
                    <div
                      key={entry.key}
                      id={optionId(position)}
                      ref={
                        active
                          ? (node) => {
                              activeRef.current = node;
                            }
                          : undefined
                      }
                      role="option"
                      aria-selected={active}
                      aria-label={accessibilityLabel}
                      className={styles.row}
                      data-active={active ? 'true' : undefined}
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onMouseMove={() => {
                        setActive(entry.key);
                      }}
                      onClick={() => {
                        activate(entry);
                      }}
                    >
                      <span className={styles.rowContent}>
                        <span className={styles.rowTitle}>
                          <Segments segments={metadataSegments(choice.label, pickerQuery)} />
                        </span>
                        {choice.active && <span className={styles.rowMeta}>{t('currentPreference')}</span>}
                      </span>
                    </div>
                  );
                }
                const result = entry.result;
                const title = result.title || t('untitled');
                const workspace = result.workspace || t('noWorkspace');
                const hasSnippet =
                  result.field !== undefined &&
                  result.field !== 'title' &&
                  result.snippet !== undefined &&
                  result.snippet !== '';
                const accessibilityLabel = [title, workspace, ...(hasSnippet ? [result.snippet as string] : [])].join(
                  ' — ',
                );
                return (
                  <div
                    key={entry.key}
                    id={optionId(position)}
                    ref={
                      active
                        ? (node) => {
                            activeRef.current = node;
                          }
                        : undefined
                    }
                    role="option"
                    aria-selected={active}
                    aria-label={accessibilityLabel}
                    className={styles.row}
                    data-active={active ? 'true' : undefined}
                    onMouseDown={(event) => {
                      event.preventDefault();
                    }}
                    onMouseMove={() => {
                      setActive(entry.key);
                    }}
                    onClick={() => {
                      activate(entry);
                    }}
                  >
                    <span className={styles.rowContent}>
                      <span className={styles.rowTitle}>
                        <Segments segments={metadataSegments(title, query)} />
                      </span>
                      <span className={styles.rowMeta}>
                        <span className={styles.workspace}>
                          <Segments segments={metadataSegments(workspace, query)} />
                        </span>
                        {hasSnippet && (
                          <>
                            <span className={styles.metaDot} aria-hidden="true">
                              ·
                            </span>
                            <span className={styles.snippet}>
                              <Segments
                                segments={snippetSegments(
                                  result.snippet as string,
                                  result.highlights ?? [],
                                  result.field as NonNullable<SessionSearchResult['field']>,
                                )}
                              />
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {loading && entries.length === 0 && <SkeletonRows />}
        </div>
      )}

      <div className={styles.footer}>
        {status !== '' && (
          <div className={styles.statusRow} data-tone={tone} role="status" aria-live="polite">
            <span className={styles.statusText}>{status}</span>
          </div>
        )}
        <div className={styles.hints} aria-hidden="true">
          <span className={styles.hint}>
            <kbd className={styles.key}>↑</kbd>
            <kbd className={styles.key}>↓</kbd>
            {t('hintNavigate')}
          </span>
          <span className={styles.hint}>
            <kbd className={styles.key}>Enter</kbd>
            {t('hintOpen')}
          </span>
          <span className={styles.hint}>
            <kbd className={styles.key}>Esc</kbd>
            {t('hintClose')}
          </span>
        </div>
      </div>
    </Modal>
  );
}

/** Root-scoped overlay entry: mounts the palette, directory flow and workspace error surface. */
export function CommandPaletteOverlay(props: CommandPaletteOverlayProps): ReactNode {
  const snapshot = useSyncExternalStore(props.palette.subscribe, props.palette.getSnapshot, props.palette.getSnapshot);
  const workspaceAdd = useSyncExternalStore(
    props.workspaceAdd.subscribe,
    props.workspaceAdd.getSnapshot,
    props.workspaceAdd.getSnapshot,
  );
  return (
    <>
      {snapshot.open && (
        <PaletteDialog {...props} initialInput={snapshot.initialInput} requestId={snapshot.requestId} />
      )}
      {workspaceAdd.open &&
        props.renderFactorySlot(
          'directory.browser',
          {
            open: true,
            busy: workspaceAdd.busy,
            onPicked: (path) => {
              props.workspaceAdd.picked(path);
            },
            onCancel: () => {
              props.workspaceAdd.cancel();
            },
            onError: (message) => {
              props.workspaceAdd.fail(message);
            },
          },
          { fallback: null },
        )}
      {workspaceAdd.error !== null && (
        <Modal
          open
          onClose={() => {
            props.workspaceAdd.dismissError();
          }}
          title={props.t('workspaceAddErrorTitle')}
          closeLabel={props.t('dismiss')}
          shortcutModal="commandPalette"
          className={styles.dialog}
        >
          <div className={styles.intro}>
            <p className={styles.introText} role="alert">
              {workspaceAdd.error}
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
