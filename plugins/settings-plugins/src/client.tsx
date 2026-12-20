/**
 * Browser half of dsh-plugin-settings-plugins.
 *
 * This source compiles to `lib/client.js`, which the Web/Desktop page loads as
 * a classic script. It registers one lazy module under the package name.
 *
 * Contributes the **Plugins** page to the Settings panel and owns no settings
 * of its own: every card on the page is registered by the plugin it configures.
 * The page declares one child slot for them:
 *
 *   settings.plugins.card — a list; each entry is one expandable card, keyed by
 *   its own id and ordered by `order`. The page renders the entries in order.
 *
 * A plugin claims the page through the `pluginSettings` client service: its
 * `contribute()` returns a disposer, and the Settings entry exists only while
 * at least one claim is held — no contributor, no entry, no empty page.
 *
 * A plugin that contributes a card keeps working when this bundle is absent —
 * its `ctx.inject` for the service never runs, and the slot is never declared,
 * so no settings surface appears.
 *
 * React and the shared UI primitives come from the page's module table; the
 * build keeps them external so they stay `require()` calls.
 */
import type { ComponentType, ReactNode } from 'react';
import { IconCordisPluginOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives';
import './client.css';

const NS = 'settings-plugins';
/** The Settings section id; the navigation icon registers under the same id. */
const SECTION = 'plugin-settings';
/** The list of expandable cards other plugins contribute to. */
const CARD_SLOT = 'settings.plugins.card';

const DICT: Record<string, Record<string, string>> = {
  en: { nav: 'Plugins' },
  zh: { nav: '插件' },
};

interface SlotProps {
  t?: (key: string) => string;
  renderSlot(name: string, props: Record<string, unknown>): ReactNode;
  size?: number;
}

interface SlotRegistrationOptions {
  name: string;
  id: string;
  order?: number;
  locale?: string;
  label?: () => string;
  children?: Record<string, { kind: 'list'; scope: 'root' }>;
}

interface PluginSettingsService {
  contribute(): () => void;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;
  provide(name: 'pluginSettings', value: PluginSettingsService): void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): (key: string) => string;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<SlotProps>): () => void;
  };
}

/** The Plugins page: its title and every card other plugins registered. */
function PluginsSection(props: SlotProps) {
  const t = typeof props.t === 'function' ? props.t : (key: string) => key;
  return (
    <div className="dsh-plugin-settings-plugins-section">
      <h2 className="dsh-plugin-settings-plugins-pageTitle">{t('nav')}</h2>
      <div className="dsh-plugin-settings-plugins-cards">{props.renderSlot(CARD_SLOT, {})}</div>
    </div>
  );
}

/** The Plugins navigation glyph beside the Settings rail entry. */
function PluginsIcon(props: SlotProps) {
  return <IconCordisPluginOutlineMedium size={typeof props.size === 'number' ? props.size : 16} />;
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, DICT), 'settings-plugins: dictionaries');
  const t = ctx.locale.bind(NS);

  // The page exists only while at least one plugin claims it. A consumer
  // keeps its claim under its own effect, so disabling the last consumer
  // withdraws the claim and the Settings entry disappears instead of
  // leaving an empty page. The page itself declares the card slot, so the
  // slot and every registered card go away with the claim too.
  let contributors = 0;
  let sectionInjection: (() => void) | undefined;
  const show = () => {
    if (contributors === 0 || sectionInjection !== undefined) return;
    sectionInjection = ctx.slots.inject('settings.section', () =>
      ctx.slots.register(
        {
          name: 'settings.section',
          id: SECTION,
          order: 30,
          locale: NS,
          label: () => t('nav'),
          children: { [CARD_SLOT]: { kind: 'list', scope: 'root' } },
        },
        PluginsSection,
      ),
    );
  };
  const hide = () => {
    if (contributors > 0 || sectionInjection === undefined) return;
    sectionInjection();
    sectionInjection = undefined;
  };
  ctx.provide('pluginSettings', {
    /**
     * Claim the Plugins page for one contributing plugin.
     * @returns the disposer that withdraws this claim.
     */
    contribute() {
      contributors += 1;
      show();
      let withdrawn = false;
      return () => {
        if (withdrawn) return;
        withdrawn = true;
        contributors -= 1;
        hide();
      };
    },
  });

  // The navigation icon may stay registered: an icon whose section id has
  // no section never renders.
  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register({ name: 'settings.section.icon', id: SECTION }, PluginsIcon),
  );
}
