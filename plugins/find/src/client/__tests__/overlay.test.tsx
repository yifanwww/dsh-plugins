import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { FindController } from '../controller.js';
import { FindOverlay } from '../FindOverlay.js';
import { en } from '../messages.js';
import type { FindTranslate } from '../messages.js';
import {
  addFilePreview,
  domRect,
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
  cleanup();
  restoreRects?.();
  restoreRects = undefined;
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const t: FindTranslate = (key, params = {}) => {
  const template = en[key];
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
};

function zeroRects(): void {
  restoreRects = installRangeRects(
    () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }) as DOMRect,
  );
}

test('Ctrl+F opens the bar, focuses the query, searches and closes with Escape', () => {
  zeroRects();
  const { conversation } = setupConversation(`${flowRow('m1', 'needle and needle')}${flowRow('m2', 'other')}`);
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  const trigger = document.createElement('button');
  document.body.append(trigger);
  trigger.focus();
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  render(<FindOverlay find={controller} t={t} />);

  expect(screen.queryByRole('searchbox')).toBeNull();
  fireEvent.keyDown(trigger, { code: 'KeyF', key: 'f', ctrlKey: true });
  const input = screen.getByRole('searchbox', { name: 'Find in conversation' });
  const searchBar = screen.getByRole('search');
  expect(searchBar.querySelector('[data-icon="search"]')).not.toBeNull();
  expect(searchBar.querySelector('[data-icon="chevron-up"]')).not.toBeNull();
  expect(searchBar.querySelector('[data-icon="chevron-down"]')).not.toBeNull();
  expect(searchBar.querySelector('[data-icon="chevron-up"]')?.getAttribute('width')).toBe('16');
  expect(searchBar.querySelector('[data-icon="chevron-down"]')?.getAttribute('width')).toBe('16');
  expect(searchBar.querySelector('[data-icon="close"]')).not.toBeNull();
  expect(searchBar.querySelector('[data-icon="close"]')?.getAttribute('width')).toBe('13');
  expect(document.activeElement).toBe(input);
  expect(controller.getSnapshot().open).toBe(true);
  expect(screen.queryByRole('note')).toBeNull();

  fireEvent.change(input, { target: { value: 'needle' } });
  expect(screen.getByRole('status').textContent).toBe('1 of 2');
  expect(screen.getByRole('button', { name: 'Previous match' })).toHaveProperty('disabled', false);

  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('status').textContent).toBe('2 of 2');
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
  expect(screen.getByRole('status').textContent).toBe('1 of 2');

  fireEvent.keyDown(input, { key: 'Escape' });
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test('Escape from the conversation composer dismisses Find and clears highlights', () => {
  zeroRects();
  const { conversation, composer } = setupConversation(flowRow('m1', 'needle'));
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  const highlights = fakeHighlights();
  const controller = new FindController(document, window, { highlights });
  controller.open();
  render(<FindOverlay find={controller} t={t} />);
  controller.setQuery('needle');
  expect(highlights.registryMap.size).toBe(1);
  composer.focus();
  fireEvent.keyDown(composer, { key: 'Escape' });
  expect(controller.getSnapshot().open).toBe(false);
  expect(screen.queryByRole('search')).toBeNull();
  expect(highlights.registryMap.size).toBe(0);
});

test('Ctrl+F with selected conversation text prefills the query and Enter starts the search', () => {
  zeroRects();
  const { conversation, flow } = setupConversation(flowRow('m1', 'one selected two selected'));
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  const text = flow.querySelector('p')?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the conversation text');
  selectText(text, 4, 12);
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  render(<FindOverlay find={controller} t={t} />);

  fireEvent.keyDown(flow, { code: 'KeyF', key: 'f', ctrlKey: true });
  const input = screen.getByRole('searchbox', { name: 'Find in conversation' });
  expect(input).toHaveProperty('value', 'selected');
  expect(controller.getSnapshot()).toMatchObject({ searched: false, current: -1, total: 2 });
  expect(screen.getByRole('status').textContent).toBe('');

  fireEvent.keyDown(input, { key: 'Enter' });
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 1, total: 2 });
  expect(screen.getByRole('status').textContent).toBe('2 of 2');
});

test('reopening with a retained query waits for an explicit search trigger', () => {
  zeroRects();
  const { conversation } = setupConversation(`${flowRow('m1', 'needle one')}${flowRow('m2', 'needle two')}`);
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  controller.open();
  controller.setQuery('needle');
  controller.close();
  controller.open();
  render(<FindOverlay find={controller} t={t} />);

  const input = screen.getByRole('searchbox', { name: 'Find in conversation' });
  expect(input).toHaveProperty('value', 'needle');
  expect(controller.getSnapshot()).toMatchObject({ searched: false, total: 2, current: -1 });
  expect(screen.getByRole('status').textContent).toBe('');
  expect(screen.queryByText('0/0')).toBeNull();
  const next = screen.getByRole('button', { name: 'Next match' });
  expect(next).toHaveProperty('disabled', false);

  fireEvent.click(next);
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 2 });
  expect(screen.getByRole('status').textContent).toBe('1 of 2');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('status').textContent).toBe('2 of 2');
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(controller.getSnapshot().open).toBe(false);
});

