import { FOCUS_ROUTE } from './constants';
import type { ClientContext, NotificationConfig, PendingInteraction, SettingsStore, Translate } from './types';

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
 * could not do it.
 *
 * Desktop's Host runs the app executable in Node mode. It can start the same
 * executable as a normal second app instance; Electron's single-instance
 * handoff makes the running app restore and focus its main window. Only Desktop
 * pages expose the `dshDesktop` bridge, so ordinary browser notifications keep
 * using the browser's own focus behavior. The request is fire-and-forget:
 * changing to the right Session must not wait for the window to come forward.
 */
function requestDesktopWindowFocus(): void {
  const desktop = (window as Window & { dshDesktop?: unknown }).dshDesktop;
  if (desktop === undefined || desktop === null) return;
  try {
    void fetch(FOCUS_ROUTE, {
      method: 'POST',
      cache: 'no-store',
      keepalive: true,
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
 * The browser request stays best effort; DSH Desktop needs the Host relaunch
 * when the page was already away, because its renderer cannot restore the
 * native window itself.
 */
export function focusWindowFromNotification(): void {
  const wasAway = isAway();
  try {
    window.focus();
  } catch {
    // A window hidden to the tray may refuse focus; navigation still runs.
  }
  // Desktop's page-level focus request above cannot restore a minimized or
  // hidden BrowserWindow. Its Host can use the app's existing single-instance
  // activation path instead. Skip the extra process when the page was focused.
  if (wasAway) requestDesktopWindowFocus();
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
