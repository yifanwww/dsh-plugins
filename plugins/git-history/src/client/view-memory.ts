import type { GitHistoryMemory, GitHistoryStoredView } from '../shared/view-memory.js';
import type { PluginState } from './types.js';

export type { GitHistoryMemory } from '../shared/view-memory.js';

/**
 * What the Git History panel remembers while this client module is loaded.
 * Module memory survives the panel unmounting when the user opens another
 * sidebar entry; the Host keeps the selected workspace, loaded history and
 * scroll position in activation memory so they also survive this module being
 * replaced. A fresh app start opens on the welcome page.
 *
 * The last plugin state — the workspace list and settings — is remembered
 * even while the welcome page is showing, so that page paints immediately
 * too while it refreshes the list from the Host. While a workspace is
 * selected the memory also holds that workspace's loaded history and scroll
 * position. With no workspace selected those are cleared.
 */
export interface GitHistoryViewMemory {
  /** Workspace the user last opened, or null for the welcome page. */
  workspaceId: string | null;
  /** Last plugin state (workspace list and settings) loaded for the panel. */
  state: PluginState | null;
  /** All commits loaded for the selected workspace, with their pagination state. */
  history: GitHistoryMemory | null;
  /** Scroll offset of the history list's scroll container. */
  scrollTop: number;
}

export const viewMemory: GitHistoryViewMemory = { workspaceId: null, state: null, history: null, scrollTop: 0 };

let revision = 0;

/** A count of local view changes since this client module loaded. */
export function viewMemoryRevision(): number {
  return revision;
}

function clearSelectionData(): void {
  viewMemory.history = null;
  viewMemory.scrollTop = 0;
}

/** Remember the opened workspace; the panel leaves the welcome page. */
export function rememberWorkspace(workspaceId: string): void {
  if (viewMemory.workspaceId !== workspaceId) clearSelectionData();
  viewMemory.workspaceId = workspaceId;
  revision += 1;
}

/** Remember the welcome page ("no workspace selected") and forget its history data. */
export function rememberWelcomePage(): void {
  viewMemory.workspaceId = null;
  clearSelectionData();
  revision += 1;
}

/** Forget a workspace that is gone or no longer a Git repository. */
export function forgetWorkspace(workspaceId: string): void {
  if (viewMemory.workspaceId !== workspaceId) return;
  viewMemory.workspaceId = null;
  clearSelectionData();
  revision += 1;
}

/** @returns whether a mount should show the welcome page. */
export function opensOnWelcomePage(): boolean {
  return viewMemory.workspaceId === null;
}

/** Remember the plugin state, including the workspace list the welcome page shows. */
export function rememberPluginState(state: PluginState): void {
  viewMemory.state = state;
}

/** Remember the commits loaded for the selected workspace. */
export function rememberHistory(history: GitHistoryMemory): void {
  if (viewMemory.workspaceId !== history.workspaceId) return;
  viewMemory.history = history;
  revision += 1;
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
  revision += 1;
}

/** @returns the remembered scroll offset for the selected workspace. */
export function recallScrollTop(workspaceId: string): number {
  if (viewMemory.workspaceId !== workspaceId) return 0;
  return viewMemory.scrollTop;
}

/** The Host-owned portion of the current view. */
export function snapshotStoredView(): GitHistoryStoredView {
  return {
    workspaceId: viewMemory.workspaceId,
    history: viewMemory.history,
    scrollTop: viewMemory.scrollTop,
  };
}

/** Apply a validated Host view without counting it as a new local change. */
export function restoreStoredView(view: GitHistoryStoredView): void {
  viewMemory.workspaceId = view.workspaceId;
  viewMemory.history = view.history;
  viewMemory.scrollTop = view.scrollTop;
}
