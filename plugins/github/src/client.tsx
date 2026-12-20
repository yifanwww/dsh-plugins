import { GitHubPanel } from './github-panel';
import { GitHubPanelIcon } from './icons';
import { PANEL_ID, NS } from './constants';
import { en, zh } from './locales';
import type { ClientContext } from './types';
import './client.css';

export const inject = ['slots', 'locale'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'github: dictionaries');
  const t = ctx.locale.bind(NS);
  ctx.slots.inject('main', () =>
    ctx.slots.register(
      {
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      },
      GitHubPanel,
    ),
  );
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 20,
        locale: NS,
        label: () => t('panel'),
      },
      GitHubPanelIcon,
    ),
  );
}
