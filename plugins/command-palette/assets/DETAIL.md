## Command palette

This plugin is in private development. Session search is available: press `Ctrl+Shift+K`
(`Cmd+Shift+K` on macOS) to open the palette, search session titles, workspaces, IDs and
indexed message content, and press Enter to open a session. Command search is available for
**Go to** navigation and palette actions: press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS), or
type a leading `>` in session search. It lists the current sidebar views, **Go to
Settings**, **Open keyboard shortcuts**, **Increase font size**, **Decrease font size**,
**Restore to default font size**, **New session** in the current workspace, **New session in
workspace**, **Add workspace**, **Change language**, **Change theme**, **Workspace files**,
**Browser**, **New terminal**, **Toggle left sidebar** and **Toggle right sidebar**; type to
filter and press Enter to navigate or run it. **New session in workspace** opens a workspace
picker in the same palette, where you can
filter registered workspaces by name, path or ID and press Enter or click one to start a
session there; Escape or clicking outside closes the whole palette. Toggle right sidebar,
Workspace files, Browser and New terminal are available while a session is on screen,
including a blank new session, and the tab actions require their dsh tab provider. Increase
and Decrease font size step the text, code and terminal sizes together, and Restore to default
font size returns them to 14, 11 and 13 px. **Change language** and **Change theme** open
pickers in the same palette: the language picker lists dsh's available languages and marks the
active one, while the theme picker lists Light, Dark, System and any registered custom themes;
both filter locally by label or ID and apply the choice after closing. Typing or deleting the
leading `>` switches modes
and keeps the remaining text. Commands with a corresponding shortcut show its current keys on
the right; rebindable shortcuts update after changes in Settings, while dsh's fixed shortcuts
stay read-only.

![Placeholder illustration for the planned palette](preview.svg)
