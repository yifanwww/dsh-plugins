import type { HighlightApi, HighlightInstance } from '../highlight.js';

export interface FakeHighlights extends HighlightApi {
  readonly registryMap: Map<string, Range[]>;
  created: number;
}

/** A highlight registry stand-in that records the ranges assigned to each name. */
export function fakeHighlights(): FakeHighlights {
  const registryMap = new Map<string, Range[]>();
  const api: FakeHighlights = {
    registryMap,
    created: 0,
    registry: {
      set(name, highlight) {
        registryMap.set(name, (highlight as HighlightInstance & { ranges: Range[] }).ranges);
      },
      delete(name) {
        registryMap.delete(name);
      },
    },
    create(...ranges) {
      api.created += 1;
      return { ranges } as HighlightInstance & { ranges: Range[] };
    },
  };
  return api;
}

export interface ConversationFixture {
  readonly conversation: HTMLElement;
  readonly flow: HTMLElement;
  readonly scroller: HTMLElement;
  readonly composer: HTMLElement;
}

/** Build the stable conversation DOM anchors used by the adapter. */
export function setupConversation(flowHtml: string): ConversationFixture {
  document.body.innerHTML = [
    '<div data-conversation-content data-conversation-variant="main" data-conversation-session="session-1">',
    '<div data-conversation-scroll>',
    `<div data-chat-flow>${flowHtml}</div>`,
    '<div data-conversation-region="composer"><div contenteditable="true">Draft message</div></div>',
    '</div>',
    '</div>',
  ].join('');
  const conversation = document.querySelector<HTMLElement>('[data-conversation-content]');
  const flow = document.querySelector<HTMLElement>('[data-chat-flow]');
  const scroller = document.querySelector<HTMLElement>('[data-conversation-scroll]');
  const composer = document.querySelector<HTMLElement>('[data-conversation-region="composer"]');
  if (conversation === null || flow === null || scroller === null || composer === null) {
    throw new Error('test fixture did not create the conversation DOM');
  }
  return { conversation, flow, scroller, composer };
}

export function flowRow(key: string, html: string): string {
  return `<div data-chat-flow-key="${key}"><p>${html}</p></div>`;
}

export interface FilePreviewFixture {
  readonly pane: HTMLElement;
  readonly preview: HTMLElement;
  readonly body: HTMLElement;
  readonly path: HTMLElement;
}

export const FILE_URL = 'dsh-resource://file/session/session-1/README.md';
export const FILE_PATH = 'C:/work/README.md';

export interface FilePreviewOptions {
  readonly path?: string;
  readonly url?: string;
  readonly partial?: boolean;
}

/** Build the loaded text-preview shell with the same anchors dsh renders. */
export function filePreviewMarkup(contentHtml: string, options: FilePreviewOptions = {}): string {
  const path = options.path ?? FILE_PATH;
  const url = options.url ?? FILE_URL;
  return [
    `<div data-textpreview-state="text" data-textpreview-url="${url}">`,
    `<span data-textpreview-path title="${path}">${path}</span>`,
    `<div data-textpreview-body>${contentHtml}`,
    options.partial === true ? '<button type="button" data-textpreview-more>Load more</button>' : '',
    '</div>',
    '</div>',
  ].join('');
}

function filePreviewFixtureIn(root: ParentNode): FilePreviewFixture {
  const pane = root.querySelector<HTMLElement>('[data-dockkit-pane]');
  const preview = root.querySelector<HTMLElement>('[data-textpreview-state="text"]');
  const body = preview?.querySelector<HTMLElement>('[data-textpreview-body]') ?? null;
  const path = preview?.querySelector<HTMLElement>('[data-textpreview-path]') ?? null;
  if (pane === null || preview === null || body === null || path === null) {
    throw new Error('test fixture did not create the file preview DOM');
  }
  return { pane, preview, body, path };
}

/** Render one text preview inside a right-sidebar pane and return its anchors. */
export function setupFilePreview(contentHtml: string, options: FilePreviewOptions = {}): FilePreviewFixture {
  document.body.innerHTML = [
    '<div data-rightbar-col>',
    '<div data-sidebar-right-session="session-1">',
    '<div data-sidebar-right-panel="push">',
    '<section data-dockkit-pane="pane-1" data-dockkit-pane-active>',
    filePreviewMarkup(contentHtml, options),
    '</section>',
    '</div>',
    '</div>',
    '</div>',
  ].join('');
  return filePreviewFixtureIn(document);
}

/** Add a second reading surface beside the conversation already in the document. */
export function addFilePreview(contentHtml: string, options: FilePreviewOptions = {}): FilePreviewFixture {
  const rightbar = document.createElement('div');
  rightbar.setAttribute('data-rightbar-col', '');
  rightbar.innerHTML = [
    '<div data-sidebar-right-session="session-1">',
    '<div data-sidebar-right-panel="push">',
    '<section data-dockkit-pane="pane-1" data-dockkit-pane-active>',
    filePreviewMarkup(contentHtml, options),
    '</section>',
    '</div>',
    '</div>',
  ].join('');
  document.body.append(rightbar);
  return filePreviewFixtureIn(rightbar);
}

/** A plain-text renderer body with the loaded line anchors. */
export function plainTextPreview(lines: readonly string[]): string {
  return [
    '<div data-textpreview-plain><pre>',
    ...lines.map(
      (line, index) =>
        `<div data-textpreview-line="${index + 1}">${line}${index === lines.length - 1 ? '' : '\n'}</div>`,
    ),
    '</pre></div>',
  ].join('');
}

/** The default syntax-highlighted Code renderer, including its fixed toolbar. */
export function codePreview(lines: readonly string[]): string {
  return [
    '<div data-code-preview>',
    '<div class="code-toolbar"><span class="language">TypeScript</span><button type="button">Copy</button></div>',
    '<div data-code-block-content><pre><code>',
    ...lines.flatMap((line, index) => [index === 0 ? '' : '\n', `<span class="line">${line}</span>`]),
    '</code></pre></div>',
    '</div>',
  ].join('');
}

export function domRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    width,
    height,
    top,
    left,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect;
}

/** jsdom has no Range layout; install a throwaway implementation for a test. */
export function installRangeRects(rectFor: (range: Range) => DOMRect): () => void {
  const prototype = Range.prototype as Range & {
    getBoundingClientRect?: () => DOMRect;
  };
  const previous = Object.getOwnPropertyDescriptor(prototype, 'getBoundingClientRect');
  Object.defineProperty(prototype, 'getBoundingClientRect', {
    configurable: true,
    value(this: Range) {
      return rectFor(this);
    },
  });
  return () => {
    if (previous === undefined) Reflect.deleteProperty(prototype, 'getBoundingClientRect');
    else Object.defineProperty(prototype, 'getBoundingClientRect', previous);
  };
}

/** Select part of a text node in the current jsdom document. */
export function selectText(node: Text, start = 0, end = node.data.length): void {
  const selection = window.getSelection();
  if (selection === null) throw new Error('test environment has no selection');
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  selection.removeAllRanges();
  selection.addRange(range);
}
