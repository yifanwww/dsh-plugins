import { EDITABLE_SELECTOR, FOREIGN_CONTEXT_SELECTOR, resolveFindTarget } from './target.js';

export const FIND_BAR_SELECTOR = '[data-dshai-find]';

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
  if (doc.querySelector('[aria-modal="true"], [data-shortcut-modal], dialog[open]') !== null) return false;
  return resolveFindTarget(target, doc).kind === 'surface';
}

/**
 * Escape dismisses Find while the reader remains in the conversation or a
 * file preview. Menus, dialogs, terminals, other right-sidebar pages, inputs
 * outside the conversation and the native source editor keep their own Escape.
 */
export function escapeDismissesFind(target: EventTarget | null): boolean {
  if (isInsideFindBar(target)) return false;
  if (!(target instanceof Element)) return true;
  if (target.closest('.cm-editor') !== null) return false;
  if (target.closest(FOREIGN_CONTEXT_SELECTOR) !== null) return false;
  if (target.closest('[data-rightbar-col]') !== null) {
    if (target.closest('[data-textpreview-url]') !== null) return true;
    const pane = target.closest('[data-dockkit-pane], [data-dockkit-float]');
    return pane !== null && pane.querySelector('[data-textpreview-url]') !== null;
  }
  const editable = target.closest(EDITABLE_SELECTOR);
  return editable === null || editable.closest('[data-conversation-content]') !== null;
}
