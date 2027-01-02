import { Fragment, type ReactNode } from 'react';
import { IconCloseOutlineMedium, ShortcutKeys } from '@deepseek-ai/dsh-client-ui-primitives';
import type { ShortcutCatalogEntry } from './types.js';
import { metadataSegments, snippetSegments } from './highlight.js';
import type { TextSegment } from './highlight.js';
import type { PaletteTranslate } from './messages.js';
import type { PaletteEntry } from './palette-view.js';
import type { SessionSearchResult } from './session-search.js';
import styles from './CommandPaletteOverlay.module.css';

export interface PaletteResultListProps {
  readonly entries: readonly PaletteEntry[];
  readonly activeIndex: number;
  readonly activeOptionRef: (node: HTMLDivElement | null) => void;
  readonly listId: string;
  readonly resultsLabel: string;
  readonly query: string;
  readonly commandQuery: string;
  readonly pickerQuery: string;
  readonly shortcutsById: ReadonlyMap<string, ShortcutCatalogEntry>;
  readonly onRemoveRecent: (commandId: string) => void;
  readonly onActivate: (entry: PaletteEntry) => void;
  readonly onHover: (key: string) => void;
  readonly t: PaletteTranslate;
}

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

interface PaletteOptionProps {
  readonly id: string;
  readonly active: boolean;
  readonly activeOptionRef: (node: HTMLDivElement | null) => void;
  readonly ariaLabel: string;
  readonly ariaKeyShortcuts?: string;
  readonly onHover: () => void;
  readonly onActivate: () => void;
  readonly title: ReactNode;
  readonly secondary?: ReactNode;
  readonly trailing?: ReactNode;
}

/**
 * One visual row for every palette entry: primary title, optional secondary
 * line and optional trailing content. Secondary text always goes through
 * `rowSecondary` so new metadata kinds inherit the same styling.
 */
function PaletteOption({
  id,
  active,
  activeOptionRef,
  ariaLabel,
  ariaKeyShortcuts,
  onHover,
  onActivate,
  title,
  secondary,
  trailing,
}: PaletteOptionProps): ReactNode {
  return (
    <div
      id={id}
      ref={active ? activeOptionRef : undefined}
      role="option"
      aria-selected={active}
      aria-label={ariaLabel}
      aria-keyshortcuts={ariaKeyShortcuts}
      className={styles.row}
      data-active={active ? 'true' : undefined}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onMouseMove={onHover}
      onClick={onActivate}
    >
      <span className={styles.rowContent}>
        <span className={styles.rowTitle}>{title}</span>
        {secondary !== undefined && secondary !== null && <span className={styles.rowSecondary}>{secondary}</span>}
      </span>
      {trailing}
    </div>
  );
}

