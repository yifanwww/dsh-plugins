import { FOCUS_ROUTE } from './constants.js';
import type { ClientContext, NotificationConfig, PendingInteraction, SettingsStore, Translate } from './types.js';

/** `abcd1234` for a Session id whose title is missing. */
function shortId(sessionId: string): string {
  const text = String(sessionId);
  const parts = text.split('-');
  const tail = parts[parts.length - 1];
  return tail === undefined || tail === '' ? text.slice(0, 8) : tail.slice(0, 8);
}

/**
 * Whether the user is away from the window.
 *
 * `visibilityState` covers a hidden or minimized window; `hasFocus` covers
 * the window still on screen while another application owns the keyboard.
 */
function isAway(): boolean {
  const document = window.document;
  if (document.visibilityState === 'hidden') return true;
  return typeof document.hasFocus === 'function' && !document.hasFocus();
}

/**
 * Ask the plugin Host to wake DSH Desktop after the page-level `window.focus()`
 * could not restore a minimized or tray-hidden window.
 *
 * Desktop pages either expose the `dshDesktop` bridge or run on the `dsh-app:`
 * scheme, so ordinary browser notifications keep using the browser's own focus
 * behavior. The request is fire-and-forget: changing to the right Session must
 * not wait for the window to come forward.
 */
function requestDesktopWindowFocus(): void {
  const desktop = (window as Window & { dshDesktop?: unknown }).dshDesktop;
  const protocol = (window as { location?: { protocol?: unknown } }).location?.protocol;
  if ((desktop === undefined || desktop === null) && protocol !== 'dsh-app:') return;
  try {
    void fetch(FOCUS_ROUTE, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }).catch(() => {
      // A browser or an older Host may not serve this route. Navigation still runs.
    });
  } catch {
    // Window activation is best effort; the Session still opens below.
  }
}

/**
 * Bring the DSH window forward after the user clicks a notification.
 *
 * The page-level focus request stays best effort; DSH Desktop also needs the
 * Host's `dsh://open` handoff.
 */
export function focusWindowFromNotification(): void {
  try {
    window.focus();
  } catch {
    // A window hidden to the tray may refuse focus; navigation still runs.
  }
  // Desktop's page-level focus request cannot restore a minimized or hidden
  // BrowserWindow, and focus state at notification-click time is unreliable.
  // Ask the Host to open Desktop's activation link on every Desktop click.
  requestDesktopWindowFocus();
}

/**
 * Fire one operating-system notification.
 *
 * The tag carries a counter so Windows and macOS show a new toast per event
 * instead of replacing the previous one.
 */
function showNotification(
  title: string,
  body: string,
  sessionId: string,
  config: NotificationConfig,
  ctx: ClientContext,
): void {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'denied') return;
  let notification: Notification;
  try {
    notification = new Notification(title, {
      body,
      silent: config.sound !== true,
      tag: `dsh-plugin-os-notify-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    });
  } catch (error) {
    console.error('os-notify: showing a system notification failed', error);
    return;
  }
  notification.onclick = () => {
    focusWindowFromNotification();
    if (typeof sessionId === 'string' && sessionId !== '') {
      try {
        ctx.uiWorkspace?.openSession?.(sessionId);
      } catch {
        // The Session may have been archived or removed.
      }
    }
    notification.close();
  };
}

/** Localized body for one pending interaction. */
function waitingBody(interaction: PendingInteraction | null | undefined, t: Translate): string {
  switch (interaction?.kind) {
    case 'approval':
      return t('waitingApproval');
    case 'question':
      return t('waitingQuestion');
    case 'plan-review':
      return t('waitingPlan');
    default:
      return t('waitingGeneric');
  }
}

/**
 * Watch every Session's running and pending state.
 *
 * `uiSession.sessionStatus` reports `{running, pendingInteraction}` per
 * Session id, including Sessions the main view is not showing. One pass
 * compares it with the previous snapshot: a running→idle transition is a
 * finished turn, and a new `pendingInteraction.key` is new waiting work.
 *
 * @returns the disposer that stops watching.
 */
export function createEngine(ctx: ClientContext, store: SettingsStore, t: Translate): () => void {
  const status = ctx.uiSession.sessionStatus;
  const previous = new Map<string, { running: boolean; pending: string | undefined }>();

  const tick = () => {
    const config = store.getSnapshot().config;
    const rows = ctx.sessions.list.getSnapshot().byId;
    const seen = new Set<string>();
    for (const [sessionId, entry] of status.getSnapshot()) {
      seen.add(sessionId);
      const row = rows[sessionId];
      if (row === undefined) continue;
      const before = previous.get(sessionId);
      const pendingKey = typeof entry.pendingInteraction?.key === 'string' ? entry.pendingInteraction.key : undefined;
      previous.set(sessionId, { running: entry.running === true, pending: pendingKey });
      if (before === undefined) continue;
      if (row.origin === 'subagent' && config.includeSubagents !== true) continue;
      if (config.whenFocused !== true && !isAway()) continue;
      const title =
        typeof row.displayTitle === 'string' && row.displayTitle !== '' ? row.displayTitle : shortId(sessionId);
      if (before.running === true && entry.running !== true && config.turnEnd === true) {
        showNotification(title, t('turnEndBody'), sessionId, config, ctx);
      }
      if (pendingKey !== undefined && pendingKey !== before.pending && config.approval === true) {
        showNotification(title, waitingBody(entry.pendingInteraction, t), sessionId, config, ctx);
      }
    }
    for (const sessionId of [...previous.keys()]) if (!seen.has(sessionId)) previous.delete(sessionId);
  };

  const unsubscribe = status.subscribe(tick);
  tick();
  return unsubscribe;
}