test('shows a no-match count, a partial-history note and no search through an input method', () => {
  zeroRects();
  const { conversation } = setupConversation(
    `${flowRow('m1', 'Loaded message')}<div data-chat-history>Load older</div>`,
  );
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  controller.open();
  controller.setQuery('needle');
  render(<FindOverlay find={controller} t={t} />);
  expect(screen.getByText('0/0')).toBeTruthy();
  expect(screen.getByRole('note').textContent).toBe('Searches loaded messages only');
  expect(screen.getByRole('status').textContent).toBe('No matches');

  const input = screen.getByRole('searchbox');
  const before = controller.getSnapshot();
  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  expect(screen.getByRole('searchbox')).toBeTruthy();
  expect(controller.getSnapshot()).toBe(before);
});

test('does not intercept Ctrl+F when no conversation is rendered', () => {
  const controller = new FindController(document, window, { highlights: null });
  render(<FindOverlay find={controller} t={t} />);
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    code: 'KeyF',
    key: 'f',
    ctrlKey: true,
  });
  document.body.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  expect(controller.getSnapshot().open).toBe(false);
  expect(screen.queryByRole('searchbox')).toBeNull();
});

test('positions over the conversation without leaving its box', () => {
  zeroRects();
  const { conversation, flow } = setupConversation(flowRow('m1', 'Text'));
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  vi.spyOn(flow, 'getBoundingClientRect').mockReturnValue(domRect(300, 100, 500, 400));
  const controller = new FindController(document, window, { highlights: null });
  render(<FindOverlay find={controller} t={t} />);
  const trigger = document.createElement('button');
  document.body.append(trigger);
  fireEvent.keyDown(trigger, { code: 'KeyF', key: 'f', ctrlKey: true });
  const bar = screen.getByRole('search');
  expect(bar.style.visibility).toBe('');
  expect(bar.style.width).toBe('440px');
  expect(bar.style.left).toBe('348px');
  expect(bar.style.top).toBe('112px');
});

test('opens file Find, counts matches and shows a file partial note', () => {
  zeroRects();
  const file = setupFilePreview(plainTextPreview(['needle needle']), {
    path: 'C:/work/notes.md',
    partial: true,
  });
  vi.spyOn(file.preview, 'getBoundingClientRect').mockReturnValue(domRect(650, 100, 360, 500));
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  render(<FindOverlay find={controller} t={t} />);

  fireEvent.keyDown(file.body, { code: 'KeyF', key: 'f', ctrlKey: true });
  const input = screen.getByRole('searchbox', { name: 'Find in file' });
  expect(controller.getSnapshot()).toMatchObject({ target: 'file' });
  expect(screen.getByRole('note').textContent).toBe('Searches loaded file content only');
  expect(screen.getByRole('search').getAttribute('aria-label')).toBe('Find in file');

  const bar = screen.getByRole('search');
  expect(bar.style.width).toBe('336px');
  expect(bar.style.left).toBe('662px');
  expect(bar.style.top).toBe('112px');

  fireEvent.change(input, { target: { value: 'needle' } });
  expect(screen.getByRole('status').textContent).toBe('1 of 2');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('status').textContent).toBe('2 of 2');
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(controller.getSnapshot().open).toBe(false);
  expect(screen.queryByRole('searchbox')).toBeNull();
});

test('pressing the shortcut on another surface switches the open bar', () => {
  zeroRects();
  const { conversation, flow } = setupConversation(flowRow('m1', 'needle conversation needle'));
  vi.spyOn(conversation, 'getBoundingClientRect').mockReturnValue(domRect(200, 100, 700, 500));
  vi.spyOn(flow, 'getBoundingClientRect').mockReturnValue(domRect(300, 100, 500, 400));
  const file = addFilePreview(plainTextPreview(['needle file']), { path: 'C:/work/notes.md' });
  vi.spyOn(file.preview, 'getBoundingClientRect').mockReturnValue(domRect(800, 100, 360, 500));
  const controller = new FindController(document, window, { highlights: fakeHighlights() });
  render(<FindOverlay find={controller} t={t} />);

  fireEvent.keyDown(file.body, { code: 'KeyF', key: 'f', ctrlKey: true });
  const input = screen.getByRole('searchbox', { name: 'Find in file' });
  fireEvent.change(input, { target: { value: 'needle' } });
  expect(screen.getByRole('status').textContent).toBe('1 of 1');

  fireEvent.keyDown(flow, { code: 'KeyF', key: 'f', ctrlKey: true });
  expect(screen.getByRole('searchbox', { name: 'Find in conversation' })).toBeTruthy();
  expect(input).toHaveProperty('value', 'needle');
  expect(controller.getSnapshot()).toMatchObject({
    target: 'conversation',
    searched: false,
    current: -1,
    total: 2,
  });
  expect(screen.getByRole('status').textContent).toBe('');

  fireEvent.keyDown(input, { key: 'Enter' });
  expect(controller.getSnapshot()).toMatchObject({ searched: true, current: 0, total: 2 });
  expect(screen.getByRole('status').textContent).toBe('1 of 2');
});

test('does not intercept Ctrl+F in a native file preview', () => {
  zeroRects();
  const file = setupFilePreview(
    '<div data-code-viewer><div class="cm-editor"><div class="cm-content" contenteditable="true">source</div></div></div>',
  );
  vi.spyOn(file.preview, 'getBoundingClientRect').mockReturnValue(domRect(800, 100, 360, 500));
  const controller = new FindController(document, window, { highlights: null });
  render(<FindOverlay find={controller} t={t} />);
  const editor = file.preview.querySelector<HTMLElement>('.cm-content');
  if (editor === null) throw new Error('test fixture did not create the editor content');
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    code: 'KeyF',
    key: 'f',
    ctrlKey: true,
  });
  editor.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  expect(controller.getSnapshot().open).toBe(false);
  expect(screen.queryByRole('searchbox')).toBeNull();
});
