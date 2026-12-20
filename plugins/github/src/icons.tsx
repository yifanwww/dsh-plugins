import type { ItemKind } from './types';

// GitHub mark from GitHub Octicons (MIT); see THIRD_PARTY_NOTICES.md.
const GITHUB_MARK_PATH =
  'M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656';

export function KindIcon({ kind, size = 14 }: { kind: ItemKind; size?: number }) {
  const edge = typeof size === 'number' ? size : 14;
  if (kind === 'pull') {
    return (
      <svg
        width={edge}
        height={edge}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx={4} cy={3.2} r={1.6} fill="currentColor" stroke="none" />
        <circle cx={4} cy={12.8} r={1.6} fill="currentColor" stroke="none" />
        <circle cx={12} cy={3.2} r={1.6} fill="currentColor" stroke="none" />
        <path d="M4 4.8v6.4" />
        <path d="M4 9.2h2a6 6 0 0 0 6-6" />
      </svg>
    );
  }
  return (
    <svg
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
    >
      <circle cx={8} cy={8} r={6} />
      <circle cx={8} cy={8} r={1.5} fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GitHubPanelIcon({ size }: { size?: number }) {
  const edge = typeof size === 'number' ? size : 16;
  return (
    <svg width={edge} height={edge} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <path d={GITHUB_MARK_PATH} />
    </svg>
  );
}

export function RepositoryIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 2.5h7.5A1.5 1.5 0 0 1 12 4v9H4.5A1.5 1.5 0 0 1 3 11.5v-9Z" />
      <path d="M3 11.5A1.5 1.5 0 0 1 4.5 10H12" />
    </svg>
  );
}
