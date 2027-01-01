# Command palette design

The command palette is in private development. The `@dshai/command-palette` package
implements its first slice: the modal overlay, session search and its shortcut, with local
metadata matching and Host full-text search. **Command search**, which includes **Go to**
navigation entries, remains planned. The plugin is browser-first and opens a keyboard
palette with two modes sharing one overlay and input: session search and command search.
This guide owns the design: the goal, the agreed MVP boundaries, the dsh contracts it
relies on, and the questions left for real use to settle.

The dsh client details below were checked against the running **dsh 0.4.0-rc.2** Desktop
profile; the workspace development target remains 0.4.0-rc.1. Session search is implemented;
command search and the two-mode keyboard model are planned, and the checks in
[Verification](#verification) distinguish automated coverage from the remaining live
checks.

## Goal

A user should be able to stay on the keyboard to:

- switch to a registered sidebar view, such as Plugins, Automation tasks, Settings or a
  view another plugin adds;
- run a small set of common palette actions;
- find an active session from its title, workspace or ID, or from text in its messages,
  thinking and tool calls, and open it;
- open Settings, including **Keyboard shortcuts**, to rebind the palette's own shortcuts.

The palette reuses dsh's existing search index, navigation services, slot registrations,
shortcut arbitration, theme and locale. It must not build a second index, replace the
sidebar, append another application to the document, or invoke shortcuts by synthesizing
keyboard events.

## Modes

The palette has two exclusive modes sharing one overlay and one input:

| Mode               | Source                                                                                                                                                                                                                     | Selecting a row                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Session search** | Local session metadata and the Host session search stream                                                                                                                                                                  | Close the palette and open the session                                                                             |
| **Command search** | A palette-private registry seeded with actions over existing public client services, plus **Go to** entries generated from current `sidebar.panellist` registrations and Settings when its navigation service is available | Close the palette, then run the action, select the registered main panel with the layout service, or open Settings |

Only one mode is active at a time; session results never mix with commands. The design
follows VS Code's quick-input pattern: separate shortcuts choose the initial mode, and a
leading `>` prefix on the shared input lets the user switch modes while typing.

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
- A short list of action commands owned by the palette, such as New session and Toggle left
  sidebar, using the same public actions as the existing controls and sharing one list with
  the Go to commands.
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
- Persisted recent commands or other plugin-owned storage.
- Plugin Manager artwork and release metadata, which belong to later implementation and
  release steps.

## From package to palette

The plugin uses slug `command-palette` and package name `@dshai/command-palette`. Like
[Composer focus](../../composer-focus/README.md), it is browser behavior with a minimal
no-op Host entry so the profile can load an enabled row. It adds no Host service, HTTP
route, storage namespace or session-log event.

```mermaid
flowchart TB
  user[Keyboard user] --> shortcuts[Session and command shortcuts]
  shortcuts --> palette[One palette overlay and shared input]
  palette -->|leading command prefix| commands[Command search mode]
  palette -->|empty or session query| sessions[Session search mode]
  commands --> registry[Private command registry]
  registry --> gotos[Generated Go to entries]
  registry --> actions[Action commands]
  gotos --> panels[Registered sidebar panels]
  gotos --> settings[Settings navigation]
  gotos --> layout[Layout selection]
  actions --> services[Existing public client services]
  sessions --> local[Session list, workspace labels and IDs]
  sessions --> host[Host session search index]
  sessions --> open[Open session]
```

The overlay, session search's local metadata matching, its Host search connections and the
session-search shortcut are implemented. The command-search shortcut, the leading `>`
switch and **Command search**, including its Go to entries, remain planned. The Host
session search index and the client navigation and layout services exist; this plugin
composes them.

The browser module owns only transient interaction state: open mode, input, active row,
current result set and recent commands while the module is loaded. dsh remains the owner
of panels and layout, sessions and their search index, shortcut preferences, theme and
locale. Closing the palette clears the input, query and selection; reopening from a
shortcut sets that shortcut's initial mode and input; page reload clears recents.

## Shortcuts and overlay

The session-search shortcut is implemented and the command-search shortcut is planned. Both
are normal `ctx.shortcuts` commands, not raw document `keydown` listeners as Find uses.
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
- **Settings** is not in `sidebar.panellist`; it is registered in the sidebar foot. Add it
  explicitly as a Go to command through the optional `settingsNavigation` service. Keep
  the palette usable when that service is absent.
- **New Session** and **Add Workspace** are actions, not destinations. They belong under
  action commands in command search, not Go to entries.
- The current view can be marked from the layout's panel snapshot so the palette shows
  where the user already is.

## Command search

The checked client has no public command registry that both enumerates and executes
application actions. `ctx.shortcuts` publishes a catalog with labels and aliases, but its
execution path is internal and target-aware. The composer's command UI is for
session-scoped slash commands. The palette therefore cannot populate command search
automatically from either registry.

For the MVP, the palette keeps a small private registry of command definitions: stable id,
localized title, optional aliases/keywords and description, an availability check with a
reason, and an action callback. The registry has two sources: action commands limited to
actions with existing public client services, such as New session and Toggle left sidebar,
and the Go to entries generated from current panel registrations and Settings. Both share
one list and activation path. A command query of only `>` shows every currently available
command and Go to entry; text filters and ranks them locally without Host requests. A
command that opens another surface closes the palette first, then runs; a Go to command
selects its panel through the layout service or opens Settings. Commands must never fake a
keyboard event to trigger a shortcut.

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
  valid local matches and any matches already streamed. When more matches exist, a
  **Show more** row reveals the next page (eight rows) and, when needed, requests the
  expanded Host window with `expanded`, `seen` and `continuation`.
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
ranking and Show more behavior above; the current session-search cap is eight visible rows
before **Show more**. Command-search caps, whether destinations or actions lead on the
same match, and whether either mode should favor recents are tuning decisions for use, not
MVP blockers.

Keyboard focus stays in the shared input. Arrow keys move one active row within the current
mode, Enter activates it, Escape closes and restores focus, and IME composition owns its
keys. The leading `>` visibly changes the input, and mode-specific placeholder and status
text convey the active mode without relying on color or results alone. The input and
result list form one accessible combobox/listbox interaction; the active row is
programmatically identified and visible. Pointer hover and click use the same rows.
Loading, indexing, metadata-only, no-match and error states must be distinguishable in
text.

## Lifecycle and next steps

The slug is in `private-development` in
[plugin-lifecycle.json](../../../plugin-lifecycle.json) and the private package lives at
`plugins/command-palette`. The package is built and linked into the development profile;
session search, the overlay and its `Ctrl+Shift+K` shortcut are implemented. Command
search, its `Ctrl+Shift+P` shortcut and the leading `>` mode switch remain planned, so the
current build still opens session-only search. Do not add the plugin to the root README
catalog, add release entries or write a changelog before release preparation.

The next steps are the command-search shortcut and leading `>` state, the private
command-search registry including its generated Go to entries, and settling the Web
shortcut defaults. Then use the palette for a short trial before deciding on additional
mode controls, message-level linking or a public command API.

## Verification

Automated client tests currently cover the session-only slice:

- **Local matching and ranking:** title/workspace/ID matching, phrase and whole-word tiers,
  fuzzy matching, deduplication, blank/archive/subagent/side exclusion, query
  normalization and the 500-code-unit surrogate boundary.
- **Streamed search:** debounce, cancellation and stale frames, incremental indexing
  refresh, unavailable index, partial results on error, expanded-window pagination and
  disposal.
- **Overlay and shortcut wiring:** immediate metadata results, streamed snippet
  highlighting, Show more, arrow/Enter activation, Escape, outside press, focus
  restoration, IME composition, status messages, modal gating, shortcut registration and
  slot registration.

Live check completed (2027-01-01, dsh 0.4.0-rc.2 Desktop): the linked build opened session
search with `Ctrl+Shift+K` and showed the empty-query hint; `Escape` closed the palette, and
`Ctrl+Shift+P` no longer opened it. An earlier live check on the session-search slice
(2026-12-30) verified empty-query Host idle, metadata rows for `p`, streamed snippets for
`palette` with the indexing warning, arrow/`End` + `Enter` navigation, **Show more** and
session opening. Still unverified live: rebinding and the shortcut label in Settings,
archived exclusion, metadata-only fallback, both locales and the dark theme.

Remaining planned coverage:

- **Shortcut Settings:** the new `Search sessions in palette` label and rebinding in the
  installed app; the `Ctrl+Shift+K` entry itself is live-checked.
- **Command search and mode switching:** the command-search shortcut and open-state
  behavior when both shortcuts exist, the leading `>` switch in both directions with
  preserved query, paste and IME boundaries, empty-query behavior, Host idle in command
  search and with an empty session query, and active-row/focus checks.
- **Command search and Go to:** the private registry, generated Go to entries including
  dynamic and unpinned panels and Settings, activation and availability, and keyboard/focus
  checks.
- **Web delivery:** browser shortcut delivery on Web once default candidates are chosen.

Workspace checks passed on 2027-01-01: `pnpm build`, `pnpm lint`, `pnpm test`,
`pnpm typecheck`, `pnpm check` and Prettier, following the
[testing guide](../../../docs/testing.md#workspace-checks) and the
[definition of done](../../../docs/development.md#definition-of-done).

## Open questions

| Question                                                                         | MVP position                                                                                                                    | What would settle it                                                                                                                                                                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Should session queries beginning with `>` be searchable literally?               | No; a leading `>` always enters command search                                                                                  | Check whether users need to find session titles beginning with `>`; an escape or a different prefix would be needed before adding one.                                                                        |
| Should clickable mode controls supplement the shortcuts and leading `>`?         | No; shortcuts and the leading `>` prefix are the only mode controls                                                             | Observe during the trial whether new or mouse users fail to discover modes; add a visible affordance only with evidence.                                                                                      |
| Should activating a content hit jump to its matching message?                    | Open the session only, matching sidebar search                                                                                  | Observe whether users must search again inside the opened conversation. A message-level jump also needs a supported event target/navigation contract from dsh.                                                |
| What should the Web shortcut defaults be?                                        | Desktop `primary+shift+CodeP` for command search and `primary+shift+CodeK` for session search; both unbound on Web until tested | Delivery checks in Chromium-based Web on Windows/macOS/Linux for both chords, including whether the browser consumes them. Choose the smallest safe defaults, or rely on Settings rebinding.                  |
| Where do commands come from longer term?                                         | Palette-private registry with seeded action commands and generated Go to entries                                                | Whether other plugins need to contribute; whether dsh exposes a general browser command registry or shortcut invocation. If dsh provides one, migrate to it instead of keeping a parallel registry.           |
| Should **Go to** entries remain inside command search or regain their own group? | One command-search list; destinations are generated Go to commands                                                              | A short real-use trial: note whether mixing destinations with actions makes either harder to find or select. Revisit grouping before adding another section.                                                  |
| Should palette commands include **More** actions and specific Settings sections? | Omit **More**; add top-level Settings only                                                                                      | Check demand during the trial. Browse/Create plugin and specific Settings sections already have services or slots and can be added as action commands or generated Go to entries without a new Host contract. |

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
