import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CompositionEvent as ReactCompositionEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import {
  IconChevronRightOutlineRegular,
  IconCloseOutlineMedium,
  IconSearchOutlineMedium,
  Modal,
} from '@deepseek-ai/dsh-client-ui-primitives';
import { filterCommands } from './command-search.js';
import type { PaletteCommand } from './command-registry.js';
import { COMMAND_PREFIX, paletteModeForInput, type PaletteController, type PaletteMode } from './palette-controller.js';
import { metadataSegments, snippetSegments } from './highlight.js';
import type { TextSegment } from './highlight.js';
import type { PaletteTranslate } from './messages.js';
import { buildSessionIndex, deriveSearchResults, matchSessionMetadata, sanitizeSearchQuery } from './session-search.js';
import type { SessionSearchResult } from './session-search.js';
import type { SessionSearchState } from './search-controller.js';
import type {
  SessionId,
  SessionListState,
  SessionSearchClient,
  ObservableSnapshot,
  SnapshotSelectorHook,
  WorkspaceSnapshot,
} from './types.js';
import { useSessionSearch } from './use-session-search.js';
import type { WorkspaceAddController } from './workspace-add.js';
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
  readonly workspaceAdd: WorkspaceAddController;
  readonly openSession: (sessionId: SessionId) => void;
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
  | { readonly key: '__more__'; readonly kind: 'more' };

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
  return t('statusCount', { count: resultCount });
}

interface PaletteDialogProps extends CommandPaletteOverlayProps {
  readonly initialInput: string;
  readonly requestId: number;
}

function PaletteDialog({
  palette,
  sessions,
  commands: commandRegistry,
  openSession,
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
  const [rawQuery, setRawQuery] = useState(initialInput);
  const [mode, setMode] = useState<PaletteMode>(() => paletteModeForInput(initialInput));
  const [commandQuery, setCommandQuery] = useState(() =>
    paletteModeForInput(initialInput) === 'commands' ? initialInput.slice(COMMAND_PREFIX.length) : '',
  );
  const [composing, setComposing] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const activeRef = useRef<HTMLElement | null>(null);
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
  const entries = useMemo<readonly Entry[]>(() => {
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
    return results.hasMore ? [...sessionEntries, { key: '__more__', kind: 'more' }] : sessionEntries;
  }, [mode, commandResults, results]);

  const foundIndex = activeKey === null ? -1 : entries.findIndex((entry) => entry.key === activeKey);
  const activeIndex = entries.length === 0 ? -1 : foundIndex >= 0 ? foundIndex : 0;
  const hasSessionQuery = query !== '';
  const showContent = mode === 'commands' || hasSessionQuery;
  const loading = mode === 'sessions' && search.state.status === 'loading';
  const tone =
    mode === 'commands'
      ? commandResults.length === 0
        ? 'warning'
        : 'muted'
      : statusTone(search.state, results.items.length > 0);
  const status =
    mode === 'commands'
      ? commandResults.length === 0
        ? t('statusNoCommands')
        : t('statusCount', { count: commandResults.length })
      : hasSessionQuery
        ? statusText(search.state, results.items.length, results.hasMore, t)
        : '';

  useEffect(() => {
    const active = activeRef.current;
    if (active !== null && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, entries.length]);

  const setActive = useCallback((key: string): void => {
    setActiveKey(key);
  }, []);

  const activate = useCallback(
    (entry: Entry | undefined): void => {
      if (entry === undefined) return;
      if (entry.kind === 'more') {
        search.showMore();
        return;
      }
      if (entry.kind === 'command') {
        if (!entry.command.canRun()) return;
        palette.close();
        entry.command.run();
        return;
      }
      palette.close();
      openSession(entry.result.id);
    },
    [openSession, palette, search],
  );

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

  useEffect(() => {
    if (requestIdRef.current === requestId) return;
    requestIdRef.current = requestId;
    applyQuery(initialInput);
  }, [applyQuery, initialInput, requestId]);

  const onInputChange = (value: string): void => {
    if (composing) {
      setRawQuery(sanitizeSearchQuery(value));
      return;
    }
    applyQuery(value);
  };

  const onCompositionStart = (): void => {
    setComposing(true);
  };

  const onCompositionEnd = (event: ReactCompositionEvent<HTMLInputElement>): void => {
    setComposing(false);
    applyQuery(event.currentTarget.value);
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || composing || event.keyCode === 229) return;
    if (entries.length === 0) return;
    let nextIndex = activeIndex;
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = Math.min(entries.length - 1, activeIndex + 1);
        break;
      case 'ArrowUp':
        nextIndex = Math.max(0, activeIndex - 1);
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = entries.length - 1;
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
    if (next !== undefined) setActiveKey(next.key);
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
          aria-label={mode === 'commands' ? t('searchCommandsLabel') : t('searchLabel')}
          aria-expanded={entries.length > 0}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
          placeholder={mode === 'commands' ? t('placeholderCommands') : t('placeholder')}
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
        <>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>{mode === 'commands' ? t('commands') : t('sessions')}</h2>
          </div>
          <div className={styles.statusRow} data-tone={tone} role="status" aria-live="polite">
            <span className={styles.statusText}>{status}</span>
          </div>
          <div className={styles.body}>
            {entries.length > 0 && (
              <div
                id={listId}
                className={styles.list}
                role="listbox"
                aria-label={mode === 'commands' ? t('commandResultsLabel') : t('resultsLabel')}
              >
                {entries.map((entry, position) => {
                  const active = position === activeIndex;
                  if (entry.kind === 'more') {
                    return (
                      <button
                        key={entry.key}
                        id={optionId(position)}
                        ref={
                          active
                            ? (node) => {
                                activeRef.current = node;
                              }
                            : undefined
                        }
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={styles.moreRow}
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
                        <span className={styles.activeMarker} aria-hidden="true">
                          {active && <IconChevronRightOutlineRegular size={14} />}
                        </span>
                        <span className={styles.moreLabel}>{t('showMore')}</span>
                      </button>
                    );
                  }
                  if (entry.kind === 'command') {
                    const command = entry.command;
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
                        <span className={styles.activeMarker} aria-hidden="true">
                          {active && <IconChevronRightOutlineRegular size={14} />}
                        </span>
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
                      <span className={styles.activeMarker} aria-hidden="true">
                        {active && <IconChevronRightOutlineRegular size={14} />}
                      </span>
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
        </>
      )}

      <div className={styles.footer} aria-hidden="true">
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
