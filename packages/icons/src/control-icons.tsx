import type { ReactNode } from 'react';
import { iconSize } from './icon-props.js';
import type { IconProps } from './icon-props.js';

/** A search glyph for the Find bar. */
export function SearchIcon({ size, className }: IconProps): ReactNode {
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
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.5 10.5 3.25 3.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** An upward chevron for previous-match navigation. */
export function ChevronUpIcon({ size, className }: IconProps): ReactNode {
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
      <path d="m4 10 4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A downward chevron for next-match navigation. */
export function ChevronDownIcon({ size, className }: IconProps): ReactNode {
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
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A close glyph shared by overlay and dialog controls. */
export function CloseIcon({ size, className }: IconProps): ReactNode {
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
      <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** An ellipsis for a menu trigger. */
export function EllipsisIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="currentColor"
    >
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="12.5" cy="8" r="1.25" />
    </svg>
  );
}

/** A code glyph for copying source. */
export function CodeIcon({ size, className }: IconProps): ReactNode {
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
      <path
        d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9.2 3.2 6.8 12.8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A picture glyph for copying an image. */
export function ImageIcon({ size, className }: IconProps): ReactNode {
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
      <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="5.5" cy="6.2" r="1" fill="currentColor" />
      <path
        d="M3 11.2 6.3 8.3l2.2 2 1.7-1.4L13 11.3"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A download glyph for saving an image. */
export function DownloadIcon({ size, className }: IconProps): ReactNode {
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
      <path
        d="M8 2.5v7.2M5.2 7 8 9.8 10.8 7M2.5 11.5v1.2c0 .44.36.8.8.8h9.4c.44 0 .8-.36.8-.8v-1.2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Four outward corners for opening an enlarged view. */
export function ExpandIcon({ size, className }: IconProps): ReactNode {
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
      <path
        d="M2.33154 9.40576V13.1685C2.3318 13.4444 2.55556 13.6685 2.83154 13.6685H6.49463V14.6685H2.83154C2.00328 14.6685 1.3318 13.9967 1.33154 13.1685V9.40576H2.33154ZM13.1685 1.33154C13.9964 1.33199 14.6683 2.00352 14.6685 2.83154V6.40576H13.6685V2.83154C13.6683 2.5558 13.4441 2.33199 13.1685 2.33154H9.49463V1.33154H13.1685Z"
        fill="currentColor"
      />
      <path
        d="M9.4292 6.57077L13.914 2.08594"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M6.57077 9.4292L2.08594 13.914"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** A circled check for a successful action. */
export function CheckCircleIcon({ size, className }: IconProps): ReactNode {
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
      <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="m5.3 8.2 1.8 1.8 3.6-3.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A warning triangle for an unsuccessful action. */
export function WarningIcon({ size, className }: IconProps): ReactNode {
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
      <path d="M8 2 14.2 13H1.8L8 2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M8 6.2v3.4M8 11.4v.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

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