/** Render the active listbox rows for sessions, commands and follow-up pickers. */
export function PaletteResultList({
  entries,
  activeIndex,
  activeOptionRef,
  listId,
  resultsLabel,
  query,
  commandQuery,
  pickerQuery,
  shortcutsById,
  onRemoveRecent,
  onActivate,
  onHover,
  t,
}: PaletteResultListProps): ReactNode {
  if (entries.length === 0) return null;
  const optionId = (index: number): string => `${listId}-option-${index}`;
  return (
    <div id={listId} className={styles.list} role="listbox" aria-label={resultsLabel}>
      {entries.map((entry, position) => {
        const active = position === activeIndex;
        const common = {
          id: optionId(position),
          active,
          activeOptionRef,
          onHover: () => {
            onHover(entry.key);
          },
          onActivate: () => {
            onActivate(entry);
          },
        };
        const previous = position > 0 ? entries[position - 1] : undefined;
        const previousWasRecent = previous?.kind === 'command' && previous.recent;
        const startsRecent = entry.kind === 'command' && entry.recent && !previousWasRecent;
        const startsOther = entry.kind === 'command' && !entry.recent && previousWasRecent;
        if (entry.kind === 'command') {
          const command = entry.command;
          const groupLabel = startsRecent ? t('recentlyUsed') : startsOther ? t('otherCommands') : undefined;
          const shortcut = command.shortcutId === undefined ? undefined : shortcutsById.get(command.shortcutId);
          const shortcutKeys = shortcut !== undefined && shortcut.keys.length > 0 ? shortcut.keys : undefined;
          const currentView = command.current ? t('currentView') : undefined;
          const accessibilityLabel = [
            command.title,
            ...(currentView === undefined ? [] : [currentView]),
            ...(groupLabel === undefined ? [] : [groupLabel]),
          ].join(' — ');
          const removeLabel = t('removeFromRecentlyUsed', { command: command.title });
          return (
            <Fragment key={entry.key}>
              {startsOther && <div className={styles.groupDivider} data-group-divider="true" aria-hidden="true" />}
              <PaletteOption
                {...common}
                ariaLabel={accessibilityLabel}
                ariaKeyShortcuts={shortcutKeys === undefined ? undefined : shortcut?.aria}
                title={<Segments segments={metadataSegments(command.title, commandQuery)} />}
                secondary={currentView}
                trailing={
                  shortcutKeys === undefined && groupLabel === undefined && !entry.recent ? undefined : (
                    <span className={styles.rowActions}>
                      {shortcutKeys !== undefined && (
                        <span className={styles.rowShortcut} aria-hidden="true">
                          <ShortcutKeys keys={shortcutKeys} />
                        </span>
                      )}
                      {groupLabel !== undefined && <span className={styles.groupLabel}>{groupLabel}</span>}
                      {entry.recent && active && (
                        <button
                          type="button"
                          className={styles.removeRecent}
                          aria-label={removeLabel}
                          title={removeLabel}
                          tabIndex={-1}
                          onMouseDown={(event) => {
                            event.preventDefault();
                          }}
                          onClick={(event) => {
                            event.stopPropagation();
                            onRemoveRecent(command.id);
                          }}
                        >
                          <IconCloseOutlineMedium size={12} />
                        </button>
                      )}
                    </span>
                  )
                }
              />
            </Fragment>
          );
        }
        if (entry.kind === 'workspace') {
          const workspace = entry.workspace;
          const accessibilityLabel = [workspace.title, ...(workspace.path !== '' ? [workspace.path] : [])].join(' — ');
          return (
            <PaletteOption
              key={entry.key}
              {...common}
              ariaLabel={accessibilityLabel}
              title={<Segments segments={metadataSegments(workspace.title, pickerQuery)} />}
              secondary={
                workspace.path !== '' ? (
                  <Segments segments={metadataSegments(workspace.path, pickerQuery)} />
                ) : undefined
              }
            />
          );
        }
        if (entry.kind === 'preference') {
          const choice = entry.choice;
          const accessibilityLabel = [choice.label, ...(choice.active ? [t('currentPreference')] : [])].join(' — ');
          return (
            <PaletteOption
              key={entry.key}
              {...common}
              ariaLabel={accessibilityLabel}
              title={<Segments segments={metadataSegments(choice.label, pickerQuery)} />}
              secondary={choice.active ? t('currentPreference') : undefined}
            />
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
        const accessibilityLabel = [title, workspace, ...(hasSnippet ? [result.snippet as string] : [])].join(' — ');
        return (
          <PaletteOption
            key={entry.key}
            {...common}
            ariaLabel={accessibilityLabel}
            title={<Segments segments={metadataSegments(title, query)} />}
            secondary={
              <>
                <Segments segments={metadataSegments(workspace, query)} />
                {hasSnippet && (
                  <>
                    <span className={styles.metaDot} aria-hidden="true">
                      ·
                    </span>
                    <Segments
                      segments={snippetSegments(
                        result.snippet as string,
                        result.highlights ?? [],
                        result.field as NonNullable<SessionSearchResult['field']>,
                      )}
                    />
                  </>
                )}
              </>
            }
          />
        );
      })}
    </div>
  );
}
