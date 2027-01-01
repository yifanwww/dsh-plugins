/**
 * View state kept by the GitHub Host activation so replacing or reloading
 * the browser module does not lose the chosen repository or welcome page.
 */

/** The repository or welcome page the GitHub panel last showed. */
export interface GitHubViewMemory {
  /** Repository the user last opened, or null before one is chosen. */
  repository: string | null;
  /** Whether the welcome page is what the panel last showed. */
  home: boolean;
}

/** A fresh welcome-page view with no repository remembered. */
export function emptyGitHubViewMemory(): GitHubViewMemory {
  return { repository: null, home: true };
}

/**
 * Validate and normalize a stored view received from the browser or the Host.
 * @param value - Decoded view value.
 * @returns The normalized view, or null when the value is not a valid view.
 */
export function normalizeGitHubViewMemory(value: unknown): GitHubViewMemory | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.home !== 'boolean') return null;
  if (record.repository === null) return { repository: null, home: true };
  if (typeof record.repository !== 'string' || record.repository === '') return null;
  return { repository: record.repository, home: record.home };
}
