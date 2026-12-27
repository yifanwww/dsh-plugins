/**
 * PNG export for a rendered Mermaid diagram.
 *
 * The SVG is serialized with explicit dimensions, decoded as an image, and
 * drawn onto an offscreen canvas on the diagram card's background. The PNG is
 * written to the clipboard as an image through ClipboardItem, keeping the user
 * gesture alive by handing the clipboard a promise for the encoded blob.
 */
import { naturalDiagramSize } from './diagram-size.js';

/** Multiple of CSS pixels used for the exported bitmap. */
export const DIAGRAM_IMAGE_SCALE = 2;
/** Breathing room around the diagram in the exported bitmap, in CSS pixels. */
export const DIAGRAM_IMAGE_PADDING = 16;

// Chromium refuses canvases beyond 16384 pixels on either edge.
const CANVAS_MAX_EDGE = 16384;

/** Options for rendering a diagram as a PNG. */
export interface DiagramImageOptions {
  readonly svg: string;
  readonly width?: number | undefined;
  readonly background?: string | undefined;
  readonly padding?: number | undefined;
  readonly scale?: number | undefined;
}

/** Pixel geometry of an exported diagram bitmap. */
export interface DiagramImageLayout {
  readonly diagramWidth: number;
  readonly diagramHeight: number;
  readonly padding: number;
  readonly scale: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Choose the bitmap size for a diagram without exceeding canvas limits.
 * @param svg - rendered SVG markup carrying Mermaid's viewBox.
 * @param width - Mermaid's rendered width in CSS pixels, when reported.
 * @param options - optional scale and padding overrides.
 * @returns the pixel layout, or undefined when the SVG has no usable viewBox.
 */
export function diagramImageLayout(
  svg: string,
  width: number | undefined,
  options: Pick<DiagramImageOptions, 'padding' | 'scale'> = {},
): DiagramImageLayout | undefined {
  const natural = naturalDiagramSize(svg, width);
  if (natural === undefined) return undefined;
  const padding =
    options.padding !== undefined && Number.isFinite(options.padding) && options.padding >= 0
      ? options.padding
      : DIAGRAM_IMAGE_PADDING;
  const preferredScale =
    options.scale !== undefined && Number.isFinite(options.scale) && options.scale > 0
      ? options.scale
      : DIAGRAM_IMAGE_SCALE;
  const paddedWidth = natural.width + padding * 2;
  const paddedHeight = natural.height + padding * 2;
  const scale = Math.min(preferredScale, CANVAS_MAX_EDGE / paddedWidth, CANVAS_MAX_EDGE / paddedHeight);
  return {
    diagramWidth: natural.width,
    diagramHeight: natural.height,
    padding,
    scale,
    width: Math.max(1, Math.round(paddedWidth * scale)),
    height: Math.max(1, Math.round(paddedHeight * scale)),
  };
}

/**
 * Give the SVG root explicit pixel dimensions so the browser decodes it at the
 * size the canvas will draw, without Mermaid's responsive max-width.
 * @param svg - rendered SVG markup.
 * @param width - target width in CSS pixels.
 * @param height - target height in CSS pixels.
 * @returns serialized SVG markup ready to load as an image.
 */
export function prepareDiagramSvg(svg: string, width: number, height: number): string {
  const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = parsed.documentElement;
  if (root.localName !== 'svg' || parsed.getElementsByTagName('parsererror').length > 0) {
    throw new Error('mermaid: the diagram SVG could not be parsed for export');
  }
  const style = root.getAttribute('style');
  if (style !== null) {
    const next = style
      .replace(/(^|;)\s*max-width\s*:[^;]*/gi, '$1')
      .replace(/^;+|;+$/g, '')
      .trim();
    if (next === '') root.removeAttribute('style');
    else root.setAttribute('style', next);
  }
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  return new XMLSerializer().serializeToString(root);
}

function loadSvgImage(markup: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('mermaid: the diagram SVG could not be decoded as an image'));
    };
    image.src = url;
  });
}

function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) reject(new Error('mermaid: the diagram image could not be encoded'));
      else resolve(blob);
    }, 'image/png');
  });
}

/**
 * Render one diagram SVG into a PNG blob.
 * @param options - SVG markup, natural width, background, and optional layout overrides.
 * @returns the encoded PNG.
 */
export async function createDiagramPng(options: DiagramImageOptions): Promise<Blob> {
  const layout = diagramImageLayout(options.svg, options.width, options);
  if (layout === undefined) throw new Error('mermaid: the diagram has no usable size for an image');
  const markup = prepareDiagramSvg(options.svg, layout.diagramWidth, layout.diagramHeight);
  const image = await loadSvgImage(markup);
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('mermaid: the image canvas is unavailable');
  const background = options.background?.trim();
  if (background !== undefined && background !== '' && background !== 'transparent') {
    context.fillStyle = background;
    context.fillRect(0, 0, layout.width, layout.height);
  }
  const offset = layout.padding * layout.scale;
  context.drawImage(image, offset, offset, layout.diagramWidth * layout.scale, layout.diagramHeight * layout.scale);
  return canvasPng(canvas);
}

/**
 * Copy a rendered diagram to the clipboard as a PNG image.
 * @param options - SVG markup, natural width, background, and optional layout overrides.
 */
export async function copyDiagramImage(options: DiagramImageOptions): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || typeof navigator.clipboard?.write !== 'function') {
    throw new Error('mermaid: copying images is not supported in this environment');
  }
  // Pass the pending blob to ClipboardItem immediately, inside the user gesture.
  const png = createDiagramPng(options);
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
  } catch (error) {
    void png.catch(() => undefined);
    throw error;
  }
}
