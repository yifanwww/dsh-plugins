// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { FindController, preservedMatchIndex } from '../controller.js';
import { CURRENT_HIGHLIGHT_NAME, MATCH_HIGHLIGHT_NAME } from '../highlight.js';
import type { ConversationMatch } from '../conversation.js';
import { domRect, fakeHighlights, flowRow, installRangeRects, selectText, setupConversation } from './fixtures.js';

let restoreRects: (() => void) | undefined;

afterEach(() => {
  restoreRects?.();
  restoreRects = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.getSelection()?.removeAllRanges();
  document.body.innerHTML = '';
});

function installZeroRects(): void {
  restoreRects = installRangeRects(
    () =>
      ({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        toJSON: () => ({}),
      }) as DOMRect,
  );
}

function currentRange(highlights: ReturnType<typeof fakeHighlights>): Range | undefined {
  return highlights.registryMap.get(CURRENT_HIGHLIGHT_NAME)?.[0];
}

function putCaret(text: Text, offset: number): void {
  const selection = window.getSelection();
  if (selection === null) throw new Error('test environment has no selection');
  const range = document.createRange();
  range.setStart(text, offset);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

test('opens on the conversation, counts matches, wraps navigation and clears on close', () => {
  installZeroRects();
  setupConversation(`${flowRow('m1', 'one and one')}${flowRow('m2', 'one')}`);
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({ open: true, total: 0 });
  controller.setQuery('one');
  expect(controller.getSnapshot()).toMatchObject({ current: 0, total: 3 });
  expect(highlights.registryMap.get(MATCH_HIGHLIGHT_NAME)).toHaveLength(2);
  expect(currentRange(highlights)?.toString()).toBe('one');

  controller.next();
  expect(controller.getSnapshot().current).toBe(1);
  controller.next();
  controller.next();
  expect(controller.getSnapshot().current).toBe(0);
  controller.previous();
  expect(controller.getSnapshot().current).toBe(2);
  expect(highlights.registryMap.get(MATCH_HIGHLIGHT_NAME)).toHaveLength(2);
  expect(
    currentRange(highlights)
      ?.startContainer.parentElement?.closest('[data-chat-flow-key]')
      ?.getAttribute('data-chat-flow-key'),
  ).toBe('m2');

  controller.setQuery('absent');
  expect(controller.getSnapshot()).toMatchObject({ current: -1, total: 0 });
  expect(highlights.registryMap.size).toBe(0);
  controller.setQuery('');
  expect(controller.getSnapshot()).toMatchObject({ current: -1, total: 0 });
  controller.close();
  expect(controller.getSnapshot()).toMatchObject({ open: false, total: 0, current: -1 });
  expect(highlights.registryMap.size).toBe(0);
});

test('reopening with a retained query stays idle until a search is triggered', () => {
  const { scroller } = setupConversation(`${flowRow('m1', 'needle one')}${flowRow('m2', 'needle two')}`);
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  restoreRects = installRangeRects(() => domRect(10, 800, 40, 20));
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  controller.open();
  controller.setQuery('needle');
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 2 });
  expect(scroller.scrollTop).toBeGreaterThan(0);

  controller.close();
  scroller.scrollTop = 0;
  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    open: true,
    query: 'needle',
    searched: false,
    current: -1,
    total: 2,
  });
  expect(highlights.registryMap.get(MATCH_HIGHLIGHT_NAME)).toHaveLength(2);
  expect(highlights.registryMap.get(CURRENT_HIGHLIGHT_NAME)).toBeUndefined();
  expect(scroller.scrollTop).toBe(0);

  controller.open();
  expect(controller.getSnapshot()).toMatchObject({ searched: false, total: 2 });

  controller.next();
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 2 });
  expect(scroller.scrollTop).toBeGreaterThan(0);
  expect(highlights.registryMap.size).toBe(2);
});

test('a fresh search starts after the caret in the conversation, then wraps', () => {
  installZeroRects();
  const { flow } = setupConversation(flowRow('m1', 'one two one two one'));
  const text = flow.querySelector('p')?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the conversation text');
  putCaret(text, 9);

  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  controller.open();
  controller.setQuery('one');
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 2, total: 3 });
  expect(currentRange(highlights)?.startOffset).toBe(16);

  controller.close();
  putCaret(text, text.data.length);
  controller.open();
  controller.setQuery('three');
  controller.setQuery('one');
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 3 });
  expect(currentRange(highlights)?.startOffset).toBe(0);
});

