import { BUNDLE_NAME, NS, PANEL_ID, SETTINGS_SLOT } from './constants.js';
import { GitHistoryPanel } from './git-history-panel.js';
import { GitHistoryIcon } from './icons.js';
import { en, zh } from './locales.js';
import { GitHistorySettingsForm } from './settings-form.js';
import type { ClientContext } from './types.js';
import './client.css';

export const inject = ['slots', 'locale'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'git-history: dictionaries');
  const t = ctx.locale.bind(NS);

  ctx.slots.inject('main', () =>
    ctx.slots.register(
      {
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      },
      GitHistoryPanel,
    ),
  );

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 30,
        locale: NS,
        label: () => t('panel'),
      },
      GitHistoryIcon,
    ),
  );

  // The Plugins page declares the bundle configuration slot; this module
  // supplies the settings form for its own bundle while the client is loaded.
  ctx.slots.inject(SETTINGS_SLOT, () =>
    ctx.slots.register({ name: SETTINGS_SLOT, key: BUNDLE_NAME, locale: NS }, GitHistorySettingsForm),
  );
}
