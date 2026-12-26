import { asFindSurface, findConversationSurface } from './conversation.js';
import { refreshFileSurface, resolveFilePreviewTarget } from './file-preview.js';
import { sameFindSurface } from './surface.js';
import type { FindSurface } from './surface.js';

/** Controls that hold their own meaning for the find shortcut and Escape. */
export const EDITABLE_SELECTOR = [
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

/** Other surfaces and transient chrome that own the shortcut while focused. */
export const FOREIGN_CONTEXT_SELECTOR = [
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

export type FindTargetResolution =
  { readonly kind: 'surface'; readonly surface: FindSurface } | { readonly kind: 'native' } | { readonly kind: 'none' };

function conversationTarget(doc: Document): FindTargetResolution {
  const surface = findConversationSurface(doc);
  return surface === null ? { kind: 'none' } : { kind: 'surface', surface: asFindSurface(surface) };
}

/**
 * Resolve the reading surface a find shortcut applies to.
 *
 * A focus or click in the right sidebar stays there: it either resolves a
 * supported text preview, leaves the shortcut to the preview's native Find, or
 * does nothing. Outside that sidebar, the conversation remains the fallback.
 */
export function resolveFindTarget(target: EventTarget | null | undefined, doc: Document): FindTargetResolution {
  const element = target instanceof Element ? target : doc.activeElement instanceof Element ? doc.activeElement : null;
  if (element !== null) {
    if (element.closest(FOREIGN_CONTEXT_SELECTOR) !== null) return { kind: 'none' };
    const rightbar = element.closest<HTMLElement>('[data-rightbar-col]');
    if (rightbar !== null) {
      const resolution = resolveFilePreviewTarget(element, rightbar);
      if (resolution.kind === 'native') return resolution;
      if (resolution.kind === 'surface') {
        if (element.closest(EDITABLE_SELECTOR) !== null) return { kind: 'none' };
        return resolution;
      }
      return { kind: 'none' };
    }
    if (element.closest(EDITABLE_SELECTOR) !== null && element.closest('[data-conversation-content]') === null) {
      return { kind: 'none' };
    }
  }
  return conversationTarget(doc);
}

/** Re-resolve the currently locked surface, rejecting a replaced view. */
export function refreshFindSurface(doc: Document, surface: FindSurface): FindSurface | null {
  if (surface.kind === 'file') return refreshFileSurface(surface);
  const current = findConversationSurface(doc);
  if (current === null) return null;
  const next = asFindSurface(current);
  return sameFindSurface(next, surface) ? next : null;
}