test('opens with selected conversation text as the query, previews it and searches after the selection', () => {
  const { scroller, flow } = setupConversation(`${flowRow('m1', 'needle one')}${flowRow('m2', 'needle two')}`);
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  restoreRects = installRangeRects(() => domRect(10, 800, 40, 20));
  const text = flow.querySelector('[data-chat-flow-key="m1"] p')?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the conversation text');
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  controller.open();
  controller.setQuery('one');
  controller.close();
  scroller.scrollTop = 0;

  selectText(text, 0, 6);
  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    open: true,
    query: 'needle',
    searched: false,
    current: -1,
    total: 2,
  });
  expect(highlights.registryMap.get(MATCH_HIGHLIGHT_NAME)).toHaveLength(2);
  expect(highlights.registryMap.get(CURRENT_HIGHLIGHT_NAME)).toBeUndefined();
  expect(scroller.scrollTop).toBe(0);

  controller.next();
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 1, total: 2 });
  expect(scroller.scrollTop).toBeGreaterThan(0);
});

test('a selection made in the conversation replaces the query of the open bar', () => {
  installZeroRects();
  const { flow } = setupConversation(flowRow('m1', 'needle alpha needle'));
  const text = flow.querySelector('p')?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the conversation text');
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  controller.open();
  controller.setQuery('needle');

  selectText(text, 7, 12);
  expect(controller.open(flow)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    open: true,
    query: 'alpha',
    searched: false,
    current: -1,
    total: 1,
  });
  expect(highlights.registryMap.get(CURRENT_HIGHLIGHT_NAME)).toBeUndefined();
});

test('a collapsed or composer selection does not replace a retained query', () => {
  installZeroRects();
  const { flow, composer } = setupConversation(flowRow('m1', 'needle in conversation'));
  const text = flow.querySelector('p')?.firstChild;
  const draft = composer.querySelector('div')?.firstChild;
  if (!(text instanceof Text) || !(draft instanceof Text)) {
    throw new Error('test fixture did not create conversation and composer text');
  }
  const controller = new FindController(document, window, { highlights: null });
  controller.open();
  controller.setQuery('needle');
  controller.close();

  putCaret(text, 2);
  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({ query: 'needle', searched: false, total: 1 });
  controller.close();

  selectText(draft, 0, 5);
  expect(controller.open(composer)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({ query: 'needle', searched: false, total: 1 });
});

test('normalizes a multi-line selection into one query line', () => {
  installZeroRects();
  const { flow } = setupConversation(flowRow('m1', '  needle  \n  '));
  const text = flow.querySelector('p')?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the conversation text');
  selectText(text);
  const controller = new FindController(document, window, { highlights: null });

  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({ query: 'needle', searched: false, total: 1 });
});

test('captures a conversation selection made while the bar is already open', () => {
  installZeroRects();
  const { flow } = setupConversation(flowRow('m1', 'one two one two one'));
  const text = flow.querySelector('p')?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the conversation text');
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  controller.open();
  putCaret(text, 9);
  document.dispatchEvent(new Event('selectionchange'));
  controller.setQuery('one');
  expect(controller.getSnapshot()).toMatchObject({ current: 2, total: 3 });
  expect(currentRange(highlights)?.startOffset).toBe(16);
});

test('an idle retained query does not search when the conversation content changes', async () => {
  vi.useFakeTimers();
  installZeroRects();
  setupConversation(flowRow('m1', 'start needle'));
  const controller = new FindController(document, window, { highlights: null, debounceMs: 25 });
  controller.open();
  controller.setQuery('needle');
  controller.close();
  controller.open();

  const paragraph = document.querySelector('[data-chat-flow-key="m1"] p');
  if (paragraph === null) throw new Error('test fixture did not create the conversation row');
  paragraph.append(document.createTextNode(' needle'));
  await Promise.resolve();
  await Promise.resolve();
  vi.advanceTimersByTime(25);
  expect(controller.getSnapshot()).toMatchObject({ searched: false, total: 2, current: -1 });

  controller.next();
  expect(controller.getSnapshot()).toMatchObject({ searched: true, total: 2, current: 0 });
});

test('returns false without a conversation and marks partial history', () => {
  installZeroRects();
  const controller = new FindController(document, window, { highlights: null });
  expect(controller.open()).toBe(false);
  setupConversation(`${flowRow('m1', 'Loaded text')}<div data-chat-history>Load older</div>`);
  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot().partial).toBe(true);
  controller.setQuery('older');
  expect(controller.getSnapshot().total).toBe(0);
  controller.close();
});

