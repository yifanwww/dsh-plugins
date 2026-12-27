/**
 * Browser half of @dshai/os-notify.
 *
 * Two contributions, both started from this entry:
 *
 *   - a settings form on the **OS Notifications** page under **Plugins** —
 *     five toggles, a permission line, and a test notification. dsh's Plugins
 *     page declares the bundle configuration slot; this module registers the
 *     form for its own bundle, so it appears only while this plugin is enabled.
 *   - a notification engine — watches the Session status map and fires one
 *     operating-system notification when a turn finishes or a Session starts
 *     waiting for the user.
 *
 * The engine keeps no timer and no polling: `uiSession.sessionStatus` is an
 * observable snapshot, and one `subscribe` covers every Session. The first
 * snapshot only records state, so opening the page never replays old turns.
 *
 * React and the shared UI primitives come from the page's module table; the
 * build keeps them external so they stay `require()` calls.
 */
import { BUNDLE_NAME, NS, SETTINGS_SLOT } from './constants.js';
import { en, zh } from './locales.js';
import { createEngine } from './notifications.js';
import { createSettingsForm } from './settings-form.js';
import { createStore } from './settings.js';
import type { ClientContext } from './types.js';
import './client.css';

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'uiSession', 'uiSession:sessionStatus', 'sessions', 'uiWorkspace'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'os-notify: dictionaries');

  const store = createStore();
  const t = ctx.locale.bind(NS);
  void store.load();

  // A settings file edited on another machine or in another window is
  // re-read when this window regains focus.
  ctx.effect(() => {
    const refresh = () => void store.load();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, 'os-notify: settings refresh');

  ctx.effect(() => createEngine(ctx, store, t), 'os-notify: session notifications');

  // The Plugins page declares the bundle configuration slot; this module
  // supplies the settings form for its own bundle while the client is loaded.
  ctx.slots.inject(SETTINGS_SLOT, () =>
    ctx.slots.register({ name: SETTINGS_SLOT, key: BUNDLE_NAME, locale: NS }, createSettingsForm(store, t)),
  );
}
