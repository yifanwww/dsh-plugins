import type { ReactNode } from 'react';
import { iconSize } from './icon-props.js';
import type { IconProps } from './icon-props.js';

/** A minus glyph for zooming out. */
export function MinusIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="none"
    >
      <path d="M2 8h12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** A plus glyph for zooming in. */
export function PlusIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="none"
    >
      <path d="M2 8h12M8 2v12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
