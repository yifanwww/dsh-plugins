# Plugin settings

Configure supported dsh plugins from a single **Settings → Plugins** page.

## Install

Install from the npm registry in a CLI-managed profile:

```sh
dsh plugin add @dshai/settings-plugins
```

On Desktop, enter `@dshai/settings-plugins` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/settings-plugins`.

Enable at least one plugin that supplies a card, such as
[OS Notifications](../os-notify/README.md) or [Git History](../git-history/README.md).

## What it does

The page collects expandable cards from enabled plugins. Each plugin saves its own preferences.
The separate **Plugins** manager still handles installation and removal.

## Usage

Open **Settings → Plugins** and expand a card.

| Card                 | What you can change                                                        |
| -------------------- | -------------------------------------------------------------------------- |
| **OS Notifications** | Choose which events trigger alerts, set sound preferences and send a test. |
| **Git History**      | Set how many commits load initially and when you scroll.                   |

## Limitations

The page hides when no plugin requests it. If it is missing, check that this plugin and a
contributor are enabled in the same profile. Disabling this plugin hides the cards. Git History
and OS Notifications can continue using their saved preferences.

## Development

Follow [Adding a plugin settings card](docs/cards.md) to connect another plugin. To work on
the page itself, run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/settings-plugins build
pnpm --filter @dshai/settings-plugins lint
pnpm --filter @dshai/settings-plugins typecheck
pnpm --filter @dshai/settings-plugins test
```

## Changelog

[Plugin settings release history](CHANGELOG.md)
