import { collectSearchBlocks, findConversationSurface, findMatchesInBlocks } from './conversation.js';
import type { ConversationMatch, ConversationSurface, SearchBlock } from './conversation.js';
import { applyHighlights, clearHighlights, resolveHighlightApi } from './highlight.js';
import type { HighlightApi } from './highlight.js';
import { pickInitialMatchIndex, revealMatch } from './scroll.js';
import { FIND_BAR_SELECTOR } from './shortcut.js';

export interface FindState {
  readonly open: boolean;
  readonly query: string;
  /** Whether the current query has actually been searched. Reopening with a retained query keeps this false. */
  readonly searched: boolean;
  /** Zero-based current match, or -1 while there is no match. */
  readonly current: number;
  /** Active result count, or the passive preview count while `searched` is false. */
  readonly total: number;
  /** The conversation has older messages that are not represented in the DOM. */
  readonly partial: boolean;
  /** Incremented whenever the shortcut asks the bar to focus and select its query. */
  readonly focusRequest: number;
}

export interface FindControllerOptions {
  /** Override the browser highlight implementation; `null` disables painting. */
  readonly highlights?: HighlightApi | null;
  readonly debounceMs?: number;
}

type SearchMode = 'fresh' | 'refresh';

/**
 * Keep the match selected by its owner row and offset when content changes.
 * If that row is gone, fall back to the same position in the result list.
 */
