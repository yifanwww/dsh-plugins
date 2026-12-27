import type { ReactNode } from 'react';
import { iconSize } from './icon-props.js';
import type { IconProps } from './icon-props.js';

// GitHub mark from GitHub Octicons (MIT). Keep the notice in every published plugin that bundles this icon.
const GITHUB_MARK_PATH =
  'M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656';

/** The GitHub mark for the sidebar entry and welcome page. */
export function GitHubMarkIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={GITHUB_MARK_PATH} />
    </svg>
  );
}

/** A branch with two commits for the Git History sidebar entry and welcome page. */
export function GitHistoryIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      width={edge}
      height={edge}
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

/** An issue marker for GitHub's item list. */
export function IssueIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** A pull-request marker for GitHub's item list. */
export function PullRequestIcon({ size, className }: IconProps): ReactNode {
  const edge = iconSize(size);
  return (
    <svg
      className={className}
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx={4} cy={3.2} r={1.6} fill="currentColor" stroke="none" />
      <circle cx={4} cy={12.8} r={1.6} fill="currentColor" stroke="none" />
      <circle cx={12} cy={3.2} r={1.6} fill="currentColor" stroke="none" />
      <path d="M4 4.8v6.4" />
      <path d="M4 9.2h2a6 6 0 0 0 6-6" />
    </svg>
  );
}
