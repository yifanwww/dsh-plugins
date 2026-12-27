/** Natural size of a rendered Mermaid SVG, shared by the expanded view and image export. */

/** Display dimensions of a diagram inside the enlarged view or an exported image. */
export interface DiagramSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Read Mermaid's viewBox and reported width to get the diagram's natural size.
 * The expanded view and the image exporter both scale from this same box.
 * @param svg - rendered SVG markup carrying Mermaid's viewBox.
 * @param width - Mermaid's rendered width in CSS pixels, when reported.
 * @returns the natural size, or undefined when the SVG has no usable viewBox.
 */
export function naturalDiagramSize(svg: string, width: number | undefined): DiagramSize | undefined {
  const viewBox = /viewBox\s*=\s*["']([^"']+)["']/i.exec(svg)?.[1];
  if (viewBox === undefined) return undefined;
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return undefined;
  const boxWidth = parts[2] ?? 0;
  const boxHeight = parts[3] ?? 0;
  if (!(boxWidth > 0) || !(boxHeight > 0)) return undefined;
  const naturalWidth = width !== undefined && Number.isFinite(width) && width > 0 ? width : boxWidth;
  return { width: naturalWidth, height: naturalWidth * (boxHeight / boxWidth) };
}
