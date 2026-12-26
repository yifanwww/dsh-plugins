import { afterEach, expect, test } from 'vitest';
import { canStartFind, escapeDismissesFind, isFindShortcut, isInsideFindBar } from '../shortcut.js';
import { addFilePreview, flowRow, plainTextPreview, setupConversation, setupFilePreview } from './fixtures.js';

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('data-platform');
});

function key(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', { cancelable: true, ...init });
}

test('uses the platform primary modifier for F', () => {
  const ctrlF = key({ code: 'KeyF', key: 'f', ctrlKey: true });
  const metaF = key({ code: 'KeyF', key: 'f', metaKey: true });
  expect(isFindShortcut(ctrlF, document)).toBe(true);
  expect(isFindShortcut(metaF, document)).toBe(false);
  expect(isFindShortcut(key({ code: 'KeyF', key: 'f', ctrlKey: true, shiftKey: true }), document)).toBe(false);

  document.documentElement.dataset.platform = 'darwin';
  expect(isFindShortcut(metaF, document)).toBe(true);
  expect(isFindShortcut(ctrlF, document)).toBe(false);
});

test('allows Find from the conversation and its composer, not from other editors', () => {
  setupConversation(flowRow('m1', 'Message'));
  const conversation = document.querySelector<HTMLElement>('[data-conversation-content]');
  const composer = document.querySelector<HTMLElement>('[contenteditable="true"]');
  const sidebarInput = document.createElement('input');
  const sidebar = document.createElement('div');
  sidebar.append(sidebarInput);
  document.body.append(sidebar);

  expect(conversation).not.toBeNull();
  expect(composer).not.toBeNull();
  expect(canStartFind(conversation!, document)).toBe(true);
  expect(canStartFind(composer!, document)).toBe(true);
  expect(canStartFind(sidebarInput, document)).toBe(false);

  const rightbar = document.createElement('div');
  rightbar.setAttribute('data-rightbar-col', '');
  const rightbarText = document.createElement('p');
  rightbar.append(rightbarText);
  document.body.append(rightbar);
  expect(canStartFind(rightbarText, document)).toBe(false);
});

test('does not start Find through a modal, elsewhere without a conversation, or inside the bar', () => {
  setupConversation(flowRow('m1', 'Message'));
  expect(canStartFind(document.body, document)).toBe(true);
  const modal = document.createElement('div');
  modal.setAttribute('aria-modal', 'true');
  document.body.append(modal);
  expect(canStartFind(document.body, document)).toBe(false);
  modal.remove();

  const bar = document.createElement('section');
  bar.setAttribute('data-dshai-find', '');
  document.body.append(bar);
  expect(isInsideFindBar(bar)).toBe(true);
  expect(canStartFind(bar, document)).toBe(true);
  bar.remove();

  document.querySelector('[data-chat-flow]')?.remove();
  expect(canStartFind(document.body, document)).toBe(false);
});

test('Escape dismisses Find from the conversation but not from foreign controls or menus', () => {
  const { composer } = setupConversation(flowRow('m1', 'Message'));
  const input = document.createElement('input');
  const plain = document.createElement('div');
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  document.body.append(input, plain, menu);
  expect(escapeDismissesFind(composer)).toBe(true);
  expect(escapeDismissesFind(plain)).toBe(true);
  expect(escapeDismissesFind(input)).toBe(false);
  expect(escapeDismissesFind(menu)).toBe(false);
});

test('allows Find from supported file previews and their panes', () => {
  setupConversation(flowRow('m1', 'Message'));
  const file = addFilePreview(plainTextPreview(['File text']));
  const content = file.preview.querySelector('[data-textpreview-plain]');
  if (content === null) throw new Error('test fixture did not create the text preview');
  expect(canStartFind(content, document)).toBe(true);
  expect(canStartFind(file.body, document)).toBe(true);
  expect(canStartFind(file.path, document)).toBe(true);
  expect(canStartFind(file.pane, document)).toBe(true);
  expect(escapeDismissesFind(content)).toBe(true);
  expect(escapeDismissesFind(file.pane)).toBe(true);
});

test('leaves the native source Find and unsupported sidebar pages alone', () => {
  setupConversation(flowRow('m1', 'Message'));
  const native = addFilePreview(
    '<div data-code-preview><div class="cm-editor"><div class="cm-content" contenteditable="true">source</div></div></div>',
  );
  const editor = native.preview.querySelector<HTMLElement>('.cm-content');
  if (editor === null) throw new Error('test fixture did not create the editor content');
  expect(canStartFind(editor, document)).toBe(false);
  expect(escapeDismissesFind(editor)).toBe(false);

  setupConversation(flowRow('m1', 'Message'));
  const image = addFilePreview('<div data-image-preview><img alt=""></div>');
  expect(canStartFind(image.pane, document)).toBe(false);
  const otherTool = document.createElement('button');
  image.preview.closest('[data-rightbar-col]')?.append(otherTool);
  expect(canStartFind(otherTool, document)).toBe(false);
});

test('leaves the DSH 0.4 code viewer shortcut to its native Find', () => {
  setupConversation(flowRow('m1', 'Message'));
  const native = addFilePreview(
    '<div data-code-viewer><div class="cm-editor"><div class="cm-content" contenteditable="true">source</div></div></div>',
  );
  const editor = native.preview.querySelector<HTMLElement>('.cm-content');
  if (editor === null) throw new Error('test fixture did not create the editor content');
  expect(canStartFind(editor, document)).toBe(false);
  expect(escapeDismissesFind(editor)).toBe(false);
});

test('dismisses an open file Find from preview content and pane background', () => {
  setupConversation(flowRow('m1', 'Message'));
  const file = addFilePreview(plainTextPreview(['File text']));
  const content = file.preview.querySelector('[data-textpreview-plain]');
  if (content === null) throw new Error('test fixture did not create the text preview');
  expect(escapeDismissesFind(content)).toBe(true);
  expect(escapeDismissesFind(file.pane)).toBe(true);
});

test('keeps the pre-existing plain rightbar target blocked', () => {
  setupFilePreview(plainTextPreview(['File text']));
  const outside = document.createElement('div');
  outside.setAttribute('data-rightbar-col', '');
  outside.textContent = 'Unrelated sidebar';
  document.body.append(outside);
  expect(canStartFind(outside, document)).toBe(false);
  expect(escapeDismissesFind(outside)).toBe(false);
});
