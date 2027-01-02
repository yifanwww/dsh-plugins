# Command palette

Search sessions, switch views and run common actions from a keyboard palette. The palette
is in private development.

## Install

Install from the npm registry in a CLI-managed profile.

```sh
dsh plugin add @dshai/command-palette
```

On Desktop, enter `@dshai/command-palette` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/command-palette`.

## What it does

- **Search sessions.** Press `Ctrl+Shift+K` (`Cmd+Shift+K` on macOS Desktop) to search by
  session title, workspace, ID or message content. Content hits show the matching text in
  context.
- **Run commands.** Press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS Desktop), or type a leading
  `>` in session search. Go to current sidebar views or Settings, or run actions such as
  **New session**, **New session in workspace**, **Add workspace**, **Workspace files**,
  **Browser**, **New terminal**, **Open keyboard shortcuts**, the font-size actions,
  **Change language**, **Change theme** and the sidebar toggles.
- **Repeat recent commands.** Commands you run from the palette whose titles match come back
  first, latest first; with only `>`, all recent commands lead. The first recent row shows
  **Recently used** beside it. The selected recent row shows ×; click it to remove that
  command from the list.
- **See direct and similar matches separately.** Commands matched by their displayed name
  follow recent commands as **Other commands**; commands matched only through keywords or IDs
  appear below them as **Similar commands**, even if recently used. The whole query must match
  one field, in order, with each character used at most once; rows highlight only the matched
  non-whitespace characters. Other and Similar are ordered alphabetically by displayed title.
  Inline labels and dividers mark the groups.
- **Pick a choice.** **New session in workspace**, **Change language** and **Change theme**
  open a filterable picker in the same palette.

Commands with a dsh shortcut show its current keys. See the
[palette design](docs/design.md) for the complete behavior.

## Usage

1. Press `Ctrl+Shift+K` (`Cmd+Shift+K` on macOS Desktop) and type to search sessions. Use
   `↑`/`↓` and `Enter`, or click a row, to open a session.
2. Press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS Desktop), or type `>` at the start of a
   session query, to search commands. Recently used commands whose titles match appear first
   with **Recently used** beside the first recent row; leave the query at just `>` to see every
   command with recent ones first. Direct name matches follow as **Other commands**, and
   matches found only through keywords or IDs appear under **Similar commands**, even when
   recently used. Other and Similar are alphabetical, and highlighted characters show how the
   full query matched. Type to filter views and actions, then press `Enter` or click a row to
   run one. The selected recent row shows ×; click it to remove that command from the list
   without running it.
3. In **New session in workspace**, **Change language** or **Change theme**, filter the
   picker and press `Enter` or click a choice. `Escape` or a click outside closes the
   palette.

On Web, first assign shortcuts to **Search sessions in palette** and **Search commands in
palette** in **Settings → Keyboard shortcuts**.

## Limitations

- Search covers sessions, not workspace files or plugin pages. Archived sessions are
  excluded, and opening a content hit opens the session without jumping to the matched
  message.
- A session query beginning with `>` switches to command search instead of searching
  literally.
- Commands from other plugins are not included; only current sidebar views, Settings and
  the palette's built-in actions are available.
- Recent command history is kept in this browser (the 50 most recent commands), not in the
  dsh profile. It is not shared across browsers or machines; if browser storage is unavailable,
  it lasts only for the current page.
- **Add workspace** is omitted when its directory flow is unavailable. **Workspace files**,
  **Browser** and **New terminal** need an on-screen session and their tab provider; dsh
  disables Browser by default on Web. **Go to Settings** opens top-level Settings.
- **Open keyboard shortcuts** falls back to General Settings when the shortcut hook is
  unavailable.
- Further actions such as Browse plugins and Create plugin are not included yet. The
  Plugin Manager icon and preview illustration are placeholders.

## Development

See the [palette design](docs/design.md) for the command model, dsh contracts and
verification. The implementation starts at [the browser entry](src/client/index.tsx).
Run these commands from the [workspace root](../../docs/development.md).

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
