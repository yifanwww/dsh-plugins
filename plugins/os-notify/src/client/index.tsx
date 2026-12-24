/**
 * Browser half of @dshai/os-notify.
 *
 * Two contributions, both started from this entry:
 *
 *   - a card on the **Plugins** page of the Settings panel — five toggles, a
 *     permission line, and a test notification. The page belongs to
 *     `@dshai/settings-plugins`; this module registers the **OS
 *     Notifications** card into the `settings.plugins.card` slot that page
 *     declares, and claims the page through the hub's `pluginSettings` service
 *     so the Settings entry exists only while this plugin is enabled. Without
 *     that bundle the settings are not shown, and the notification engine below
 *     still runs.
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
import { CARD_SLOT, NS } from './constants.js';
import { en, zh } from './locales.js';
import { createEngine } from './notifications.js';
import { createSettingsCard } from './settings-card.js';
import { createStore } from './settings.js';
import type { ClientContext } from './types.js';
import './client.css';

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'uiSession', 'uiSession.sessionStatus', 'sessions', 'uiWorkspace'];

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

  // The Plugins settings page owns the section and appears only while a
  // plugin claims it; claim it here so the entry follows this plugin.
  // Without `@dshai/settings-plugins` this inject never runs and the
  // plugin simply shows no settings.
  ctx.inject(['pluginSettings'], (scope) => {
    scope.effect(() => scope.pluginSettings.contribute(), 'os-notify: settings page claim');
  });

  // The page declares the card slot; this module adds one card to it.
  ctx.slots.inject(CARD_SLOT, () =>
    ctx.slots.register(
      { name: CARD_SLOT, id: 'os-notify', order: 10, locale: NS, label: () => t('cardTitle') },
      createSettingsCard(store, t),
    ),
  );
}
