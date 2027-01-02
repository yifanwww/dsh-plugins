# Command palette

Search sessions and jump to views from a keyboard palette with Desktop `Ctrl+Shift+K`
(`Cmd+Shift+K` on macOS) for session search and `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS)
for command search. The palette is in private development: session search, **Go to**
commands generated from current sidebar views, **Go to Settings**, and palette actions for
**Open keyboard shortcuts**, **Increase font size**, **Decrease font size**, **Restore to
default font size**, **New session**, **New session in workspace**, **Add workspace**, **Workspace
files**, **Browser**, **New terminal**, **Change language**, **Change theme**, **Toggle left
sidebar** and **Toggle right sidebar** are implemented.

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
- Shows content snippets with highlighted terms, loads additional result pages when the list
  is scrolled to the end or keyboard navigation reaches the last row, and exposes explicit
  loading, indexing, metadata-only, no-match and error states.
- Opens command search in the same palette from **Search commands in palette**, with Desktop
  default `primary+shift+CodeP` and the same Web binding caveat. A leading `>` in the shared
  input switches to command search; deleting `>` switches back while preserving the
  remaining text.
- Lists **Go to** commands generated from the current `sidebar.panellist` registrations,
  including unpinned panels and panels added by other plugins, plus **Go to Settings** when
  Settings navigation is available. The list updates while the palette is open, marks the
  current view, and filters and ranks destinations locally without contacting the Host.
  Command search matches each query token against the command's displayed label first, then
  falls back to its keywords and id, so title matches lead keyword-only matches.
- Includes palette actions for **Open keyboard shortcuts**, **Increase font size**, **Decrease
  font size**, **Restore to default font size**, **New session**, **New session in workspace**,
  **Add workspace**, **Workspace files**, **Browser**, **New terminal**, **Change language**,
  **Change theme**, **Toggle left sidebar** and **Toggle right sidebar**. Open keyboard
  shortcuts opens dsh's existing
  Keyboard shortcuts dialog through its registered command, and falls back to general Settings
  where the shortcuts row lives when that hook is unavailable. Increase font size and Decrease
  font size step text, code and terminal font sizes together by one pixel within dsh's
  per-role ranges. Restore to default font size returns text, code and terminal to their dsh
  defaults of 14, 11 and 13 px. New session opens a new Session in the current Workspace,
  inheriting dsh's current-then-recent Workspace fallback.
  **New session in workspace** keeps the same palette open and replaces its content with a
  workspace picker; selecting a Workspace starts its Session there. The picker lists every
  registered Workspace, follows additions, renames and removals, and filters locally by
  workspace name, path and ID. Workspaces sharing a display name show a distinguishing path
  suffix, or their Workspace ID when their paths also match. Escape or an outside press closes
  the whole palette from the picker, with no back step. Add workspace drives the existing
  directory flow, then opens a new Session in the added or reused Workspace. Workspace files,
  Browser and New terminal invoke the same right-sidebar page opening behavior as their dsh
  commands. Toggle left sidebar uses the layout service. Toggle right sidebar and the three
  right-sidebar tab actions appear whenever a session is on screen, including a blank new
  session, and are absent on the no-session hero screen; each tab action also requires its dsh
  tab provider to be loaded.
- **Change language** and **Change theme** keep the same palette open and replace its content
  with a picker step, like **New session in workspace**. The language picker lists locales from
  dsh's live locale service with each language's own label and marks the active locale;
  selecting a language closes the palette and stores that preference through the locale
  service. The theme picker lists **Light**, **Dark**, **System** and any custom themes
  registered with dsh's live theme service, marks the current preference, and stores the
  selection through the theme service after closing. Custom themes appear under their
  registered IDs because dsh's theme definitions do not publish display labels. Both pickers
  update while open, filter locally by label and ID, and close the whole palette on Escape or
  an outside press; typing `>` there is ordinary picker-query text.
- Shows the current shortcut keys on commands that have a corresponding dsh shortcut: **Go to
  Settings**, **Open keyboard shortcuts**, **Increase font size**, **Decrease font size**,
  **New session**, **Add workspace**, **Workspace files**, **Browser**, **New terminal**,
  **Toggle left sidebar** and **Toggle right sidebar**. Increase font size and Decrease font
  size use dsh's fixed Desktop shortcuts where available. The display follows live changes
  from **Settings → Keyboard shortcuts**; commands without a corresponding shortcut, such as
  **New session in workspace**, **Restore to default font size**, **Change language** and
  **Change theme**, show none.
- Keeps keyboard focus in the search field: arrows move across rows, Enter opens the
  highlighted session, navigates to the highlighted view or Settings, or runs the
  highlighted action; Escape or an outside press closes the palette and restores focus. IME
  composition is not interrupted by search or navigation keys and switches mode only when
  it commits.

## Usage

1. Press `Ctrl+Shift+K` on Windows/Linux Desktop or `Cmd+Shift+K` on macOS Desktop.
2. Type part of a session title, workspace, ID or message content.
3. Use `↑`/`↓` and `Enter`, or click a row, to open the session. The matched message is not
   scrolled to or highlighted.
4. Scroll to the end of the session results, or move the selection to the last row with the
   keyboard, to load additional rows automatically.
5. For command search, press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS Desktop), or type a
   leading `>` into session search. Type part of a view name, `settings`, `new session`, a
   `workspace`, `add workspace`, `shortcuts`, `font size`, `restore default`, `language`,
   `theme`, `files`, `browser`, `terminal`, or `toggle left/right sidebar`; use `↑`/`↓` and
   `Enter`, or click a row, to close the palette and navigate or run the action. Select
   **New session** for the current Workspace or **New session in workspace** to open a
   workspace picker in the same palette. Type to filter the workspace picker by name, path
   or ID, then press `Enter` or click a Workspace to start its Session. Select **Change
   language** or **Change theme** to open its picker in the same palette, filter by label
   or ID, and press `Enter` or click a choice to apply it; `Escape` or an outside press
   closes the whole palette. Commands with a corresponding dsh shortcut show its current
   keys on the right. Typing or deleting the leading `>` switches modes and keeps the
   remaining query text.

On Web, first assign shortcuts to **Search sessions in palette** and **Search commands in
palette** in **Settings → Keyboard shortcuts**.

## Limitations

- Further actions such as Browse plugins and Create plugin are not included yet.
- **Add workspace** is omitted when its workspace service or existing directory flow is
  unavailable.
- **Workspace files**, **Browser** and **New terminal** are omitted without an on-screen
  session or when their dsh tab provider is unavailable; dsh disables Browser by default on
  Web.
- **Open keyboard shortcuts** uses dsh's registered shortcut command through its internal
  shortcut registry because dsh 0.4 exposes no public execution API; if that hook is
  unavailable, it opens General Settings where the shortcuts row lives. **Workspace files**
  uses the same registry to preserve the built-in behavior of focusing an already-open
  preview navigator, and falls back to opening the files page if the hook is unavailable.
- **Go to Settings** opens top-level Settings, not a specific Settings section.
- Commands from other plugins are not accepted; only current sidebar panel registrations,
  Settings and the palette's built-in actions are surfaced.
- A session query beginning with `>` cannot be searched literally because the leading
  character switches to command search.
- Opening a content hit opens its session; message-level jump and highlighting are outside
  this slice.
- Archived sessions are excluded and there is no archived filter. Workspace file contents and
  plugin pages are not searched.
- The Plugin Manager icon and preview illustration are starter placeholders until the
  palette behavior and its artwork are designed.

## Development

The implementation lives under `src/client/`: local matching and result merging in
`session-search.ts`, the Host stream state machine in `search-controller.ts`, the private
command registry in `command-registry.ts`, command ranking in `command-search.ts`,
shared local text scoring in `query-match.ts`, workspace picker choices and filtering in
`workspace-picker.ts`, language and theme picker choices and filtering in
`preference-picker.ts`, workspace-add state in `workspace-add.ts`, and the overlay in
`CommandPaletteOverlay.tsx`.
Run these commands from the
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
