import type { Commit, PluginState } from './types';

/**
 * The commits and pagination state last shown for the selected workspace,
 * including every page loaded by scrolling. Kept so opening the panel again
 * shows the same list immediately while a fresh copy is requested.
 */
export interface GitHistoryMemory {
  workspaceId: string;
  commits: Commit[];
  hasMore: boolean;
  total: number | null;
  nextOffset: number;
}

/**
 * What the Git History panel remembers in this page session. Module memory
 * survives the panel unmounting when the user opens another sidebar entry,
 * but not an app restart, so a fresh start opens on the welcome page.
 *
 * While a workspace is selected the memory also holds the last plugin state
 * and that workspace's loaded history and scroll position, so a returning
 * panel paints what the user last saw immediately while it refreshes from
 * the Host. With no workspace selected (the welcome page) no data is
 * remembered.
 */
export interface GitHistoryViewMemory {
  /** Workspace the user last opened, or null for the welcome page. */
  workspaceId: string | null;
  /** Last plugin state loaded while a workspace was selected. */
  state: PluginState | null;
  /** All commits loaded for the selected workspace, with their pagination state. */
  history: GitHistoryMemory | null;
  /** Scroll offset of the history list's scroll container. */
  scrollTop: number;
}

export const viewMemory: GitHistoryViewMemory = { workspaceId: null, state: null, history: null, scrollTop: 0 };

function clearData(): void {
  viewMemory.state = null;
  viewMemory.history = null;
  viewMemory.scrollTop = 0;
}

/** Remember the opened workspace; the panel leaves the welcome page. */
export function rememberWorkspace(workspaceId: string): void {
  if (viewMemory.workspaceId !== workspaceId) clearData();
  viewMemory.workspaceId = workspaceId;
}

/** Remember the welcome page ("no workspace selected") and forget its data. */
export function rememberWelcomePage(): void {
  viewMemory.workspaceId = null;
  clearData();
}

/** Forget a workspace that is gone or no longer a Git repository. */
export function forgetWorkspace(workspaceId: string): void {
  if (viewMemory.workspaceId !== workspaceId) return;
  viewMemory.workspaceId = null;
  clearData();
}

/** @returns whether a mount should show the welcome page. */
export function opensOnWelcomePage(): boolean {
  return viewMemory.workspaceId === null;
}

/**
 * Remember the plugin state while a workspace is selected. State that does
 * not list the selected workspace as a Git repository is ignored, as is
 * everything remembered when there is no selection.
 */
export function rememberPluginState(state: PluginState): void {
  const workspaceId = viewMemory.workspaceId;
  if (workspaceId === null) return;
  const workspace = state.workspaces.find((entry) => entry.id === workspaceId);
  if (workspace === undefined || !workspace.isGitRepo) return;
  viewMemory.state = state;
}

/** Remember the commits loaded for the selected workspace. */
export function rememberHistory(history: GitHistoryMemory): void {
  if (viewMemory.workspaceId !== history.workspaceId) return;
  viewMemory.history = history;
}

/** @returns the remembered loaded history when it belongs to the selected workspace. */
export function recallHistory(workspaceId: string): GitHistoryMemory | null {
  const history = viewMemory.history;
  if (viewMemory.workspaceId !== workspaceId || history === null || history.workspaceId !== workspaceId) return null;
  return history;
}

/** Remember where the selected workspace's history list was scrolled to. */
export function rememberScrollTop(workspaceId: string, scrollTop: number): void {
  if (viewMemory.workspaceId !== workspaceId) return;
  viewMemory.scrollTop = scrollTop > 0 ? scrollTop : 0;
}

/** @returns the remembered scroll offset for the selected workspace. */
export function recallScrollTop(workspaceId: string): number {
  if (viewMemory.workspaceId !== workspaceId) return 0;
  return viewMemory.scrollTop;
}
