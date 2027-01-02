# Command palette design

The command palette is in private development. The `@dshai/command-palette` package
implements the modal overlay, session search and its shortcut with local metadata matching
and Host full-text search, the shared-input two-mode keyboard model with both palette
shortcuts, and command search for generated **Go to** entries, **Go to Settings** and the
palette-owned **Open keyboard shortcuts**, **Increase font size**, **Decrease font size**,
**Restore to default font size**, **New session**, **New session in workspace**, **Add
workspace**, **Change language**, **Change theme**, **Workspace files**, **Browser**, **New
terminal**, **Toggle left sidebar** and **Toggle right sidebar** actions.
The plugin is browser-first and opens a keyboard palette with two modes sharing one overlay
and input: session search and command search. Command search can also continue into a
workspace, language or theme picker step in the same overlay. This guide owns the design:
the goal, the agreed MVP boundaries, the dsh contracts it relies on, and the questions left
for real use to settle.

The dsh client details below were checked against the running **dsh 0.4.0-rc.2** Desktop
profile; the workspace development target remains 0.4.0-rc.1. Session search, both palette
shortcuts, the leading `>` switch, generated Go to entries, Settings and the palette
actions, including the shortcut reference, font-size, language/theme preference and
right-sidebar tab actions, are implemented. The checks in [Verification](#verification)
distinguish automated coverage from the remaining live checks.

## Goal

A user should be able to stay on the keyboard to:

- switch to a registered sidebar view, such as Plugins, Automation tasks, Settings or a
  view another plugin adds;
- run a small set of common palette actions;
- find an active session from its title, workspace or ID, or from text in its messages,
  thinking and tool calls, and open it;
- open Settings, including **Keyboard shortcuts**, to rebind the palette's own shortcuts.
- open the keyboard shortcut reference, change font sizes, and open the workspace files,
  browser and terminal surfaces without leaving the keyboard.
- change the interface language or theme from the same in-palette picker flow.
- repeat commands chosen in earlier command searches, with matching recently used title
  matches leading the list, title matches followed by keyword-only similar matches, and
  recent commands removable from it.

The palette reuses dsh's existing search index, navigation services, slot registrations,
shortcut arbitration, theme and locale. It must not build a second index, replace the
sidebar, append another application to the document, or invoke shortcuts by synthesizing
keyboard events.

## Modes

The palette has two exclusive modes sharing one overlay and one input:

| Mode               | Source                                                                                                                                                                                                                                                                                                                                                                                                                                          | Selecting a row                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Session search** | Local session metadata and the Host session search stream                                                                                                                                                                                                                                                                                                                                                                                       | Close the palette and open the session                                                                                                                                       |
| **Command search** | A palette-private registry with **Go to** entries generated from current `sidebar.panellist` registrations, Settings when its navigation service is available, and the palette-owned Open keyboard shortcuts, Increase/Decrease/Restore to default font size, New session, New session in workspace, Add workspace, Change language, Change theme, Workspace files, Browser, New terminal, Toggle left sidebar and Toggle right sidebar actions | Close the palette and navigate or run the action; **New session in workspace**, **Change language** and **Change theme** instead keep the palette open for their picker step |

Only one mode is active at a time; session results never mix with commands. The design
follows VS Code's quick-input pattern: separate shortcuts choose the initial mode, and a
leading `>` prefix on the shared input lets the user switch modes while typing.

The workspace, language and theme pickers are not third top-level modes and not second
palettes. They are nested views of command search that replace the overlay's content in
place, like VS Code's **Snippets: Configure Snippets** flow: selecting a follow-up command
keeps the same quick input open and shows a second set of choices with its own placeholder.
Session results never mix with commands or picker choices.

**Go to** is not a separate mode or group. Navigation destinations are commands generated
from the current sidebar panel registrations, so actions and destinations share the
command-search list and activation path. This keeps plugin panels discoverable without a
third mode; each entry still states whether it navigates or acts.

### The `>` prefix

The leading `>` is real editable text in the shared input, not a decorative badge, so it
can be typed, pasted and deleted like any other character.

- The session-search shortcut opens session search with an empty input. The command-search
  shortcut opens command search with `>` already in the input. Their Settings labels
  distinguish them from the built-in sidebar session search.
- The mode is derived from the shared input: a leading `>` means command search; empty
  input or any other first character means session search. Only the first character
  selects the mode; the remaining text is the query. Paste follows the same rule.
- A leading `>` typed or pasted into session search switches to command search and keeps
  the remaining text as the query. Deleting the leading `>` from command search switches
  back to session search with the remaining text. For example, the session query `foo`
  becomes command query `>foo`, and deleting `>` returns to session query `foo`.
- Switching modes resets the active row. Leaving session search cancels or ignores its
  in-flight Host request. Command search never starts a session search request.
- IME composition is not interrupted. A composing `>` selects the mode only when the
  composition commits as the first input character.
- A session query that begins with `>` therefore cannot be searched literally in this
  slice; see [Open questions](#open-questions).
- Empty input in session search keeps the current hint and does not contact the Host.
  Command search with only `>` shows all currently available commands and Go to entries,
  without contacting the Host.

### Included in the MVP

- One modal overlay opened by two shortcuts registered through `ctx.shortcuts`, with both
  bindings visible and editable in **Settings → Keyboard shortcuts**.
- Two palette shortcut commands, one per mode, with distinct Settings labels and editable
  bindings; invoking the other palette shortcut while open switches modes, and invoking
  the active mode's shortcut closes the palette.
- The leading `>` shared-input mode switch, including preserved query text, paste, IME
  composition and reset of the active row when the mode changes.
- **Go to** commands inside command search for all currently registered sidebar panel
  entries, including unpinned panels that the sidebar hides behind **More**, and including
  panels added by other plugins while the palette is open.
- Settings as a Go to command.
- Palette-owned action commands sharing one list with the Go to commands: Open keyboard
  shortcuts, Increase font size, Decrease font size, Restore to default font size, New session
  in the current Workspace, New session in workspace opening a workspace picker in the same
  palette, Add workspace, Change language and Change theme opening their pickers in the same
  palette, Workspace files, Browser, New terminal, Toggle left sidebar and Toggle right
  sidebar. The workspace, layout, theme, locale and right-sidebar actions use existing
  public client services;
  Open keyboard shortcuts and the built-in preview-navigator focus path of Workspace files
  invoke registered dsh shortcut commands through a guarded compatibility bridge until dsh
  exposes public shortcut execution. The workspace picker follows the live Workspace list;
  the language picker follows the live locale catalog and the theme picker follows the live
  theme registry and preference.
  Toggle right sidebar and the three right-sidebar tab actions are available while an
  on-screen session exists, including a blank Session; each tab action additionally requires
  its tab provider in the live right-sidebar registry.
- Shortcut keycaps on command rows whose command has a corresponding dsh shortcut, read from
  the live `ctx.shortcuts.catalog` and `ctx.shortcuts.fixedCatalog` so the display follows
  rebinding in Settings while fixed font-size keys stay visible.
- Browser-local recent command history: accepted command picks are recorded newest first up
  to 50 ids, recent title matches lead command search as **Recently used**, remaining title
  matches follow as **Other commands** with their used title characters highlighted and
  keyword/id-only matches follow as **Similar commands** without title highlights even when
  recently used, and rows in the Recently used group provide a non-activating remove button.
  Storage failures fall back to page memory.
- Session matches from local metadata and streamed Host full-text search. Searching an
  empty session query does not contact the Host; command search does not contact the Host
  either.
- Archived sessions excluded by default. The palette does not add an archived filter.
- Opening a session result opens the session, not a particular message.
- Host theme tokens and the client locale service, with English and Chinese copy at
  minimum.
- Focus restoration, keyboard navigation, IME-safe input and pointer selection.

### Deferred or excluded

- Clickable mode tabs or buttons, additional mode prefixes beyond `>`, or a separate Go to
  mode or group.
- Jumping to and highlighting the message that matched a full-text result.
- Searching archived sessions, workspace files or plugin pages.
- Executing composer slash commands. They are session-scoped and follow a different API
  and semantics.
- Public command contributions from other plugins. The first registry remains private
  while the UX is evaluated; see [Command search](#command-search).
- A recent-command limit setting, a clear-all action, or syncing command history across
  browsers or machines.
- Plugin Manager artwork and release metadata, which belong to later implementation and
  release steps.

## From package to palette

The plugin uses slug `command-palette` and package name `@dshai/command-palette`. Like
[Composer focus](../../composer-focus/README.md), it is browser behavior with a minimal
no-op Host entry so the profile can load an enabled row. It adds no Host service, HTTP
route, storage namespace or session-log event. The browser keeps recent command ids in
origin-scoped `localStorage`; see [Recently used commands](#recently-used-commands).

```mermaid
flowchart TB
  user[Keyboard user] --> shortcuts[Session and command shortcuts]
  shortcuts --> palette[One palette overlay and shared input]
  palette -->|leading command prefix| commands[Command search mode]
  palette -->|empty or session query| sessions[Session search mode]
  commands --> registry[Private command registry]
  registry --> gotos[Generated Go to entries]
  registry --> actions["Shortcuts, font size, language/theme, session/workspace, right-sidebar tabs, sidebar toggles"]
  actions -->|New session in workspace / Change language / Change theme| pickers[Follow-up pickers in the same overlay]
  pickers --> live[Live workspace, locale and theme snapshots]
  pickers --> services
  gotos --> panels[Registered sidebar panels]
  gotos --> settings[Settings navigation]
  gotos --> layout[Layout selection]
  actions --> services[Existing public client services]
  sessions --> local[Session list, workspace labels and IDs]
  sessions --> host[Host session search index]
  sessions --> open[Open session]
```

The overlay, session search's local metadata matching, its Host search connections,
session search, both palette shortcuts, the leading `>` switch, generated Go to entries,
Go to Settings and the palette actions, including the workspace, language and theme picker
steps, shortcut reference, font sizes and right-sidebar tab actions, are implemented. The
Host session search index and the client navigation, layout, right-sidebar, workspace,
directory-flow, theme and shortcut services exist; this plugin composes them.

The browser module owns transient interaction state: open mode, command-search view, input,
active row, current result set, the live command list, the live workspace, language and theme
picker rows and workspace-add state. It also owns one persisted browser-local value: the
bounded recent-command id list. dsh remains the owner of panels, layout, right-sidebar
surfaces, sessions and their search index, workspace data, directory flows, shortcut
preferences, theme and locale. Closing the palette clears the input, query and selection;
reopening from a shortcut sets that shortcut's initial mode and input; page reload rebuilds
the command list and reloads recent commands from browser storage.

## Shortcuts and overlay

Both palette shortcuts are implemented. They are normal `ctx.shortcuts` commands, not raw
document `keydown` listeners as Find uses.
Registration gives them conflict checks, the shortcut catalog used by Settings and tooltip
keycaps, and Desktop's native keyboard arbitration. Neither opens over another modal.
While the palette is open, invoking the other palette shortcut switches to its mode;
invoking the active mode's shortcut closes the palette. Their labels distinguish them from
the built-in sidebar `session.search` command, whose alias is “Search sessions”.

On Desktop, the session-search default is `primary+shift+CodeK` (`Ctrl+Shift+K` on
Windows/Linux, `Cmd+Shift+K` on macOS) and the command-search default is
`primary+shift+CodeP` (`Ctrl+Shift+P` on Windows/Linux, `Cmd+Shift+P` on macOS). In the
checked dsh 0.4.0-rc.2 source, the only `KeyK` default is the built-in `session.search` at
`primary+KeyK` (Web `primary+alt+KeyK`), the `primary+CodeP` default belongs to workspace
files, and no other default conflicts with the two Shift combinations. On Web, browsers
may claim these combinations, so both palette shortcuts remain unbound by default until
delivery is checked. Users can always rebind either command in
**Settings → Keyboard shortcuts**.

The overlay occupies the existing root-scoped `shell.overlay` list with its own id, as
Find and the shortcut reference do, and renders a modal dialog with the shared Modal
primitive. It uses host theme tokens and locale copy, not literal colors or a second
application root. The palette keeps focus in its search field, closes with Escape or an
outside press, and restores focus to the element that opened it. The dialog declares the
`commandPalette` shortcut modal scope, so background shortcuts and the composer's
type-to-focus behavior do not react while it is open. It is anchored at a fixed top offset
and centered horizontally, so growing or collapsing results never move its top border.

## Go to entries in command search

**Go to** is a kind of command in command search, not its own mode or group. A Go to
command selects a destination; its source is dynamic rather than a hardcoded list. The
sidebar's destination list is the `sidebar.panellist` slot registration, not a hardcoded
list in the palette. In the checked profile its entries are Plugins, Automation tasks,
GitHub and Git History. Each entry has an id, an order and a localized label, and the same
id addresses a main panel. Reading the list and subscribing to slot changes makes future
or dynamically enabled plugin panels appear as Go to commands without palette changes.

The generated command combines `go to` with the destination's localized label, such as
`Go to Plugins`; the destination label is searchable without typing `go to`. Generated ids
are namespaced apart from action command ids so a plugin panel cannot shadow a palette
action.

- Opening an entry selects that main panel through the layout service. A row whose
  registration disappears before activation is skipped or disabled; missing panel
  selection must not throw.
- Entries hidden behind **More** still have registrations, so the palette includes
  unpinned views too.
- **More** itself is a menu, not a destination. It is omitted; its panel destinations are
  already listed, while actions such as Browse plugins or Create plugin can become action
  commands if their existing services justify them.
- **Settings** is not in `sidebar.panellist`; it is registered in the sidebar foot. It is
  added explicitly as a Go to command when the optional `settingsNavigation` service is
  present, and opens the General section. The palette stays usable when that service is
  absent.
- **New Session** and **Add Workspace** are actions, not destinations. They belong under
  action commands in command search, not Go to entries.
- The current view is marked from the layout's panel snapshot so the palette shows where
  the user already is.

## Command search

The checked client has no public command registry that both enumerates and executes
application actions. `ctx.shortcuts` publishes a catalog with labels and aliases, but its
execution path is internal and target-aware. The composer's command UI is for
session-scoped slash commands. The palette therefore cannot populate command search
automatically from either registry.

For the MVP, the palette keeps a small private registry of command definitions: stable id,
localized title, optional aliases/keywords and description, an optional dsh shortcut id, an
availability check, an action callback or a follow-up view, and no persisted state of its
own. The overlay records accepted command ids in the separate browser-local history described
under [Recently used commands](#recently-used-commands). The implemented registry contains:

- Go to entries generated from current panel registrations and Settings.
- **Open keyboard shortcuts**, listed only while the live shortcut catalog publishes
  `shortcuts.open`; its action invokes that registered command. Dsh 0.4 has no public
  shortcut execution entry point, so `src/client/index.tsx` uses a guarded compatibility
  bridge to the shipped shortcut service's internal command registry (`registry.invoke`).
  If the bridge disappears, the action falls back to opening General Settings, where the
  shortcuts row lives. Replace this with a public dsh command-execution API when one exists;
  it never synthesizes a key event.
- **Increase font size**, **Decrease font size** and **Restore to default font size**, listed
  while the optional `ctx.theme` service exists. Increase and Decrease step text, code and
  terminal font sizes by 1 px within dsh's limits (10–22, 10–16 and 10–20 px); Restore sets
  them to dsh's defaults of 14, 11 and 13 px. They call `theme.setFontSize()` only for roles
  that change; roles already at a limit or default stay put, and actions with nothing left to
  change are no-ops like dsh's fixed shortcuts.
- **Change language**, listed while the locale service exists. It has the stable id
  `action:changeLanguage`, the `languagePicker` follow-up and no action callback; activating it
  keeps the palette open for the language picker described below, and it requires at least one
  live locale to run. The picker reads the live `ctx.locale` snapshot and stores a choice
  through `locale.setLocale(id)` after closing.
- **Change theme**, listed while the optional `ctx.theme` service exists. It has the stable id
  `action:changeTheme`, the `themePicker` follow-up and no action callback; activating it keeps
  the palette open for the theme picker described below. The picker reads the live
  `theme.getTheme()` snapshot and stores a choice through `theme.setTheme(id)` after closing.
- **New session** (`session.new`), **New session in workspace**, **Add workspace**
  (`workspace.add`), **Toggle left sidebar** (`sidebar.left.toggle`) and **Toggle right
  sidebar** (`sidebar.right.toggle`).
- **Workspace files** (`workspace.files`), **Browser** (`browser.new`) and **New terminal**
  (`terminal.new`), subscribed through the optional `sidebarRight` and `sidebarRightTabs`
  services. Each is listed only while a session is on screen and the tab registry has the
  matching `files`, `browser` or `terminal` kind, so disabled or unloaded providers disappear
  live. Activating one closes the palette, captures `sidebarRight.commandTarget()` and calls
  `openTabFromTarget(kind, target)`, matching the built-in shortcut's placement, guide
  replacement and stale-target guards. Workspace files first invokes the registered
  `workspace.files` command through the compatibility bridge so a placed preview navigator
  receives focus as it does from its built-in shortcut; if that command or bridge is
  unavailable, it falls back to `openTabFromTarget('files', target)` and still opens the
  files page.

**Go to Settings** uses `settings.open`. The overlay joins command shortcut ids with the
live `ctx.shortcuts.catalog` and `ctx.shortcuts.fixedCatalog`, so editable and fixed visible
keycaps update while open; fixed font-size rows show their keys but no `aria-keyshortcuts`
because dsh's fixed catalog does not publish an aria value. Unbound shortcuts, missing
catalog rows and the workspace-picker entry show no keys. New session calls
`uiWorkspace.startSession()`, inheriting dsh's current Session Workspace and then
most-recent-Workspace fallback, and Toggle left sidebar calls `ctx.layout.toggleSidebar()`.
The registry reads and subscribes to the live `workspaces.list` snapshot only to expose one
**New session in workspace** action while at least one valid Workspace exists: it has the
stable id `action:newSessionInWorkspace`, is omitted when the Workspace service is absent or
the live list becomes empty, and does not generate a command per Workspace. Activating it
does not run a service callback; the overlay keeps the palette open and switches to the
workspace picker step described below. The default New session remains ahead of the picker
action for a `new session` query, and the command list length no longer grows with Workspaces.
**Change language** and **Change theme** likewise have no shortcut id, and their command and
picker rows show no keycaps.
Add workspace is
listed only while the workspaces service exists and the existing
`workspace.picker.directoryFlow` slot has an occupant; it closes the palette, renders the
existing `directory.browser` Factory for that flow, adopts the picked path through
`workspaces.create()`, then starts its Session with `uiWorkspace.startSession(workspaceId, {
clearPreviousDraft: false })`. Flow and creation failures appear in a palette error dialog.
Toggle right sidebar uses the optional `ctx.sidebarRight` service through scoped injection,
runs `toggleExpanded()` after the palette closes, and is listed only while
`sidebarRight.mounted` has an on-screen session. A blank/new Session still has a surface and
enables the action; the hero screen with no selected Session, or a screen where a global
panel replaces the conversation, omits it.
A command query of only `>` shows every currently available command and Go to entry; text
filters them locally without Host requests. The displayed title, keywords and id are
searchable. The whole query is matched as one filter with VS Code-style rules. A contiguous
whole-query substring in the displayed title wins first and highlights that occurrence;
otherwise the query must match from left to right, starting each run at a word start and
continuing contiguously inside that word, moving only forward to later words as needed. Word
starts are separator-delimited (whitespace or punctuation); camel-case humps are not separate
word starts. Whitespace runs in the query collapse to one space. Every query character is used
at most once and query order is significant; query word separators may match target separators.
Matching returns the character ranges used in the displayed title,
so highlighting and matching agree and only used characters are marked; whitespace used as a
query separator is never highlighted. If the whole query
does not match the title, it is matched against each keyword and against the id in turn; title
and keyword fields are never combined. Results are grouped by how the query matched: recent
title matches form **Recently used**, newest first; other title matches form **Other
commands**; and keyword/id-only matches form **Similar commands** even when that command is
in recent history. Keyword matches never enter Recently used or Other commands. Other and
Similar are ordered alphabetically by displayed title with live registry order breaking ties;
neither match quality nor recency reorders Similar. Similar rows have no title highlights.
Nonmatching recent ids never surface. With an empty command query there are no keyword-only
results: all registered recent commands lead newest first, and the remaining commands are
ordered alphabetically. See [Recently used commands](#recently-used-commands). A command that opens
another surface closes the palette first, then runs; a Go to command selects its panel through
the layout service or opens Settings, a font-size action updates the theme service, and a
right-sidebar action dispatches its built-in page opening through the captured target.
Follow-up commands keep the palette open and replace its list with a picker, where selection
closes the palette first and then calls the locale, theme or workspace service. Commands
must never fake a keyboard event to trigger a shortcut.

### Recently used commands

The palette keeps a browser-local most-recently-used list of command ids, following VS Code's
MRU-first command-palette ordering. It does not reuse VS Code's storage layout or its
shutdown-only write schedule.

- **Recording.** Activating a command that can run records its stable id before the action or
  follow-up picker opens. Follow-up picker choices are not commands and are not recorded.
  Palette activation is the only recorder: commands run through their own dsh shortcuts are
  not recorded, and a command whose `canRun()` returns false is not recorded.
- **Ordering.** History only reorders commands that are currently registered and match the
  query in their displayed title. With an empty query, registered history ids lead newest
  first, then the remaining commands are ordered alphabetically by displayed title. With a
  query, recent title matches lead newest first, then non-recent title matches form Other
  commands and keyword/id-only matches form Similar commands, alphabetically by displayed
  title within each group. Stale ids are ignored but not deleted, so a command that returns
  later keeps its prior position until it is evicted.
- **Presentation and removal.** Instead of separate header rows, each visual group shows a
  localized label at the trailing right side of its first option row: **Recently used** on the
  first recent row, **Other commands** on the first direct-name row after recent matches, and
  **Similar commands** on the first row of that group whenever it is present. Only that
  first row shows the label visually, while every command row in the group includes the group
  name in its accessible name so screen-reader users keep the context on later rows. No extra
  non-option rows are added and keyboard navigation still moves only between options. The
  selected row in the Recently used group renders the remove button after any shortcut keycaps
  and group label; unselected rows in that group do not reserve that space, so a group label
  sits at the row's right edge until the button appears. A slightly inset horizontal divider
  using the stronger
  secondary border token marks each boundary between adjacent groups, with even space above
  and below; it is hidden from assistive technology and is not part of keyboard navigation.
  Clicking the button deletes only that history entry without activating the row, keeps the
  palette open, and leaves the command in the non-recent results when it still matches—Other
  commands for a title match, Similar commands for a keyword-only match. The button is
  deliberately outside the Tab order so focus stays in the shared input, as with the palette's
  other rows.
- **Storage.** The history is a newest-first JSON string array under the origin-scoped
  `dsh.command-palette.recent-commands.v1` localStorage key. It is shared across dsh
  workspaces opened in that browser origin, survives reloads, and is not stored in dsh's Host
  or profile files; it does not sync across browsers or machines. The 50-entry cap matches
  VS Code's default `workbench.commandPalette.history`, with no setting or clear-all action
  in this slice. Loads ignore invalid JSON, non-arrays, non-string entries and blanks, then
  deduplicate and cap the list. Every change writes immediately. Read or write failures keep
  the current session working from page memory without an error surface.
  `src/client/command-history.ts` owns these rules and `src/client/command-search.ts` applies
  the ordering; their unit tests cover persistence, validation, eviction, recording and
  ordering, and the overlay tests cover the inline group labels and remove-button behavior.

Shortcut keys displayed on command rows come from the live catalogs, so rebinding or
restoring defaults in **Settings → Keyboard shortcuts** updates an open palette without
rebuilding the command registry. A row without a bound shortcut omits the keycaps; the
command still runs through its own service or registered command, never by synthesizing
shortcut input.

## Follow-up picker steps

Selecting **New session in workspace**, **Change language** or **Change theme** keeps the same
modal overlay, input, focus, listbox, footer and fixed top position, clears the input, and
replaces the command list with its picker choices. Only the placeholder, accessible names and
rows change. This mirrors VS Code's **Snippets: Configure Snippets** quick-input replacement
(the user-observed built-in flow) rather than opening a second palette or a wizard.

- **Workspace picker.** The rows come from the live Workspace snapshot; additions, renames and
  removals refresh while the picker is open. Each row shows the Workspace display label and its
  path. Display labels keep dsh's automatic first-use default Workspace name and path fallback.
  Same-titled Workspaces show the shortest distinguishing trailing path suffix; when their
  paths also match, the Workspace id distinguishes the rows. Typing filters and ranks choices
  locally by display label, path and Workspace id.
- **Language picker.** The rows come from the live locale service snapshot, so registered
  languages and active-locale changes refresh while the picker is open. Each row uses the
  locale's own label, such as `中文` or `English`, rather than a translated language name. It
  marks the active locale as **Current**. Typing filters and ranks locally by label and locale
  id. Choosing a row closes the palette first and calls `locale.setLocale(id)`; choosing the
  currently active locale still calls it, because dsh persists an explicit choice even when
  the active locale came from browser detection.
- **Theme picker.** The rows combine **Light**, **Dark**, **System** and every concrete theme
  registered with the live theme service. Built-in labels reuse dsh's setting vocabulary
  through the palette's locale dictionaries; custom themes show their registered id because
  dsh's theme definitions carry no display label. **System** is always offered, and the row
  matching the persisted theme preference is marked **Current**. The picker subscribes to
  `theme/change`, so registered themes, preference changes and the built-in labels update
  while it is open. Typing filters and ranks locally by displayed label and id. Choosing a row
  closes the palette first and calls `theme.setTheme(id)`.
- Both preference pickers join the same local text ranking as the Workspace picker:
  case-, width- and diacritic-insensitive tokens, an empty query preserving live order, and no
  Host request. An empty live list or unmatched query shows **No workspaces found.**,
  **No languages found.** or **No themes found.** as appropriate.
- `↑`/`↓`, `Home`/`End`, `Enter`, pointer hover and click use the same listbox and active-row
  behavior as other palette results. Enter or click closes the palette first, then invokes
  `uiWorkspace.startSession(workspaceId)`, `locale.setLocale(id)` or `theme.setTheme(id)` with
  that explicit target; a Workspace, locale or theme that disappears before activation cannot
  run. Window, sidebar and composer focus behavior stays in the shared overlay.
- There is no back arrow, title bar, step counter or per-step selection history, and recent
  commands never reorder or label picker choices. `Escape` or an outside press closes the
  whole palette, just like VS Code's Snippets quick pick. Inside a picker step the leading
  `>` is ordinary query text and never switches palette modes.
  Invoking a palette shortcut while a picker is open keeps the existing shortcut rules:
  the active command shortcut closes the palette, while the session shortcut switches to
  session search and resets the picker.
- The pickers add no Host service, route, storage or session-log event; they compose the
  existing Workspace, locale and theme snapshots and their public preference writers.

Exposing a palette service to other plugins is deferred until the UX and command shape
settle. If dsh adds a public browser command registry, or exposes execution for its
shortcut catalog, the palette should consume that instead of growing a parallel source of
truth. That upstream API remains an open dependency, not a requirement for the first
prototype.

## Session search

The sidebar session search combines two layers, and the palette's session mode reuses the
same two layers rather than calling only one:

1. **Local metadata.** Build matches from the session list and workspace labels available
   in the palette: fuzzy title and workspace matching, and substring matching on session
   ids, excluding blank placeholder sessions. These matches appear immediately and do not
   require the Host index.
2. **Host full-text search.** `ctx.sessions.searchStream(request, signal)` is the same RPC
   the sidebar uses. It covers indexed titles, message text, thinking and tool calls, and
   streams ranked `matches` followed by `done`. Each match supplies a session id, optional
   latest title, source field, snippet and highlight ranges. `done` reports whether the
   index is available, whether coverage is complete, whether more sessions matched, and
   optional progress state.

The local fuzzy layer currently lives inside the workspace UI rather than in a shared
client service. The palette mirrors its ranking intent in `src/client/session-search.ts`:
literal title/workspace/ID hits lead, with in-order phrase hits before whole-word hits,
then Host content hits, partial-word metadata matches and fuzzy-only matches. If both
surfaces evolve, extract or ask dsh for one reusable client search service.

Search behavior:

- The request starts only in session mode for a non-empty trimmed query after the sidebar's
  150 ms debounce, and aborts the stream when the query changes, session mode ends or the
  palette closes. Late frames from an obsolete query are ignored.
- Send `archived: 'exclude'`. Local metadata matching also drops archived sessions,
  including sessions archived while the palette is open. The sidebar follows its own
  archived filter; the palette intentionally does not.
- Keep the sidebar's query normalization: at most 500 UTF-16 code units, removing NULs,
  without splitting a surrogate pair. Do not require a minimum query length, so
  single-character CJK queries search like they do in the sidebar.
- Within session search results, literal title/workspace/ID matches lead, followed by Host
  content hits, partial-word metadata matches and fuzzy-only matches, deduplicated by
  session. A Host hit with a snippet replaces the metadata-only row for that session. The
  local tiers are covered by unit tests.
- When the Host reports no full-text index, metadata results stay visible with an
  explanation of the fallback. While the index is incomplete and indexing, the palette says
  so and refreshes with backoff without duplicating rows. A failed or aborted request keeps
  valid local matches and any matches already streamed. When more matches exist, reaching
  the end of the result list—by scrolling or by moving keyboard selection to the last
  visible row—reveals the next page (20 rows) and, when needed, requests the expanded Host
  window with `expanded`, `seen` and `continuation`. Overlapping loads are ignored while a
  request is loading.
- Result rows show the session title, workspace context and, for content hits, the
  provided snippet with highlighted terms. Blank sessions and archived sessions never
  appear.
- Activating a result closes the palette and opens that session through the workspace
  navigation service. It does not jump to or highlight the matched event; that is outside
  the sidebar search contract in this build.

## Interaction and presentation

The two modes never share a result list. Session search shows only sessions; command
search shows only commands and Go to entries. An empty session query shows a short hint
and does not contact the Host. A command query of just `>` shows all currently available
commands and Go to entries, also without contacting the Host. Session results keep the
ranking and automatic page loading above; the current session-search page is 20 rows, and
reaching the end of the list reveals the next page. Command search has no fixed result cap;
recent title matches lead as described above, and Other and Similar commands follow
alphabetical displayed-title order, so destinations and actions use one predictable order.

Command rows with a bound shortcut show its keycaps right-aligned beside the title. The
keycaps do not replace the title in the accessible option name; the effective shortcut is
also exposed through `aria-keyshortcuts`, and rows without a bound shortcut omit both.

Keyboard focus stays in the shared input. Arrow keys move one active row within the current
mode, Enter activates it, Escape closes and restores focus, and IME composition owns its
keys. The leading `>` visibly changes the input, and mode- or view-specific placeholder and
status text convey the active mode or workspace step without relying on color or results
alone. The input and result list form one accessible combobox/listbox interaction; the
active row is programmatically identified and visible. Pointer hover and click use the same
rows.
Loading, indexing, metadata-only, no-match and error states must be distinguishable in
text.

## Lifecycle and next steps

The slug is in `private-development` in
[plugin-lifecycle.json](../../../plugin-lifecycle.json) and the private package lives at
`plugins/command-palette`. The package is built and linked into the development profile;
session search, the overlay, both palette shortcuts, the leading `>` mode switch, generated
Go to entries, Go to Settings and the palette actions, including the workspace, language and
theme picker steps, shortcut reference, font-size actions and right-sidebar tab actions, are
implemented, along with browser-local recent commands, their ordering and per-row removal. Do not
add the plugin to the root README catalog, add release entries or write a changelog before
release preparation.

The next steps are settling the Web shortcut defaults and using the palette for a short
trial before deciding on additional mode controls, message-level linking, further action
commands or a public command API. Replace the guarded shortcut-command bridge when dsh
exposes public execution for the shortcut catalog.

## Verification

Automated client tests cover:

- **Local matching and ranking:** title/workspace/ID matching, phrase and whole-word tiers,
  fuzzy matching, deduplication, blank/archive/subagent/side exclusion, query
  normalization and the 500-code-unit surrogate boundary.
- **Streamed search:** debounce, cancellation and stale frames, incremental indexing
  refresh, unavailable index, partial results on error, expanded-window pagination and
  disposal.
- **Command registry and search:** generated order and namespaced ids from live sidebar
  panel registrations, current-view marking, optional Settings availability and activation,
  live refresh on panel/locale/current-view changes, missing-registration handling, local
  whole-query matching across displayed titles and each keyword/id, contiguous-whole-match
  precedence, ordered word-start runs, no character reuse or reordering, no title/keyword
  field mixing, ordered highlight ranges including folded accents and full-width characters,
  title matches ahead of keyword-only matches, alphabetical displayed-title ordering for
  non-recent groups with registry-order ties, recent/action-name/keyword-only grouping,
  default New session service calls, one
  workspace-picker action while valid Workspaces exist and its omission after the live list
  empties, corresponding dsh shortcut ids and the absence of one on the picker action,
  workspace picker deduplication, localized default Workspace naming and path fallback,
  same-titled Workspace path-suffix and Workspace-id disambiguation, local title/path/id
  filtering and ranking, Change language and Change theme follow-up actions with availability
  from the live locale and theme services, language/theme choice building with active-preference
  markers, localized built-in theme labels and custom theme ids, local label/id filtering and
  ranking, Toggle left sidebar service calls, Add workspace availability and
  directory-flow hosting/adoption/error state, Toggle right sidebar attach, mounted-session
  availability (including a blank Session), service invocation, disposal and omission
  without a session, Open keyboard shortcuts availability and command invocation, font-size
  stepping, restoring defaults and per-role clamping with live theme availability, live
  right-sidebar tab provider registration, target handoff, Workspace files registered-command
  preference and public fallback, stale provider guards and error swallowing.
- **Recent commands:** browser-local storage loading, validation, deduplication, the
  50-entry cap, persistence, read/write failure fallback, recording on accepted command picks
  (including follow-ups, excluding unavailable commands and later picker rows), recency-first
  ordering for empty queries and for typed title matches, keeping keyword-only matches in
  Similar in alphabetical order even when recent, match-only reordering with stale ids
  omitted, inline
  first-row group labels for recent, direct-name and similar matches including accessible names
  and per-row group context, dividers between adjacent groups, the selected-row-only remove
  button, and non-activating removal.
- **Overlay, shortcuts and mode switching:** immediate metadata results, streamed snippet
  highlighting, automatic next-page loading on pointer scroll and keyboard navigation to
  the last row, arrow/Enter activation, Escape, outside press, focus restoration, IME
  composition, status messages, modal gating, both shortcut definitions and labels,
  shortcut-driven mode switching, leading `>` switching with preserved text and Host
  cancellation, command activation closing the palette first for Go to, Settings and action
  rows, opening the workspace picker in the same input and overlay, its placeholder and
  accessible names, local filtering and highlighting including literal `>` input, starting
  the chosen Workspace after closing, stale Workspace guards, Escape and outside-press
  closing the whole flow, live rename/add/remove refresh and the empty state, opening the
  language and theme pickers in the same input and overlay, their placeholders, accessible
  names, current markers, local filtering and highlighting including literal `>` input,
  changing the locale and theme only after closing, live language/theme registry and
  preference refresh, Escape and outside-press closing the whole flow, Action-kind
  presentation, the directory-flow host and workspace error dialog, dynamic command updates
  while open, effective shortcut keycaps and `aria-keyshortcuts` on linked rows, fixed
  shortcut keycaps and live fixed-catalog updates, omission for unbound or unlinked commands,
  live shortcut catalog updates while open, and slot registration.

Live check history (dsh 0.4.0-rc.2 Desktop): on 2027-01-02, command search opened with
`Ctrl+Shift+P`, showed the `>`-prefixed query and all command entries, including **New
session** and per-workspace **New session in {workspace}** rows (the behavior before the
workspace picker step); selecting **New session in tradee** closed the palette and opened a
blank New Session under `tradee`, with the workspace picker showing `tradee`. A later check on
the same day confirmed bound command
rows showed `Ctrl+,` for **Go to Settings**, `Ctrl+N` for **New session**, `Ctrl+O` for **Add
workspace**, `Ctrl+B` for **Toggle left sidebar** and `Ctrl+Alt+B` for **Toggle right
sidebar**, while workspace-targeted **New session** rows showed none; filtering with `>toggle`
and `>add` updated the rows, and `Escape` closed the palette. The earlier session-search
slice live check on 2027-01-01 opened session search with `Ctrl+Shift+K` and showed the
empty-query hint;
`Escape` closed the palette, and `Ctrl+Shift+P` did not open the palette at that time. An
earlier check on 2026-12-30 verified empty-query Host idle, metadata rows for `p`, streamed
snippets for `palette` with the indexing warning, arrow/`End` + `Enter` navigation,
revealing another page through the former **Show more** row, and session opening. Those
earlier observations predate the Go to slice, automatic page loading and workspace-targeted
new sessions; Go to activation, the default New session action and auto-load behavior still
need a live check. Those observations also predate the workspace, language and theme picker steps.

Still unverified live:

- rebinding the two shortcut labels in Settings, including the Web binding defaults;
- rebinding a mapped action shortcut while the palette is open and seeing its keycaps refresh
  live (covered by the automated live-catalog overlay test), and restoring the default;
- switching modes with both palette shortcuts while the palette is open;
- the leading `>` switch in both directions with preserved query, paste and IME
  boundaries, empty-query Host idle in command search, and active-row/focus checks;
- generated Go to entries including dynamic and unpinned panels, the current-view marker,
  activation after registration changes, and **Go to Settings** opening top-level Settings;
- automatic next-page loading at the end of the session list through pointer scrolling and
  keyboard navigation;
- the default New session action, Add workspace through native and in-app directory flows,
  Toggle left sidebar, Toggle right sidebar appearing for an active or blank Session and
  being omitted on the no-session hero screen, and each action's service call/error
  presentation;
- the workspace picker step: opening it from **New session in workspace** in the same
  overlay, local name/path/id filtering and ranking, starting the chosen Session there,
  same-titled Workspace disambiguation and the default Workspace label, live Workspace
  renames/additions/removals, and Escape/outside-press closing the whole palette;
- the language and theme picker steps: opening each from **Change language** or **Change
  theme** in the same overlay, active preference markers, local label/id filtering, applying
  the chosen locale or theme, live locale catalog and theme registry updates, and
  Escape/outside-press closing the whole palette;
- the added palette actions in the running app: Open keyboard shortcuts showing the existing
  shortcuts dialog, font-size actions changing, persisting and restoring all three roles,
  Workspace files/Browser/New terminal opening or focusing their right-sidebar surfaces
  (including a docked preview navigator), their fixed keycaps, and their live omission when
  the session or tab provider disappears;
- recent commands in the running Desktop app: recording a command pick, seeing the **Recently
  used**, **Other commands** and **Similar commands** trailing labels on their groups' first
  rows after reopening, removing it with the × button without running it, persistence across
  a page reload, and both locales;
- archived exclusion, metadata-only fallback, both locales and the dark theme.

Workspace checks passed on 2027-01-02 after the new action set: `pnpm build`, `pnpm lint`,
`pnpm test` (392 tests), `pnpm typecheck`, `pnpm check` and Prettier, following the
[testing guide](../../../docs/testing.md#workspace-checks) and the
[definition of done](../../../docs/development.md#definition-of-done). The linked
`@dshai/command-palette` bundle was confirmed enabled from this checkout, and the client
`shell.overlay` slot reported its `command-palette` occupant active. The interactive Desktop
check of the new actions and workspace picker was not repeated because the running window was
in use; their behavior rests on the jsdom overlay tests and source-level service contract
tests above rather than a live observation.
After the command-label ranking change, `pnpm build`, `pnpm lint`, `pnpm test` (395 tests),
`pnpm typecheck`, `pnpm check` and Prettier passed. The linked bundle remained enabled and its
`shell.overlay` occupant active; the interactive ordering check was not repeated because the
Desktop window was minimized and an interactive check would have required taking focus.
After the language and theme picker change on 2027-01-02, `pnpm build`, `pnpm lint`,
`pnpm test` (404 tests), `pnpm typecheck`, `pnpm check` and Prettier passed. The linked
`@dshai/command-palette` bundle remained enabled and the client `shell.overlay` slot reported
its `command-palette` occupant active. The interactive Desktop check of the new pickers was not
repeated because the Desktop window was focused and in use; their behavior rests on the jsdom
overlay tests and source-level service contract tests above rather than a live observation.
After adding browser-local recent commands on 2027-01-02, `pnpm build`, `pnpm lint`,
`pnpm test` (414 tests), `pnpm typecheck`, `pnpm check` and Prettier passed. The linked
`@dshai/command-palette` bundle remained enabled and the client `shell.overlay` slot reported
its `command-palette` occupant active. The interactive Desktop check of recent commands was
not repeated because the Desktop window was open to this conversation and in use; their
behavior rests on the storage, ranking and jsdom overlay tests above rather than a live
observation.
After adding the three-group command search presentation and removing hidden destination-target
ranking on 2027-01-02, `pnpm build`, `pnpm lint`, `pnpm test` (417 tests), `pnpm typecheck`,
`pnpm check` and Prettier passed. Search matching and ranking now use only each command's
displayed title, so hidden metadata cannot reorder title matches. The
linked `@dshai/command-palette` bundle was confirmed enabled from this checkout, and the client
`shell.overlay` slot reported its `command-palette` occupant active. The interactive Desktop
check of the **Similar commands** group was not repeated because the Desktop window was open
to this conversation and in use; its presentation rests on the ranking and jsdom overlay tests
above rather than a live observation. A UI/UX review found no blocking issues; its two
follow-up findings—consistent mixed-query wording and per-row accessible group context—were
addressed before final validation.
After tightening command search to contiguous/word-start matching without scattered
subsequences and alphabetical displayed-title ordering for non-recent groups on 2027-01-02,
`pnpm build`, `pnpm lint`, `pnpm test` (418 tests), `pnpm typecheck`, `pnpm check` and Prettier
passed. The linked `@dshai/command-palette` bundle remained enabled and its `shell.overlay`
occupant active. The interactive Desktop check was again skipped because the window is open to
this conversation and in use.
After adopting VS Code-style whole-query ordered command matching with match-derived highlight
ranges on 2027-01-02, `pnpm build`, `pnpm lint`, `pnpm test` (424 tests), `pnpm typecheck`,
`pnpm check` and Prettier passed. The linked bundle remained enabled and its `shell.overlay`
occupant active. The interactive Desktop check was skipped because the window is open to this
conversation and in use; matching, highlighting and ordering rest on the new unit and jsdom
overlay tests above.
After limiting Recently used and Other commands to title matches and keeping recent
keyword-only matches in Similar on 2027-01-02, `pnpm build`, `pnpm lint`, `pnpm test` (425
tests), `pnpm typecheck`, `pnpm check` and Prettier passed. The linked bundle was rebuilt; the
interactive Desktop check was skipped because the window is open to this conversation and in
use.

## Open questions

| Question                                                                              | MVP position                                                                                                                                                                                                            | What would settle it                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Should session queries beginning with `>` be searchable literally?                    | No; a leading `>` always enters command search                                                                                                                                                                          | Check whether users need to find session titles beginning with `>`; an escape or a different prefix would be needed before adding one.                                                                        |
| Should clickable mode controls supplement the shortcuts and leading `>`?              | No; shortcuts and the leading `>` prefix are the only mode controls                                                                                                                                                     | Observe during the trial whether new or mouse users fail to discover modes; add a visible affordance only with evidence.                                                                                      |
| Should activating a content hit jump to its matching message?                         | Open the session only, matching sidebar search                                                                                                                                                                          | Observe whether users must search again inside the opened conversation. A message-level jump also needs a supported event target/navigation contract from dsh.                                                |
| What should the Web shortcut defaults be?                                             | Desktop `primary+shift+CodeP` for command search and `primary+shift+CodeK` for session search; both unbound on Web until tested                                                                                         | Delivery checks in Chromium-based Web on Windows/macOS/Linux for both chords, including whether the browser consumes them. Choose the smallest safe defaults, or rely on Settings rebinding.                  |
| Where do commands come from longer term?                                              | Private registry with generated Go to entries and palette actions; the workspace, language and theme pickers follow their live service snapshots                                                                        | Whether other plugins need to contribute; whether dsh exposes a general browser command registry or shortcut invocation. If dsh provides one, migrate to it instead of keeping a parallel registry.           |
| How should the palette execute registered dsh shortcut commands?                      | Public services for layout, theme and right-sidebar actions; Open keyboard shortcuts and the Workspace files navigator-focus path use a guarded bridge to the internal shortcut command registry, with public fallbacks | Dsh exposes public command execution for its shortcut catalog. Migrate Open keyboard shortcuts, Workspace files and any later built-in command actions to that API and delete the bridge.                     |
| Should **Go to** entries remain inside command search or regain their own group?      | One command-search list; destinations are generated Go to commands                                                                                                                                                      | A short real-use trial: note whether mixing destinations with actions makes either harder to find or select. Revisit grouping before adding another section.                                                  |
| Should unavailable commands be omitted or shown disabled with a reason?               | Omit a command until its service and session surface are available                                                                                                                                                      | Observe whether users look for Toggle right sidebar on the no-session screen; show a disabled row with a reason if discovery matters.                                                                         |
| Should palette commands include **More** actions and specific Settings sections?      | Omit **More**; add top-level Settings only                                                                                                                                                                              | Check demand during the trial. Browse/Create plugin and specific Settings sections already have services or slots and can be added as action commands or generated Go to entries without a new Host contract. |
| Should registered custom themes appear in the theme picker, and how are they labeled? | Yes; list Light, Dark, System and registered themes, using the registered id when dsh publishes no display label                                                                                                        | Dsh's theme definitions gain display labels, or Settings begins exposing custom themes; then align labels and ordering with that surface.                                                                     |
| Should matching recent commands always lead, even when they match only keywords?      | No; only recent commands whose title matches lead. Recent keyword-only matches stay in Similar commands alphabetically, so Recently used and Other contain title matches only                                           | Trial feedback: whether users expect a recently used command to surface early when they search by keyword or alias.                                                                                           |
| Should follow-up pickers gain a back step or shortcut navigation back?                | No; Escape or an outside press closes the whole flow, matching VS Code's Snippets quick pick                                                                                                                            | Observe during the trial whether users try to return to the command list; add an explicit back affordance only with evidence.                                                                                 |

## See also

- [Architecture](../../../ARCHITECTURE.md#choosing-a-plugin-boundary) for how the palette fits
  the plugin boundaries.
- [Lifecycle](../../../docs/lifecycle.md#private-development) for the private-development
  stage.
- [Testing](../../../docs/testing.md#workspace-checks) and
  [development](../../../docs/development.md#definition-of-done) for implementation checks.
- [Find design](../../find/docs/find-in-page.md) for the existing overlay and
  keyboard-surface interactions, noting that the palette uses `ctx.shortcuts` instead of
  Find's direct key handling.
