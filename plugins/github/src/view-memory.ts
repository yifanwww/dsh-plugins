/**
 * The view the GitHub panel last showed in this page session: the repository
 * the user opened, or the welcome page after they switched back to it. This
 * module memory survives the panel unmounting when the user switches pages,
 * but not an app restart, so a fresh start opens on the welcome page.
 */
export interface GitHubViewMemory {
  /** Repository the user last opened, or null before one is chosen. */
  repository: string | null;
  /** Whether the welcome page is what the panel last showed. */
  home: boolean;
}

export const viewMemory: GitHubViewMemory = { repository: null, home: true };

/** Remember an opened repository; the panel leaves the welcome page. */
export function rememberRepository(repository: string): void {
  viewMemory.repository = repository;
  viewMemory.home = false;
}

/** Remember the welcome page after the user switches back to it. */
export function rememberWelcomePage(): void {
  viewMemory.home = true;
}

/** Forget a repository that is no longer stored, returning to the welcome page. */
export function forgetRepository(): void {
  viewMemory.repository = null;
  viewMemory.home = true;
}

/** @returns whether a mount should show the welcome page rather than a repository. */
export function opensOnWelcomePage(): boolean {
  return viewMemory.home || viewMemory.repository === null;
}
