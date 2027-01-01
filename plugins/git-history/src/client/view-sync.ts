/** Synchronize the page's view memory with the Git History Host activation. */
import { normalizeStoredView, type GitHistoryStoredView } from '../shared/view-memory.js';
import { apiRequest } from './api.js';
import { ROUTES } from './constants.js';
import { restoreStoredView, snapshotStoredView, viewMemoryRevision } from './view-memory.js';

const SAVE_DELAY_MS = 250;

let saveQueue: Promise<void> = Promise.resolve();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function viewOf(body: unknown): GitHistoryStoredView | null {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  return normalizeStoredView((body as Record<string, unknown>).view);
}

/**
 * Restore the Host's remembered view into this fresh client module. Local
 * changes made before or during the request always win.
 */
export async function hydrateViewMemoryFromHost(): Promise<void> {
  if (viewMemoryRevision() !== 0) return;
  try {
    const body = await apiRequest<unknown>(ROUTES.view);
    if (viewMemoryRevision() !== 0) return;
    const view = viewOf(body);
    if (view !== null) restoreStoredView(view);
  } catch {
    // The Host keeps this memory as a convenience; a failed read must not block the panel.
  }
}

/** Send the current view to the Host, preserving the order of writes from this page. */
export function persistViewMemory(): void {
  const body = JSON.stringify({ view: snapshotStoredView() });
  saveQueue = saveQueue.then(async () => {
    try {
      await apiRequest(ROUTES.view, { method: 'POST', body });
    } catch {
      // The panel still works from module memory when a save cannot be delivered.
    }
  });
}

/** Save after scroll updates settle instead of on every scroll event. */
export function scheduleViewMemorySave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    persistViewMemory();
  }, SAVE_DELAY_MS);
}
