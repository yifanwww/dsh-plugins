import { CARD_SLOT, NS, PANEL_ID } from './constants';
import { GitHistoryPanel } from './git-history-panel';
import { GitHistoryIcon } from './icons';
import { en, zh } from './locales';
import { GitHistorySettingsCard } from './settings-card';
import type { ClientContext } from './types';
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

  // The Plugins settings page owns the section and appears only while a
  // plugin claims it. Without `dsh-plugin-settings-plugins` this inject never
  // runs and the plugin simply shows no settings surface.
  ctx.inject(['pluginSettings'], (scope) => {
    scope.effect(() => scope.pluginSettings.contribute(), 'git-history: settings page claim');
  });

  // The Plugins page declares the card slot; this module adds one card to it.
  ctx.slots.inject(CARD_SLOT, () =>
    ctx.slots.register(
      {
        name: CARD_SLOT,
        id: PANEL_ID,
        order: 20,
        locale: NS,
        label: () => t('cardTitle'),
      },
      GitHistorySettingsCard,
    ),
  );
}
