const CONVERSATION_SELECTOR = '[data-conversation-content]';
const FLOW_SELECTOR = '[data-chat-flow]';
const SCROLLER_SELECTOR = '[data-conversation-scroll]';
const COMPOSER_SELECTOR = '[data-conversation-region="composer"]';
const HISTORY_SELECTOR = '[data-chat-history]';

const IGNORED_SUBTREE_SELECTOR = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'button',
  'input',
  'select',
  'textarea',
  'option',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="menuitem"]',
  '[role="toolbar"]',
  '[role="tooltip"]',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  HISTORY_SELECTOR,
  '[data-text-interaction-surface]',
  '[data-find-ignore]',
  '.katex-mathml',
].join(', ');

const INLINE_DISPLAYS = new Set([
  'inline',
  'contents',
  'ruby',
  'ruby-base',
  'ruby-text',
  'ruby-base-container',
  'ruby-text-container',
]);

// File mentions and file links are buttons embedded in Markdown prose. They
// carry reading text even though the DOM uses a button for the file action.
// Keep the current module-class suffix from dsh 0.3.0-rc.5 when opting them in.
const CONTENT_BUTTON_SELECTOR = 'button[class*="fileMention"], button[class*="fileLink"]';

/** The visually-hidden pattern used for screen-reader-only status copy. */
function isVisuallyHidden(style: CSSStyleDeclaration): boolean {
  if (style.position !== 'absolute' && style.position !== 'fixed') return false;
  const width = Number.parseFloat(style.width);
  const height = Number.parseFloat(style.height);
  return width <= 1 && height <= 1 && style.overflow === 'hidden';
}

export interface ConversationSurface {
  readonly conversation: HTMLElement;
  readonly flow: HTMLElement;
  readonly scroller: HTMLElement;
  readonly composer: HTMLElement | null;
  /** The Chat view still exposes a history control, so older messages are not represented. */
  readonly partial: boolean;
}

interface TextPiece {
  readonly node: Text;
  readonly start: number;
  readonly end: number;
}

export interface SearchBlock {
  readonly text: string;
  readonly pieces: readonly TextPiece[];
  readonly ownerKey: string | null;
  readonly ownerOffset: number;
}

export interface ConversationMatch {
  readonly range: Range;
  /** Position in the current match list. */
  readonly index: number;
  /** Stable key of the rendered flow row that owns the match. */
  readonly ownerKey: string | null;
  /** Text position within the owner row, used to keep a match selected after a refresh. */
  readonly ownerOffset: number;
  readonly blockIndex: number;
  readonly ordinal: number;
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

/**
 * Collect rendered inline runs from the chat flow.
 *
 * Text stays joined across inline elements so emphasis and links do not split
 * a word. Block boundaries and `<br>` start a new run, preventing a match from
 * spanning unrelated paragraphs or messages. Interactive and decorative chrome
 * is excluded from the searchable text.
 */
export function collectSearchBlocks(flow: HTMLElement): SearchBlock[] {
  const view = flow.ownerDocument.defaultView;
  if (view === null) return [];
  const styles = new WeakMap<Element, CSSStyleDeclaration>();
  const styleOf = (element: Element): CSSStyleDeclaration => {
    let style = styles.get(element);
    if (style === undefined) {
      style = view.getComputedStyle(element);
      styles.set(element, style);
    }
    return style;
  };
  const blocks: SearchBlock[] = [];
  const ownerOffsets = new Map<string, number>();
  let active: { text: string; pieces: TextPiece[] } | null = null;

  const flush = (): void => {
    if (active === null) return;
    if (active.text.length > 0) {
      const ownerElement = active.pieces[0]?.node.parentElement?.closest<HTMLElement>('[data-chat-flow-key]') ?? null;
      const ownerKey = ownerElement?.getAttribute('data-chat-flow-key') ?? null;
      let ownerOffset = 0;
      if (ownerKey !== null) {
        ownerOffset = ownerOffsets.get(ownerKey) ?? 0;
        ownerOffsets.set(ownerKey, ownerOffset + active.text.length + 1);
      }
      blocks.push({ text: active.text, pieces: active.pieces, ownerKey, ownerOffset });
    }
    active = null;
  };

  const appendText = (node: Text): void => {
    const value = node.data;
    if (value.length === 0) return;
    if (active === null) active = { text: '', pieces: [] };
    const start = active.text.length;
    active.text += value;
    active.pieces.push({ node, start, end: active.text.length });
  };

  const visit = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      appendText(node as Text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    const style = styleOf(element);
    const boundary = !INLINE_DISPLAYS.has(style.display);
    const contentButton = element.matches(CONTENT_BUTTON_SELECTOR);
    if (element.matches(IGNORED_SUBTREE_SELECTOR) && !contentButton) {
      if (boundary) flush();
      return;
    }
    if (
      element.hasAttribute('hidden') ||
      element.hasAttribute('inert') ||
      isVisuallyHidden(style) ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.visibility === 'collapse'
    ) {
      return;
    }
    if (element.tagName === 'BR') {
      flush();
      return;
    }
    if (boundary) flush();
    for (const child of element.childNodes) visit(child);
    if (boundary) flush();
  };

  visit(flow);
  flush();
  return blocks;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function rangeForMatch(block: SearchBlock, start: number, end: number): Range | null {
  let startPiece: TextPiece | undefined;
  let endPiece: TextPiece | undefined;
  for (const piece of block.pieces) {
    if (startPiece === undefined && start >= piece.start && start < piece.end) startPiece = piece;
    if (end > piece.start && end <= piece.end) {
      endPiece = piece;
      break;
    }
  }
  if (startPiece === undefined || endPiece === undefined) return null;
  const document = startPiece.node.ownerDocument;
  const range = document.createRange();
  range.setStart(startPiece.node, start - startPiece.start);
  range.setEnd(endPiece.node, end - endPiece.start);
  return range;
}

/**
 * Find literal, case-insensitive substring matches in already collected runs.
 * Callers can reuse the runs while only the query changes.
 */
export function findMatchesInBlocks(blocks: readonly SearchBlock[], query: string): ConversationMatch[] {
  if (query === '') return [];
  const pattern = new RegExp(escapeRegExp(query), 'giu');
  const matches: ConversationMatch[] = [];
  for (let blockIndex = 0; blockIndex < blocks.length; blockIndex += 1) {
    const block = blocks[blockIndex];
    if (block === undefined) continue;
    pattern.lastIndex = 0;
    let ordinal = 0;
    for (let result = pattern.exec(block.text); result !== null; result = pattern.exec(block.text)) {
      if (result[0].length === 0) {
        pattern.lastIndex += 1;
        continue;
      }
      const start = result.index;
      const end = start + result[0].length;
      const range = rangeForMatch(block, start, end);
      if (range === null) continue;
      matches.push({
        range,
        index: matches.length,
        ownerKey: block.ownerKey,
        ownerOffset: block.ownerOffset + start,
        blockIndex,
        ordinal,
      });
      ordinal += 1;
    }
  }
  return matches;
}

/**
 * Find literal, case-insensitive substring matches in rendered conversation text.
 */
export function findConversationMatches(flow: HTMLElement, query: string): ConversationMatch[] {
  return findMatchesInBlocks(collectSearchBlocks(flow), query);
}