export function preservedMatchIndex(
  matches: readonly ConversationMatch[],
  previous: ConversationMatch,
  previousIndex: number,
): number {
  if (matches.length === 0) return -1;
  if (previous.ownerKey !== null) {
    let sameOwner = -1;
    let sameOwnerDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < matches.length; index += 1) {
      const candidate = matches[index];
      if (candidate === undefined || candidate.ownerKey !== previous.ownerKey) continue;
      const distance = Math.abs(candidate.ownerOffset - previous.ownerOffset);
      if (distance < sameOwnerDistance) {
        sameOwner = index;
        sameOwnerDistance = distance;
      }
    }
    if (sameOwner >= 0) return sameOwner;
  }
  let nearest = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < matches.length; index += 1) {
    const distance = Math.abs(index - previousIndex);
    if (distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * Browser-side Find state and DOM effects for the rendered conversation.
 * React subscribes to it; it has no dependency on the slot framework.
 */
export class FindController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly highlightApi: HighlightApi | null;
  private readonly debounceMs: number;
  private readonly listeners = new Set<() => void>();
  private state: FindState = {
    open: false,
    query: '',
    searched: false,
    current: -1,
    total: 0,
    partial: false,
    focusRequest: 0,
  };
  private surface: ConversationSurface | null = null;
  private blocks: SearchBlock[] | null = null;
  private blocksFlow: HTMLElement | null = null;
  private matches: ConversationMatch[] = [];
  private currentMatch: ConversationMatch | null = null;
  private searchAnchor: Range | null = null;
  private previousFocus: HTMLElement | null = null;
  private observer: MutationObserver | null = null;
  private refreshTimer: number | undefined;
  private livenessTimer: number | undefined;
  private disposed = false;

  constructor(doc: Document, win: Window, options: FindControllerOptions = {}) {
    this.doc = doc;
    this.win = win;
    this.highlightApi = options.highlights === undefined ? resolveHighlightApi(win) : options.highlights;
    this.debounceMs = options.debounceMs ?? 180;
  }

  readonly getSnapshot = (): FindState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private readonly onSelectionChange = (): void => {
    if (this.state.open && this.surface !== null) this.captureSelectionAnchor(this.surface);
  };

  getSurface(): ConversationSurface | null {
    return this.surface;
  }

  /**
   * Open Find in the active conversation, or ask the already-open bar to focus
   * and select its query. Returns false when there is no rendered conversation.
   */
  open(): boolean {
    if (this.disposed) return false;
    if (this.state.open) {
      if (this.surface !== null) this.captureSelectionAnchor(this.surface);
      this.update({ focusRequest: this.state.focusRequest + 1 });
      return true;
    }
    const surface = findConversationSurface(this.doc);
    if (surface === null) return false;
    this.surface = surface;
    this.blocks = null;
    this.blocksFlow = null;
    this.searchAnchor = null;
    const active = this.doc.activeElement;
    this.previousFocus = active instanceof HTMLElement ? active : null;
    this.captureSelectionAnchor(surface);
    this.observe(surface);
    this.update({
      open: true,
      searched: false,
      current: -1,
      total: 0,
      partial: surface.partial,
      focusRequest: this.state.focusRequest + 1,
    });
    this.previewQuery(surface);
    return true;
  }

  close(options: { restoreFocus?: boolean } = {}): void {
    if (!this.state.open) return;
    const restore = options.restoreFocus !== false && this.focusIsInBar();
    const focus = this.previousFocus;
    this.previousFocus = null;
    this.stopObserving();
    this.clearMatches();
    this.blocks = null;
    this.blocksFlow = null;
    this.searchAnchor = null;
    this.surface = null;
    this.update({ open: false, searched: false, current: -1, total: 0, partial: false });
    if (restore && focus !== null && focus.isConnected) {
      focus.focus({ preventScroll: true });
    }
  }

  setQuery(query: string): void {
    if (this.disposed || !this.state.open) return;
    this.update({ query });
    this.search('fresh');
  }

  next(): void {
    this.move(1);
  }

  previous(): void {
    this.move(-1);
  }

  dispose(): void {
    if (this.disposed) return;
    this.close({ restoreFocus: false });
    this.disposed = true;
    this.listeners.clear();
  }

  private update(patch: Partial<FindState>): void {
    const next = { ...this.state, ...patch };
    let changed = false;
    for (const key of Object.keys(patch) as Array<keyof FindState>) {
      if (next[key] !== this.state[key]) changed = true;
    }
    if (!changed) return;
    this.state = next;
    for (const listener of [...this.listeners]) listener();
  }

  private focusIsInBar(): boolean {
    const active = this.doc.activeElement;
    return active !== null && active.closest(FIND_BAR_SELECTOR) !== null;
  }

  private clearMatches(): void {
    this.matches = [];
    this.currentMatch = null;
    clearHighlights(this.highlightApi);
  }

  private captureSelectionAnchor(surface: ConversationSurface): void {
    const selection = this.doc.getSelection();
    if (selection === null || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (!surface.flow.contains(range.startContainer) || !surface.flow.contains(range.endContainer)) return;
    const anchor = range.cloneRange();
    anchor.collapse(false);
    this.searchAnchor = anchor;
  }

  private matchesFor(surface: ConversationSurface): ConversationMatch[] {
    let blocks = this.blocks;
    if (blocks === null || this.blocksFlow !== surface.flow) {
      blocks = collectSearchBlocks(surface.flow);
      this.blocks = blocks;
      this.blocksFlow = surface.flow;
    }
    return findMatchesInBlocks(blocks, this.state.query);
  }

  /** Highlight matches for a retained query without making it an active search. */
  private previewQuery(surface: ConversationSurface): void {
    if (this.state.query === '') {
      this.clearMatches();
      this.update({ searched: false, current: -1, total: 0, partial: surface.partial });
      return;
    }
    const matches = this.matchesFor(surface);
    this.matches = matches;
    this.currentMatch = null;
    applyHighlights(this.highlightApi, matches, -1);
    this.update({
      searched: false,
      current: -1,
      total: matches.length,
      partial: surface.partial,
    });
  }

  private validSearchAnchor(surface: ConversationSurface): Range | null {
    const anchor = this.searchAnchor;
    if (anchor === null) return null;
    if (anchor.startContainer.isConnected && surface.flow.contains(anchor.startContainer)) return anchor;
    this.searchAnchor = null;
    return null;
  }

  private move(delta: 1 | -1): void {
    if (!this.state.open) return;
    if (!this.state.searched) {
      if (this.state.query !== '') this.search('fresh');
      return;
    }
    if (this.state.total === 0) return;
    const total = this.state.total;
    const current = Math.max(0, this.state.current);
    const index = (current + delta + total) % total;
    const match = this.matches[index];
    if (match === undefined) return;
    this.currentMatch = match;
    applyHighlights(this.highlightApi, this.matches, index);
    const surface = this.surface;
    if (surface !== null) revealMatch(match, surface.scroller, surface.composer);
    this.update({ current: index });
  }

  private search(mode: SearchMode): void {
    const surface = this.surface;
    if (!this.state.open || surface === null) return;
    const currentSurface = findConversationSurface(this.doc);
    if (
      currentSurface === null ||
      currentSurface.conversation !== surface.conversation ||
      currentSurface.flow !== surface.flow
    ) {
      this.close({ restoreFocus: false });
      return;
    }
    this.surface = currentSurface;
    if (mode === 'refresh' && !this.state.searched) {
      this.previewQuery(currentSurface);
      return;
    }
    const query = this.state.query;
    if (query === '') {
      this.clearMatches();
      this.update({ searched: false, current: -1, total: 0, partial: currentSurface.partial });
      return;
    }
    const previousMatch = this.currentMatch;
    const previousIndex = this.state.current;
    const matches = this.matchesFor(currentSurface);
    let index = -1;
    if (matches.length > 0) {
      index =
        mode === 'refresh' && previousMatch !== null
          ? preservedMatchIndex(matches, previousMatch, previousIndex)
          : pickInitialMatchIndex(
              matches,
              currentSurface.scroller,
              currentSurface.composer,
              this.validSearchAnchor(currentSurface),
            );
      if (index < 0) index = 0;
    }
    this.matches = matches;
    this.currentMatch = index >= 0 ? (matches[index] ?? null) : null;
    applyHighlights(this.highlightApi, matches, index);
    const match = index >= 0 ? matches[index] : undefined;
    if (mode === 'fresh' && match !== undefined) {
      revealMatch(match, currentSurface.scroller, currentSurface.composer);
    }
    this.update({ searched: true, current: index, total: matches.length, partial: currentSurface.partial });
  }

  private scheduleRefresh(): void {
    if (this.disposed || !this.state.open) return;
    if (this.refreshTimer !== undefined) this.win.clearTimeout(this.refreshTimer);
    this.refreshTimer = this.win.setTimeout(() => {
      this.refreshTimer = undefined;
      if (this.state.open && !this.disposed) this.search('refresh');
    }, this.debounceMs);
  }

  private observe(surface: ConversationSurface): void {
    this.doc.addEventListener('selectionchange', this.onSelectionChange);
    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(() => {
        this.blocks = null;
        this.scheduleRefresh();
      });
      this.observer.observe(surface.flow, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['hidden', 'style', 'class', 'aria-expanded', 'open'],
      });
    }
    this.livenessTimer = this.win.setInterval(() => {
      if (!this.state.open || this.surface === null) return;
      const current = findConversationSurface(this.doc);
      if (
        current === null ||
        current.conversation !== this.surface.conversation ||
        current.flow !== this.surface.flow
      ) {
        this.close({ restoreFocus: false });
      }
    }, 500);
  }

  private stopObserving(): void {
    this.doc.removeEventListener('selectionchange', this.onSelectionChange);
    this.observer?.disconnect();
    this.observer = null;
    if (this.refreshTimer !== undefined) {
      this.win.clearTimeout(this.refreshTimer);
      this.refreshTimer = undefined;
    }
    if (this.livenessTimer !== undefined) {
      this.win.clearInterval(this.livenessTimer);
      this.livenessTimer = undefined;
    }
  }
}