test('restores the previous focus only when it is still in the bar', () => {
  installZeroRects();
  setupConversation(flowRow('m1', 'Text'));
  const button = document.createElement('button');
  document.body.append(button);
  button.focus();
  const controller = new FindController(document, window, { highlights: null });
  controller.open();
  expect(document.activeElement).toBe(button);
  const input = document.createElement('input');
  input.setAttribute('data-dshai-find', '');
  document.body.append(input);
  input.focus();
  controller.close();
  expect(document.activeElement).toBe(button);
  input.remove();
  controller.open();
  input.focus();
  controller.close();
  expect(document.activeElement).toBe(button);
});

test('recomputes debounced content changes and keeps the current owner row', async () => {
  vi.useFakeTimers();
  installZeroRects();
  setupConversation(`${flowRow('m1', 'alpha one')}${flowRow('m2', 'alpha two')}${flowRow('m3', 'alpha three')}`);
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights, debounceMs: 25 });
  controller.open();
  controller.setQuery('alpha');
  controller.next();
  expect(controller.getSnapshot().current).toBe(1);
  const selected = currentRange(highlights)?.startContainer.parentElement?.closest('[data-chat-flow-key]');
  expect(selected?.getAttribute('data-chat-flow-key')).toBe('m2');

  const paragraph = document.querySelector('[data-chat-flow-key="m2"] p');
  if (paragraph === null) throw new Error('test fixture did not create the second row');
  const prefix = document.createTextNode('alpha before ');
  paragraph.prepend(prefix);
  await Promise.resolve();
  await Promise.resolve();
  vi.advanceTimersByTime(25);
  expect(controller.getSnapshot().total).toBe(4);
  expect(
    currentRange(highlights)
      ?.startContainer.parentElement?.closest('[data-chat-flow-key]')
      ?.getAttribute('data-chat-flow-key'),
  ).toBe('m2');
});

test('updates partial history after a debounced mutation', async () => {
  vi.useFakeTimers();
  installZeroRects();
  setupConversation(`${flowRow('m1', 'Loaded text')}<div data-chat-history>Load older</div>`);
  const controller = new FindController(document, window, { highlights: null, debounceMs: 25 });
  controller.open();
  expect(controller.getSnapshot().partial).toBe(true);
  document.querySelector('[data-chat-history]')?.remove();
  await Promise.resolve();
  await Promise.resolve();
  vi.advanceTimersByTime(25);
  expect(controller.getSnapshot().partial).toBe(false);
});

test('closes when the displayed conversation is replaced', () => {
  vi.useFakeTimers();
  installZeroRects();
  setupConversation(flowRow('m1', 'First conversation'));
  const controller = new FindController(document, window, { highlights: null });
  controller.open();
  setupConversation(flowRow('m2', 'Second conversation'));
  vi.advanceTimersByTime(500);
  expect(controller.getSnapshot().open).toBe(false);
});

test('preserves a match by owner and offset, then falls back to list position', () => {
  function match(ownerKey: string | null, ownerOffset: number, index: number): ConversationMatch {
    return {
      range: document.createRange(),
      index,
      ownerKey,
      ownerOffset,
      blockIndex: index,
      ordinal: 0,
    };
  }
  const previous = match('m2', 10, 2);
  expect(preservedMatchIndex([match('m1', 0, 0), match('m2', 11, 1), match('m2', 14, 2)], previous, 2)).toBe(1);
  expect(preservedMatchIndex([match('m1', 0, 0), match('m3', 0, 1)], previous, 0)).toBe(0);
  expect(preservedMatchIndex([], previous, 0)).toBe(-1);
});
