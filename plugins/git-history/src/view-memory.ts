/**
 * The workspace the Git History panel last showed in this page session, or
 * null when it showed the welcome page (no workspace selected). Module memory
 * survives the panel unmounting when the user opens another sidebar entry,
 * but not an app restart, so a fresh start opens on the welcome page.
 */
export interface GitHistoryViewMemory {
  /** Workspace the user last opened, or null for the welcome page. */
  workspaceId: string | null;
}

export const viewMemory: GitHistoryViewMemory = { workspaceId: null };

/** Remember the opened workspace; the panel leaves the welcome page. */
export function rememberWorkspace(workspaceId: string): void {
  viewMemory.workspaceId = workspaceId;
}

/** Remember the welcome page ("no workspace selected"). */
export function rememberWelcomePage(): void {
  viewMemory.workspaceId = null;
}

/** Forget a workspace that is gone or no longer a Git repository. */
export function forgetWorkspace(workspaceId: string): void {
  if (viewMemory.workspaceId === workspaceId) viewMemory.workspaceId = null;
}

/** @returns whether a mount should show the welcome page. */
export function opensOnWelcomePage(): boolean {
  return viewMemory.workspaceId === null;
}
