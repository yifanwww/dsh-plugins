import type { ReactNode } from 'react';

export interface GitHistoryIconProps {
  readonly size?: number;
}

/** The Git History sidebar and welcome glyph: a branch with two commits. */
export function GitHistoryIcon({ size = 16 }: GitHistoryIconProps): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="6" cy="5" r="2.2" />
      <circle cx="6" cy="19" r="2.2" />
      <circle cx="18" cy="7" r="2.2" />
      <path d="M6 7.2v9.6" />
      <path d="M18 9.2c0 4.2-3.2 5.8-7.2 5.8H6" />
    </svg>
  );
}
