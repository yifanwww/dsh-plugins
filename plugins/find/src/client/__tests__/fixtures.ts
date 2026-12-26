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
