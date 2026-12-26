import { collectSearchBlocks, findMatchesInBlocks } from './text-search.js';
import type { SearchBlock, SearchMatch } from './text-search.js';
import type { ConversationFindSurface } from './surface.js';

export { collectSearchBlocks, findMatchesInBlocks } from './text-search.js';
export type { SearchBlock, SearchMatch as ConversationMatch } from './text-search.js';

const CONVERSATION_SELECTOR = '[data-conversation-content]';
const FLOW_SELECTOR = '[data-chat-flow]';
const SCROLLER_SELECTOR = '[data-conversation-scroll]';
const COMPOSER_SELECTOR = '[data-conversation-region="composer"]';
const HISTORY_SELECTOR = '[data-chat-history]';

export interface ConversationSurface {
  readonly conversation: HTMLElement;
  readonly flow: HTMLElement;
  readonly scroller: HTMLElement;
  readonly composer: HTMLElement | null;
  /** The Chat view still exposes a history control, so older messages are not represented. */
  readonly partial: boolean;
}

/** Whether an element and its ancestors are displayed in the current page. */
export function isRendered(element: Element): boolean {
  if (!element.isConnected) return false;
  const view = element.ownerDocument.defaultView;
  if (view === null) return false;
  const checkVisibility = (element as Element & { checkVisibility?: () => boolean }).checkVisibility;
  if (typeof checkVisibility === 'function' && !checkVisibility.call(element)) return false;
  for (let current: Element | null = element; current !== null; current = current.parentElement) {
    if (current.hasAttribute('hidden') || current.hasAttribute('inert')) return false;
    const style = view.getComputedStyle(current);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
      return false;
    }
  }
  return true;
}

/**
 * Resolve the active conversation surface from the rendered DOM.
 *
 * The main conversation is preferred over an embedded copy. Text and offsets
 * come from the Chat view's flow, never from the composer or sidebar.
 */
export function findConversationSurface(doc: Document): ConversationSurface | null {
  const contents = Array.from(doc.querySelectorAll<HTMLElement>(CONVERSATION_SELECTOR));
  const main = contents.filter((element) => element.getAttribute('data-conversation-variant') === 'main');
  const mainSet = new Set(main);
  for (const conversation of [...main, ...contents.filter((element) => !mainSet.has(element))]) {
    if (!isRendered(conversation)) continue;
    const flow = conversation.querySelector<HTMLElement>(FLOW_SELECTOR);
    if (flow === null || !isRendered(flow)) continue;
    const scroller = conversation.querySelector<HTMLElement>(SCROLLER_SELECTOR) ?? conversation;
    const composer = conversation.querySelector<HTMLElement>(COMPOSER_SELECTOR);
    return {
      conversation,
      flow,
      scroller,
      composer,
      partial: conversation.querySelector(HISTORY_SELECTOR) !== null,
    };
  }
  return null;
}

/** Adapt the conversation DOM surface to the shared Find controller contract. */
export function asFindSurface(surface: ConversationSurface): ConversationFindSurface {
  return {
    kind: 'conversation',
    frame: surface.conversation,
    content: surface.flow,
    viewport: surface.conversation,
    scroller: surface.scroller,
    composer: surface.composer,
    observeRoot: surface.flow,
    partial: surface.partial,
    id: '',
  };
}

/**
 * Find literal, case-insensitive substring matches in rendered conversation text.
 */
export function findConversationMatches(flow: HTMLElement, query: string): SearchMatch[] {
  const blocks: SearchBlock[] = collectSearchBlocks(flow);
  return findMatchesInBlocks(blocks, query);
}
