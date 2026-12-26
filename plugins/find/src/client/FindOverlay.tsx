import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import type { FindController } from './controller.js';
import type { FindTranslate } from './messages.js';
import { canStartFind, escapeDismissesFind, isFindShortcut, isInsideFindBar } from './shortcut.js';
import styles from './FindOverlay.module.css';
import './find.css';

export interface FindOverlayProps {
  readonly find: FindController;
  readonly t: FindTranslate;
}

interface BarGeometry {
  readonly top: number;
  readonly left: number;
  readonly width: number;
}

function sameGeometry(left: BarGeometry | null, right: BarGeometry | null): boolean {
  if (left === right) return true;
  if (left === null || right === null) return false;
  return (
    Math.abs(left.top - right.top) < 0.5 &&
    Math.abs(left.left - right.left) < 0.5 &&
    Math.abs(left.width - right.width) < 0.5
  );
}

function measureBar(find: FindController, bar: HTMLElement): BarGeometry | null {
  const surface = find.getSurface();
  const view = bar.ownerDocument.defaultView;
  if (surface === null || view === null) return null;
  const frame = surface.frame.getBoundingClientRect();
  if (!(frame.width > 0) || !(view.innerWidth > 0)) return null;
  const inset = 12;
  // The chat flow is the reading column. In particular, a floating right
  // sidebar can overlap the wider conversation container without resizing it.
  // A file preview uses its rendered text root as the reading column.
  const reading = surface.content.getBoundingClientRect();
  const hasReadingWidth = reading.width > 0;
  const areaLeft = hasReadingWidth ? Math.max(frame.left, reading.left) : frame.left;
  const areaRight = hasReadingWidth ? Math.min(frame.right, reading.right) : frame.right;
  const width = Math.min(440, areaRight - areaLeft - inset * 2, view.innerWidth - inset * 2);
  if (width <= 0) return null;
  const left = Math.min(
    Math.max(areaRight - width - inset, areaLeft + inset),
    Math.max(inset, view.innerWidth - width - inset),
  );
  const barHeight = bar.getBoundingClientRect().height || 44;
  const viewport = surface.viewport.getBoundingClientRect();
  const anchorTop = viewport.height > 0 ? viewport.top : frame.top;
  const top = Math.max(8, Math.min(anchorTop + inset, view.innerHeight - barHeight - 8));
  return { top, left, width };
}

function SearchIcon(): ReactNode {
  return (
    <svg className={styles.searchIcon} aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.5 10.5 3.25 3.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ direction }: { readonly direction: 'up' | 'down' }): ReactNode {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d={direction === 'up' ? 'm4 10 4-4 4 4' : 'm4 6 4 4 4-4'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon(): ReactNode {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none">
      <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** The frame-wide browser-style Find bar for the active reading surface. */
export function FindOverlay({ find, t }: FindOverlayProps): ReactNode {
  const snapshot = useSyncExternalStore(find.subscribe, find.getSnapshot, find.getSnapshot);
  const barRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const handledFocusRequest = useRef(0);
  const noteId = useId();
  const [geometry, setGeometry] = useState<BarGeometry | null>(null);

  const focusQuery = (): void => {
    const input = inputRef.current;
    if (input === null) return;
    input.focus({ preventScroll: true });
    input.select();
  };

  // One capture-phase listener serves the page even while the bar is closed.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (isFindShortcut(event, document)) {
        if (!canStartFind(event.target, document) || !find.open(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key !== 'Escape' || !find.getSnapshot().open) return;
      if (!escapeDismissesFind(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      find.close();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [find]);

  useEffect(() => {
    if (!snapshot.open || geometry === null) return;
    if (handledFocusRequest.current === snapshot.focusRequest) return;
    handledFocusRequest.current = snapshot.focusRequest;
    focusQuery();
  }, [snapshot.open, snapshot.focusRequest, geometry]);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!snapshot.open || bar === null) {
      setGeometry(null);
      return;
    }
    const update = (): void => {
      const next = measureBar(find, bar);
      setGeometry((previous) => (sameGeometry(previous, next) ? previous : next));
    };
    update();
    window.addEventListener('resize', update);
    const timer = window.setInterval(update, 250);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(bar);
    const surface = find.getSurface();
    if (observer !== null && surface !== null) {
      const observed = new Set<Element>();
      for (const element of [surface.frame, surface.content, surface.viewport]) {
        if (observed.has(element)) continue;
        observed.add(element);
        observer.observe(element);
      }
    }
    return () => {
      window.removeEventListener('resize', update);
      window.clearInterval(timer);
      observer?.disconnect();
    };
  }, [snapshot.open, snapshot.surfaceVersion, find]);

  if (!snapshot.open) return null;

  const isFile = snapshot.target === 'file';
  const searchLabel = isFile ? t('labelFile') : t('label');
  const hasQuery = snapshot.query !== '';
  const hasMatches = snapshot.total > 0;
  const canStartSearch = hasQuery && !snapshot.searched;
  const canNavigate = hasMatches || canStartSearch;
  const position = hasMatches ? Math.max(0, snapshot.current) + 1 : 0;
  const visibleCount = snapshot.searched
    ? hasMatches
      ? t('count', { current: position, total: snapshot.total })
      : t('emptyCount')
    : null;
  const status = !snapshot.searched
    ? ''
    : hasMatches
      ? t('count', { current: position, total: snapshot.total })
      : t('noMatches');
  const barStyle: CSSProperties =
    geometry === null ? { visibility: 'hidden' } : { top: geometry.top, left: geometry.left, width: geometry.width };

  const onBarKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.stopPropagation();
    find.close();
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey) find.previous();
    else find.next();
  };

  return (
    <section
      ref={barRef}
      className={styles.bar}
      style={barStyle}
      role="search"
      aria-label={searchLabel}
      data-dshai-find=""
      onKeyDown={onBarKeyDown}
    >
      <div className={styles.row}>
        <SearchIcon />
        <input
          ref={inputRef}
          className={styles.input}
          type="text"
          role="searchbox"
          aria-label={searchLabel}
          aria-describedby={snapshot.partial ? noteId : undefined}
          placeholder={searchLabel}
          value={snapshot.query}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          enterKeyHint="search"
          onChange={(event) => {
            find.setQuery(event.target.value);
          }}
          onKeyDown={onInputKeyDown}
        />
        {visibleCount !== null && (
          <span className={`${styles.count}${hasMatches ? '' : ` ${styles.countEmpty}`}`} aria-hidden="true">
            {visibleCount}
          </span>
        )}
        <button
          className={styles.button}
          type="button"
          aria-label={t('previous')}
          disabled={!canNavigate}
          onClick={() => {
            find.previous();
            focusQuery();
          }}
        >
          <ChevronIcon direction="up" />
        </button>
        <button
          className={styles.button}
          type="button"
          aria-label={t('next')}
          disabled={!canNavigate}
          onClick={() => {
            find.next();
            focusQuery();
          }}
        >
          <ChevronIcon direction="down" />
        </button>
        <button
          className={`${styles.button} ${styles.closeButton}`}
          type="button"
          aria-label={t('close')}
          onClick={() => {
            find.close();
          }}
        >
          <CloseIcon />
        </button>
      </div>
      <span className={styles.visuallyHidden} role="status" aria-live="polite" aria-atomic="true">
        {status}
      </span>
      {snapshot.partial && (
        <div className={styles.meta}>
          <span id={noteId} className={styles.note} role="note">
            {t(isFile ? 'loadedFileOnly' : 'loadedOnly')}
          </span>
        </div>
      )}
    </section>
  );
}
