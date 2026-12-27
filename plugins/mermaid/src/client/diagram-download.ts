/**
 * Save a rendered diagram as a PNG through DSH's fileActions service when it
 * is available (a native Save As dialog on Desktop), otherwise through a plain
 * browser download.
 */
import { createDiagramPng } from './diagram-image.js';
import type { DiagramImageOptions } from './diagram-image.js';

/** Suggested filename for a downloaded diagram image. */
export const DIAGRAM_IMAGE_FILENAME = 'mermaid-diagram.png';

/** Minimal file-action source accepted by DSH's Client fileActions service. */
export interface DiagramFileActionSource {
  readonly url: string;
  readonly read: (signal: AbortSignal) => Promise<Blob>;
  readonly name: string;
  readonly mediaType: string;
}

/** Result of a download or native save request. */
export type DiagramFileSaveResult =
  | { readonly status: 'cancelled' }
  | { readonly status: 'requested' }
  | { readonly status: 'saved'; readonly path: string };

/** The part of DSH's Client fileActions service this plugin uses. */
export interface DiagramFileActions {
  readonly canSaveAs: boolean;
  save(source: DiagramFileActionSource, mode: 'download' | 'saveAs'): Promise<DiagramFileSaveResult>;
}

/**
 * Build the lazy file source for a diagram PNG.
 * @param options - SVG markup, natural width, background, and optional layout overrides.
 * @returns a source whose read callback encodes the PNG when the save starts.
 */
export function diagramImageSource(options: DiagramImageOptions): DiagramFileActionSource {
  return {
    // DSH's file actions read these bytes through `read`; a generated PNG has no original URL.
    url: '',
    read: async (signal) => {
      signal.throwIfAborted();
      const blob = await createDiagramPng(options);
      signal.throwIfAborted();
      return blob;
    },
    name: DIAGRAM_IMAGE_FILENAME,
    mediaType: 'image/png',
  };
}

/**
 * Download or save a diagram PNG.
 * @param options - SVG markup, natural width, background, and optional layout overrides.
 * @param fileActions - DSH's file actions; omitted falls back to a browser download.
 * @returns the save outcome; `requested` for a browser-managed download.
 */
export async function downloadDiagramImage(
  options: DiagramImageOptions,
  fileActions?: DiagramFileActions,
): Promise<DiagramFileSaveResult> {
  const source = diagramImageSource(options);
  if (fileActions !== undefined) {
    return fileActions.save(source, fileActions.canSaveAs ? 'saveAs' : 'download');
  }
  const blob = await source.read(new AbortController().signal);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = DIAGRAM_IMAGE_FILENAME;
  try {
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    URL.revokeObjectURL(url);
  }
  return { status: 'requested' };
}
