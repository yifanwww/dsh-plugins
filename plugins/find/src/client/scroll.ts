import type { ConversationMatch } from './conversation.js';

const READING_INSET = 16;

function scrollsVertically(element: HTMLElement): boolean {
  if (!(element.scrollHeight > element.clientHeight + 1)) return false;
  const view = element.ownerDocument.defaultView;
  if (view === null) return false;
  return /^(auto|scroll|overlay)$/.test(view.getComputedStyle(element).overflowY);
}

function readingBottom(scroller: DOMRect, composer: HTMLElement | null): number {
  if (composer !== null) {
    const composerRect = composer.getBoundingClientRect();
    if (composerRect.height > 0 && composerRect.top > scroller.top && composerRect.top < scroller.bottom) {
      return composerRect.top;
    }
  }
  return scroller.bottom;
}

/** Scroll one reading box just enough for the range to enter its padded band. */
function revealInBox(element: HTMLElement, range: Range, bottomEdge: number): void {
  const box = element.getBoundingClientRect();
  if (!(box.height > 0)) return;
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  const top = box.top + READING_INSET;
  const bottom = bottomEdge - READING_INSET;
  if (bottom <= top) return;
  if (rect.top < top) element.scrollTop += rect.top - top;
  else if (rect.bottom > bottom) element.scrollTop += rect.bottom - bottom;
}

/** Nested scrollable ancestors between the text and the conversation scrollport, innermost first. */
function nestedScrollers(match: ConversationMatch, scroller: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  let current = match.range.startContainer.parentElement;
  while (current !== null && current !== scroller) {
    if (scrollsVertically(current)) found.push(current);
    current = current.parentElement;
  }
  return found;
}

function clippedByNestedScroller(match: ConversationMatch, scroller: HTMLElement): boolean {
  for (const element of nestedScrollers(match, scroller)) {
    const box = element.getBoundingClientRect();
    if (!(box.height > 0)) continue;
    const rect = match.range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (rect.bottom <= box.top || rect.top >= box.bottom) return true;
  }
  return false;
}

/**
 * Choose the first match after the current selection boundary when one is
 * available, wrapping to the first match. Without a selection boundary, choose
 * the first match visible in the reading band, or the first one below it.
 * When no layout measurements exist (for example in jsdom), start at the top.
 */
export function pickInitialMatchIndex(
  matches: readonly ConversationMatch[],
  scroller: HTMLElement,
  composer: HTMLElement | null,
  anchor: Range | null = null,
): number {
  if (matches.length === 0) return -1;
  if (anchor !== null) {
    for (let index = 0; index < matches.length; index += 1) {
      const match = matches[index];
      if (match === undefined) continue;
      if (anchor.comparePoint(match.range.startContainer, match.range.startOffset) >= 0) return index;
    }
    return 0;
  }
  const box = scroller.getBoundingClientRect();
  if (!(box.width > 0 && box.height > 0)) return 0;
  const top = box.top + READING_INSET;
  const bottom = readingBottom(box, composer) - READING_INSET;
  if (bottom <= top) return 0;
  let firstBelow = -1;
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    if (match === undefined) continue;
    const rect = match.range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (rect.bottom > top && rect.top < bottom && !clippedByNestedScroller(match, scroller)) return index;
    if (rect.top >= bottom && firstBelow === -1) firstBelow = index;
  }
  return firstBelow === -1 ? 0 : firstBelow;
}

/**
 * Scroll just enough for the current match to enter the reading band.
 * The composer is sticky inside the scrollport, so the band stops above it.
 */
export function revealMatch(match: ConversationMatch, scroller: HTMLElement, composer: HTMLElement | null): void {
  const box = scroller.getBoundingClientRect();
  if (!(box.width > 0 && box.height > 0)) return;
  const rect = match.range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  for (const element of nestedScrollers(match, scroller)) {
    revealInBox(element, match.range, element.getBoundingClientRect().bottom);
  }
  const finalBox = scroller.getBoundingClientRect();
  revealInBox(scroller, match.range, readingBottom(finalBox, composer));
}
