# Command palette

Search sessions from a keyboard palette with Desktop `Ctrl+Shift+K` (`Cmd+Shift+K` on
macOS). The palette is in private development: session search is implemented, while
planned command search (`Ctrl+Shift+P` with a leading `>`) and switching modes by typing or
deleting `>` are still planned.

## Install

Install from the npm registry in a CLI-managed profile.

```sh
dsh plugin add @dshai/command-palette
```

On Desktop, enter `@dshai/command-palette` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/command-palette`.

## What it does

- Opens session search in one modal palette from the **Search sessions in palette** command,
  visible and editable in **Settings → Keyboard shortcuts**. Its Desktop default is
  `primary+shift+CodeK`; Web is unbound by default until browser delivery is checked, so
  bind it in Settings to use it there.
- Searches sessions from two layers: immediate local matches on session titles, workspace
  labels and IDs, plus a debounced Host full-text stream over indexed titles, messages,
  thinking and tool calls.
- Keeps blank, archived, subagent and side sessions out of the results. Literal metadata
  matches lead, Host content hits follow, then partial-word and fuzzy metadata matches,
  deduplicated by session.
- Shows content snippets with highlighted terms, a **Show more** row instead of flooding
  the list, and explicit loading, indexing, metadata-only, no-match and error states.
- Keeps keyboard focus in the search field: arrows move across rows, Enter opens the
  highlighted session, Escape or an outside press closes the palette and restores focus.
  IME composition is not interrupted by search or navigation keys.

## Usage

1. Press `Ctrl+Shift+K` on Windows/Linux Desktop or `Cmd+Shift+K` on macOS Desktop.
2. Type part of a session title, workspace, ID or message content.
3. Use `↑`/`↓` and `Enter`, or click a row, to open the session. The matched message is not
   scrolled to or highlighted.
4. Use **Show more** when session results have additional rows.

On Web, first assign a shortcut to **Search sessions in palette** in
**Settings → Keyboard shortcuts**.

## Limitations

- Only session search is implemented. Command search, including **Go to** entries for views
  and Settings, its `Ctrl+Shift+P` shortcut and the leading `>` mode switch are planned.
- Opening a content hit opens its session; message-level jump and highlighting are outside
  this slice.
- Archived sessions are excluded and there is no archived filter. Workspace files and
  plugin pages are not searched.
- The Plugin Manager icon and preview illustration are starter placeholders until the
  palette behavior and its artwork are designed.

## Development

The implementation lives under `src/client/`: local matching and result merging in
`session-search.ts`, the Host stream state machine in `search-controller.ts`, and the
overlay in `CommandPaletteOverlay.tsx`. Run these commands from the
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
