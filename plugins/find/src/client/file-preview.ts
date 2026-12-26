import { isRendered } from './conversation.js';
import { sameFindSurface } from './surface.js';
import type { FileFindSurface } from './surface.js';

const PREVIEW_SELECTOR = '[data-textpreview-state="text"][data-textpreview-url]';
const BODY_SELECTOR = '[data-textpreview-body]';
const PANE_SELECTOR = '[data-dockkit-pane], [data-dockkit-float]';
const ACTIVE_PANE_SELECTOR = '[data-dockkit-pane-active], [data-dockkit-float-active]';

export type FilePreviewResolution =
  | { readonly kind: 'surface'; readonly surface: FileFindSurface }
  | { readonly kind: 'native' }
  | { readonly kind: 'none' };

/**
 * Whether a rendered preview exposes ordinary reading text Find can walk.
 *
 * Markdown owns its own code-block descendants, so it is checked before the
 * standalone Code preview wrapper. The new CodeMirror preview keeps its own
 * native Find and is never walked as a DOM surface.
 */
function searchableRoot(preview: HTMLElement): HTMLElement | null {
  return (
    preview.querySelector<HTMLElement>('[data-document-markdown]') ??
    preview.querySelector<HTMLElement>('[data-textpreview-plain]') ??
    preview.querySelector<HTMLElement>('[data-code-preview] [data-code-block-content]')
  );
}

/** Classify one loaded text preview, resolving its searchable root and scroll owner. */
export function inspectFilePreview(preview: HTMLElement): FilePreviewResolution {
  if (!isRendered(preview)) return { kind: 'none' };
  if (preview.querySelector('[data-code-preview] .cm-editor') !== null) return { kind: 'native' };
  const content = searchableRoot(preview);
  if (content === null) return { kind: 'none' };
  const body = content.closest<HTMLElement>(BODY_SELECTOR) ?? preview;
  // The default Code preview scrolls its inner content below a fixed language
  // bar; plain text and Markdown scroll the shared body.
  const scroller = content.matches('[data-code-block-content]') ? content : body;
  return {
    kind: 'surface',
    surface: {
      kind: 'file',
      frame: preview,
      content,
      viewport: scroller,
      scroller,
      composer: null,
      observeRoot: preview,
      partial: preview.querySelector('[data-textpreview-more], [data-textpreview-failed]') !== null,
      id: preview.getAttribute('data-textpreview-url') ?? '',
    },
  };
}

function renderedPreviewIn(root: ParentNode): HTMLElement | null {
  for (const preview of root.querySelectorAll<HTMLElement>(PREVIEW_SELECTOR)) {
    if (isRendered(preview)) return preview;
  }
  return null;
}

function previewResolutionIn(root: ParentNode): FilePreviewResolution {
  const preview = renderedPreviewIn(root);
  return preview === null ? { kind: 'none' } : inspectFilePreview(preview);
}

function activePreviewInRightbar(rightbar: HTMLElement): FilePreviewResolution {
  let hasActivePane = false;
  for (const pane of rightbar.querySelectorAll<HTMLElement>(ACTIVE_PANE_SELECTOR)) {
    hasActivePane = true;
    if (!isRendered(pane)) continue;
    const resolution = previewResolutionIn(pane);
    if (resolution.kind !== 'none') return resolution;
  }
  if (hasActivePane) return { kind: 'none' };
  const previews = [...rightbar.querySelectorAll<HTMLElement>(PREVIEW_SELECTOR)].filter(isRendered);
  return previews.length === 1 ? inspectFilePreview(previews[0] as HTMLElement) : { kind: 'none' };
}

/**
 * Resolve the text preview a right-sidebar interaction belongs to.
 *
 * A preview directly under the pointer/focus wins. Interactions with pane
 * chrome use that pane's selected preview; other right-sidebar chrome falls
 * back to the active pane, never to the conversation.
 */
export function resolveFilePreviewTarget(element: Element, rightbar: HTMLElement): FilePreviewResolution {
  const preview = element.closest<HTMLElement>(PREVIEW_SELECTOR);
  if (preview !== null) return inspectFilePreview(preview);
  const pane = element.closest<HTMLElement>(PANE_SELECTOR);
  if (pane !== null && rightbar.contains(pane)) {
    return previewResolutionIn(pane);
  }
  return activePreviewInRightbar(rightbar);
}

/**
 * Re-resolve a locked file surface after DOM or content updates.
 * A replaced text root or a preview for another file is a different view.
 */
export function refreshFileSurface(surface: FileFindSurface): FileFindSurface | null {
  if (!surface.frame.isConnected || !isRendered(surface.frame)) return null;
  if (surface.frame.getAttribute('data-textpreview-state') !== 'text') return null;
  if (surface.frame.getAttribute('data-textpreview-url') !== surface.id) return null;
  if (!surface.content.isConnected || !surface.frame.contains(surface.content)) return null;
  const resolution = inspectFilePreview(surface.frame);
  if (resolution.kind !== 'surface') return null;
  return sameFindSurface(resolution.surface, surface) ? resolution.surface : null;
}
