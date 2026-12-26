// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { canStartFind, escapeDismissesFind, isFindShortcut, isInsideFindBar } from '../shortcut.js';
import { flowRow, setupConversation } from './fixtures.js';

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
