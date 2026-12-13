/**
 * Browser half of dsh-plugin-settings-plugins.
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
 * Only module-table entries may be required here: React and the shared UI
 * primitives, for the same navigation glyph the shipped settings pages use.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-settings-plugins',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { IconCordisPluginOutlineMedium } = require('@deepseek-ai/dsh-client-ui-primitives');

    const NS = 'settings-plugins';
    /** The Settings section id; the navigation icon registers under the same id. */
    const SECTION = 'plugin-settings';
    /** The list of expandable cards other plugins contribute to. */
    const CARD_SLOT = 'settings.plugins.card';

    const DICT = {
      en: { nav: 'Plugins' },
      zh: { nav: '插件' },
    };

    const STYLES = [
      '.dsh-plugin-settings-plugins-section{display:flex;flex-direction:column;gap:28px;width:100%;max-width:720px;min-width:0;padding:8px 0;color:var(--dsw-alias-label-primary,#111417);}',
      '.dsh-plugin-settings-plugins-pageTitle{margin:0 0 -4px;font-size:18px;line-height:28px;font-weight:500;}',
      '.dsh-plugin-settings-plugins-cards{display:flex;flex-direction:column;gap:12px;width:100%;min-width:0;}',
    ].join('');

    /** The Plugins page: its title and every card other plugins registered. */
    function PluginsSection(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key;
      return h(
        'div',
        { className: 'dsh-plugin-settings-plugins-section' },
        h('h2', { className: 'dsh-plugin-settings-plugins-pageTitle' }, t('nav')),
        h('div', { className: 'dsh-plugin-settings-plugins-cards' }, props.renderSlot(CARD_SLOT, {})),
      );
    }

    /** The Plugins navigation glyph beside the Settings rail entry. */
    function PluginsIcon(props) {
      return h(IconCordisPluginOutlineMedium, { size: typeof props.size === 'number' ? props.size : 16 });
    }

    /** Install the page stylesheet for the lifetime of this module. */
    function installStyles() {
      const style = window.document.createElement('style');
      style.setAttribute('data-plugin', 'dsh-plugin-settings-plugins');
      style.textContent = STYLES;
      window.document.head.append(style);
      return () => style.remove();
    }

    return {
      /** Services this module needs before it is applied. */
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'settings-plugins: dictionaries');
        ctx.effect(installStyles, 'settings-plugins: styles');
        const t = ctx.locale.bind(NS);

        // The page exists only while at least one plugin claims it. A consumer
        // keeps its claim under its own effect, so disabling the last consumer
        // withdraws the claim and the Settings entry disappears instead of
        // leaving an empty page. The page itself declares the card slot, so the
        // slot and every registered card go away with the claim too.
        let contributors = 0;
        let sectionInjection;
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
      },
    };
  },
});
