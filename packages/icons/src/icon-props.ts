/** Shared props for decorative, currentColor DSH plugin icons. */
export interface IconProps {
  /** Width and height in pixels. Defaults to 16. */
  readonly size?: number;
  /** Optional class for layout or color overrides in the consuming plugin. */
  readonly className?: string;
}

/** Read a pixel size while tolerating missing runtime slot props. */
export function iconSize(size: number | undefined): number {
  return typeof size === 'number' ? size : 16;
}
