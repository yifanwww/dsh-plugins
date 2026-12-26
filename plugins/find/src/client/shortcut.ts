import { findConversationSurface } from './conversation.js';

export const FIND_BAR_SELECTOR = '[data-dshai-find]';

const EDITABLE_SELECTOR = [
  'input',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[role="combobox"]',
  '[role="searchbox"]',
  '[role="listbox"]',
].join(', ');

const FOREIGN_CONTEXT_SELECTOR = [
  '[data-rightbar-col]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="listbox"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[aria-modal="true"]',
  '[data-shortcut-modal]',
  '[data-menu-popup]',
  'dialog[open]',
  '.xterm',
  'iframe',
].join(', ');

function isApplePlatform(doc: Document): boolean {
  const marker = doc.documentElement.dataset.platform;
  if (marker !== undefined) return marker === 'darwin';
  const platform = doc.defaultView?.navigator.platform ?? '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/** Match the platform's primary-modifier F shortcut. */
export function isFindShortcut(event: KeyboardEvent, doc: Document): boolean {
  if (event.code !== 'KeyF' || event.altKey || event.shiftKey) return false;
  const apple = isApplePlatform(doc);
  return apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}

export function isInsideFindBar(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(FIND_BAR_SELECTOR) !== null;
}

/**
 * Whether Ctrl/Cmd+F should open Find instead of reaching a focused control
 * with its own meaning for the shortcut.
 */
export function canStartFind(target: EventTarget | null, doc: Document): boolean {
  if (isInsideFindBar(target)) return true;
  if (findConversationSurface(doc) === null) return false;
  if (doc.querySelector('[aria-modal="true"], [data-shortcut-modal], dialog[open]') !== null) return false;
  const element = target instanceof Element ? target : doc.activeElement instanceof Element ? doc.activeElement : null;
  if (element === null) return true;
  if (element.closest(FOREIGN_CONTEXT_SELECTOR) !== null) return false;
  if (element.closest('[data-conversation-content]') === null && element.closest(EDITABLE_SELECTOR) !== null) {
    return false;
  }
  return true;
}

/**
 * Escape dismisses Find while the reader remains in the conversation, even
 * with the composer focused. Menus, dialogs, terminals, the right sidebar and
 * inputs outside the conversation keep their own Escape behavior.
 */
export function escapeDismissesFind(target: EventTarget | null): boolean {
  if (isInsideFindBar(target)) return false;
  if (!(target instanceof Element)) return true;
  if (target.closest(FOREIGN_CONTEXT_SELECTOR) !== null) return false;
  const editable = target.closest(EDITABLE_SELECTOR);
  return editable === null || editable.closest('[data-conversation-content]') !== null;
}
