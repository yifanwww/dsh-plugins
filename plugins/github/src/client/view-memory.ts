/**
 * The view the GitHub panel last showed while this client module is loaded:
 * the repository the user opened, or the welcome page after they switched
 * back to it. Module memory survives the panel unmounting when the user
 * switches pages; the Host keeps the same view in activation memory so it
 * also survives this module being replaced. A fresh app start opens on the
 * welcome page.
 */
import type { GitHubViewMemory } from '../shared/view-memory.js';

export type { GitHubViewMemory } from '../shared/view-memory.js';

export const viewMemory: GitHubViewMemory = { repository: null, home: true };

let revision = 0;

/** A count of local view changes since this client module loaded. */
export function viewMemoryRevision(): number {
  return revision;
}

/** Remember an opened repository; the panel leaves the welcome page. */
export function rememberRepository(repository: string): void {
  viewMemory.repository = repository;
  viewMemory.home = false;
  revision += 1;
}

/** Remember the welcome page after the user switches back to it. */
export function rememberWelcomePage(): void {
  viewMemory.home = true;
  revision += 1;
}

/** Forget a repository that is no longer stored, returning to the welcome page. */
export function forgetRepository(): void {
  viewMemory.repository = null;
  viewMemory.home = true;
  revision += 1;
}

/** @returns whether a mount should show the welcome page rather than a repository. */
export function opensOnWelcomePage(): boolean {
  return viewMemory.home || viewMemory.repository === null;
}

/** The Host-owned portion of the current view. */
export function snapshotGitHubViewMemory(): GitHubViewMemory {
  return { repository: viewMemory.repository, home: viewMemory.home };
}

/** Apply a validated Host view without counting it as a new local change. */
export function restoreGitHubViewMemory(view: GitHubViewMemory): void {
  viewMemory.repository = view.repository;
  viewMemory.home = view.home;
}
