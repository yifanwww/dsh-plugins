/** Synchronize the page's view memory with the GitHub Host activation. */
import { normalizeGitHubViewMemory, type GitHubViewMemory } from '../shared/view-memory.js';
import { apiRequest } from './api.js';
import { ROUTES } from './constants.js';
import { restoreGitHubViewMemory, snapshotGitHubViewMemory, viewMemoryRevision } from './view-memory.js';

let saveQueue: Promise<void> = Promise.resolve();

function viewOf(body: unknown): GitHubViewMemory | null {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  return normalizeGitHubViewMemory((body as Record<string, unknown>).view);
}

/**
 * Restore the Host's remembered view into this fresh client module. Local
 * changes made before or during the request always win.
 */
export async function hydrateGitHubViewMemoryFromHost(): Promise<void> {
  if (viewMemoryRevision() !== 0) return;
  try {
    const body = await apiRequest<unknown>(ROUTES.view);
    if (viewMemoryRevision() !== 0) return;
    const view = viewOf(body);
    if (view !== null) restoreGitHubViewMemory(view);
  } catch {
    // The Host keeps this memory as a convenience; a failed read must not block the panel.
  }
}

/** Send the current view to the Host, preserving the order of writes from this page. */
export function persistGitHubViewMemory(): void {
  const body = JSON.stringify({ view: snapshotGitHubViewMemory() });
  saveQueue = saveQueue.then(async () => {
    try {
      await apiRequest(ROUTES.view, { method: 'POST', body });
    } catch {
      // The panel still works from module memory when a save cannot be delivered.
    }
  });
}
