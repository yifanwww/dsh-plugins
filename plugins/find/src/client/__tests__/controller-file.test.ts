// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { FindController } from '../controller.js';
import { CURRENT_HIGHLIGHT_NAME, MATCH_HIGHLIGHT_NAME } from '../highlight.js';
import {
  addFilePreview,
  fakeHighlights,
  flowRow,
  installRangeRects,
  plainTextPreview,
  selectText,
  setupConversation,
  setupFilePreview,
} from './fixtures.js';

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

function putCaret(text: Text, offset: number): void {
  const selection = window.getSelection();
  if (selection === null) throw new Error('test environment has no selection');
  const range = document.createRange();
  range.setStart(text, offset);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

test('searches and navigates a file preview with match highlighting', () => {
  installZeroRects();
  const file = setupFilePreview(plainTextPreview(['needle one', 'two needle']));
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });

  expect(controller.open(file.pane)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    open: true,
    target: 'file',
    partial: false,
    total: 0,
  });

  controller.setQuery('needle');
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 2 });
  expect(highlights.registryMap.get(MATCH_HIGHLIGHT_NAME)).toHaveLength(1);
  expect(highlights.registryMap.get(CURRENT_HIGHLIGHT_NAME)?.[0]?.toString()).toBe('needle');

  controller.next();
  expect(controller.getSnapshot().current).toBe(1);
  controller.next();
  expect(controller.getSnapshot().current).toBe(0);
  controller.previous();
  expect(controller.getSnapshot().current).toBe(1);

  controller.close();
  expect(controller.getSnapshot()).toMatchObject({ open: false, target: null });
  expect(highlights.registryMap.size).toBe(0);
});

test('an explicit shortcut on another surface moves the bar and previews the retained query', () => {
  installZeroRects();
  const { flow } = setupConversation(flowRow('m1', 'needle conversation needle'));
  const file = addFilePreview(plainTextPreview(['needle file needle']));
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });

  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('needle');
  expect(controller.getSnapshot()).toMatchObject({ target: 'file', searched: true, current: 0, total: 2 });

  expect(controller.open(flow)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    open: true,
    target: 'conversation',
    query: 'needle',
    searched: false,
    current: -1,
    total: 2,
  });
  expect(highlights.registryMap.get(MATCH_HIGHLIGHT_NAME)).toHaveLength(2);
  expect(highlights.registryMap.get(CURRENT_HIGHLIGHT_NAME)).toBeUndefined();
  controller.next();
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 2 });

  expect(controller.open(file.body)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    target: 'file',
    searched: false,
    current: -1,
    total: 2,
  });
});

test('moving the open bar to another surface takes its selection as the new query', () => {
  installZeroRects();
  const { flow } = setupConversation(flowRow('m1', 'conversation needle conversation'));
  const file = addFilePreview(plainTextPreview(['file needle file']));
  const line = file.preview.querySelector('[data-textpreview-line="1"]');
  const text = line?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the preview text');
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  expect(controller.open(flow)).toBe(true);
  controller.setQuery('conversation');

  selectText(text, 5, 11);
  expect(controller.open(file.pane)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    target: 'file',
    query: 'needle',
    searched: false,
    current: -1,
    total: 1,
  });
});

test('the open bar stays on its target when open is called without a new surface', () => {
  installZeroRects();
  setupConversation(flowRow('m1', 'needle'));
  const file = addFilePreview(plainTextPreview(['needle']));
  const controller = new FindController(document, window, { highlights: null });
  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('needle');
  expect(controller.open()).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({ target: 'file', searched: true, total: 1 });
});

test('starts a file search after the caret in that preview', () => {
  installZeroRects();
  const file = setupFilePreview(plainTextPreview(['one two one']));
  const line = file.preview.querySelector('[data-textpreview-line="1"]');
  const text = line?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the preview text');
  putCaret(text, 4);
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('one');
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 1, total: 2 });
});

test('opening file Find uses selected preview text as the query', () => {
  installZeroRects();
  const file = setupFilePreview(plainTextPreview(['needle one', 'needle two']));
  const line = file.preview.querySelector('[data-textpreview-line="1"]');
  const text = line?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the preview text');
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  selectText(text, 0, 6);

  expect(controller.open(file.pane)).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({
    target: 'file',
    query: 'needle',
    searched: false,
    current: -1,
    total: 2,
  });
  controller.next();
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 1, total: 2 });
});

test('refreshes appended file pages, preserves the match and updates the partial note', async () => {
  vi.useFakeTimers();
  installZeroRects();
  const file = setupFilePreview(plainTextPreview(['needle one']), { partial: true });
  const controller = new FindController(document, window, {
    highlights: fakeHighlights(),
    debounceMs: 25,
  });
  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('needle');
  expect(controller.getSnapshot()).toMatchObject({ partial: true, total: 1, current: 0 });

  const content = file.preview.querySelector('[data-textpreview-plain]');
  if (content === null) throw new Error('test fixture did not create the plain text body');
  const line = document.createElement('div');
  line.setAttribute('data-textpreview-line', '2');
  line.textContent = 'needle two';
  content.querySelector('pre')?.append(line);
  await Promise.resolve();
  await Promise.resolve();
  vi.advanceTimersByTime(25);
  expect(controller.getSnapshot()).toMatchObject({ searched: true, partial: true, total: 2, current: 0 });

  file.preview.querySelector('[data-textpreview-more]')?.remove();
  await Promise.resolve();
  await Promise.resolve();
  vi.advanceTimersByTime(25);
  expect(controller.getSnapshot()).toMatchObject({ searched: true, partial: false, total: 2, current: 0 });
});

test('closes when the file preview is hidden or its rendered view is replaced', () => {
  vi.useFakeTimers();
  installZeroRects();
  const file = setupFilePreview(plainTextPreview(['needle']));
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('needle');

  file.preview.setAttribute('hidden', '');
  vi.advanceTimersByTime(500);
  expect(controller.getSnapshot().open).toBe(false);
  expect(highlights.registryMap.size).toBe(0);

  file.preview.removeAttribute('hidden');
  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('needle');
  file.preview.setAttribute('data-textpreview-url', 'dsh-resource://file/session/session-1/OTHER.md');
  vi.advanceTimersByTime(500);
  expect(controller.getSnapshot().open).toBe(false);

  file.preview.setAttribute('data-textpreview-url', 'dsh-resource://file/session/session-1/README.md');
  expect(controller.open(file.pane)).toBe(true);
  controller.setQuery('needle');
  file.body.querySelector('[data-textpreview-plain]')?.remove();
  vi.advanceTimersByTime(500);
  expect(controller.getSnapshot().open).toBe(false);
});
