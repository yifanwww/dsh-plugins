# dsh-plugin-settings-plugins

The **Plugins** page in Settings: one home where every plugin that brings settings expands its own
card. The page itself holds no settings — it exists so plugins do not each add a separate Settings
entry.

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/settings-plugins"
```

Remove it with `dsh plugin remove dsh-plugin-settings-plugins`, or from the app's **Plugins** page.

## What it does

Adds **Plugins** (插件) to the Settings navigation, after Agent presets. The page lists one
expandable card per contributing plugin; opening a card reveals that plugin's settings. With no
contributing plugin the entry is hidden.

## Usage

Open **Settings → Plugins** and expand a card. The entry exists only while at least one plugin
claims the page, so Settings never shows an empty Plugins page. Nothing is saved here: each card
belongs to its plugin and uses that plugin's own settings storage.

### Adding a card from a plugin

A contributing plugin claims the page and registers its card into the page's child slot:

```js
// 1. Claim the page; the disposer withdraws the claim when the plugin unloads.
ctx.inject(['pluginSettings'], (scope) => {
  scope.effect(() => scope.pluginSettings.contribute(), '<plugin>: settings page claim');
});

// 2. Register the card; the page declares this slot while a claim is held.
ctx.slots.inject('settings.plugins.card', () =>
  ctx.slots.register(
    {
      name: 'settings.plugins.card',
      id: 'my-plugin',
      order: 10,
      locale: NS,
    },
    Card,
  ),
);
```

- The claim keeps the Settings entry visible; when the last claim is withdrawn the page — and its
  cards — disappear again. Without this bundle installed the injected callback never runs and the
  slot is never declared, so the plugin works with no settings surface at all.
- Give each card a stable `id` that is unique in the slot; the bundled contributor uses
  `os-notify`. The slot is a list with id-keyed cells, and a second entry with the same `id` at the
  same priority throws. `order` places the cards.
- Register the title and copy through your own locale namespace, as the card's `locale` option
  names it.
- The entry renders as a child of the page, so style it as a self-contained settings card.

## Limitations

- **Manual install.** A plugin that contributes a card does not install this bundle. Install it
  once per profile; without it the slot is never declared, so contributed cards never appear and
  the contributing plugins simply work without a settings surface.
- **Claim and card go together.** A card registered without a claim never shows: the page is only
  registered while a claim is held.
- **One owner.** The section id (`plugin-settings`) and the card slot name belong to this bundle;
  another copy of a Plugins page would either replace this entry or fail on the duplicate child
  slot.

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check                                           # validate plugins and verify lib/client.js
pnpm typecheck                                       # typecheck plugins that define it
pnpm format                                          # write Prettier formatting
pnpm --filter dsh-plugin-settings-plugins typecheck  # TypeScript check for src/client.tsx
pnpm --filter dsh-plugin-settings-plugins check:build # fail when lib/client.js is stale
pnpm --filter dsh-plugin-settings-plugins build      # rebuild lib/client.js from src/client.tsx
pnpm test                                            # client registration tests
```

`lib/client.js` is generated from `src/client.tsx`; edit the TSX and rebuild rather than editing
the served file by hand. The generated file is tracked so installing from the Git URL needs no
build step. The root `pnpm check` runs this plugin's `check:build`, and `pnpm typecheck` runs its
TypeScript check, so a source edit without a matching rebuild fails the check. The browser
stylesheet lives in `src/client.css`; the build embeds it in `lib/client.js`.

Then install it once per profile: **Plugins > Add plugin** with the absolute path of this
directory, or let an agent call `plugin_manager` `install_bundle` with that path.

`@deepseek-ai/dsh-client-ui-primitives` imports are declared in `src/ui-primitives.d.ts` as a
minimal typing surface for the module-table entry dsh supplies at runtime.

Browser changes are picked up by the running page once the build rewrites `lib/client.js`. Host
changes need the plugin to restart: restart the app, or configure the profile's `hmr` row (see
the repo's `docs/references/plugin-development-notes.md`).

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
