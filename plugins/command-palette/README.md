# Command palette

Keyboard palette for navigating views, running commands and finding sessions. The package
is scaffolded for private development; palette behavior is not implemented yet.

## Install

Install from the npm registry in a CLI-managed profile.

```sh
dsh plugin add @dshai/command-palette
```

On Desktop, enter `@dshai/command-palette` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/command-palette`.

## What it does

No palette behavior is implemented yet. The enabled bundle loads empty Host and browser
entries without adding interface elements or changing shortcuts.

## Usage

Nothing to use yet. The [design](docs/design.md) describes the planned shortcut, view
navigation, commands and session search.

## Limitations

- Only the package scaffold, build and profile link exist. Go to views, commands, session
  search, the shortcut and the overlay are planned.
- The Plugin Manager icon and preview illustration are starter placeholders until the
  palette behavior and its artwork are designed.

## Development

Implement the palette from [the design](docs/design.md). Run these commands from the
[workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/command-palette build
pnpm --filter @dshai/command-palette lint
pnpm --filter @dshai/command-palette typecheck
pnpm --filter @dshai/command-palette test
```

After building, [link your checkout](../../docs/development.md#link-a-checkout) at
`plugins/command-palette` to try local changes.

## Changelog

[Command palette release history](CHANGELOG.md)
