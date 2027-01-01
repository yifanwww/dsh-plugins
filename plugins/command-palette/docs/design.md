# Command palette design

The command palette is in private development. The `@dshai/command-palette` package
implements its first slice: the modal overlay, the shortcut and the **Sessions** result
group with local metadata matching and Host full-text search. **Go to** views and
**Commands** remain planned. The plugin is browser-first and opens a keyboard palette with
one query over three result groups. This guide owns the design: the goal, the agreed MVP
boundaries, the dsh contracts it relies on, and the questions left for real use to settle.

The dsh client details below were checked against the running **dsh 0.4.0-rc.2** Desktop
profile; the workspace development target remains 0.4.0-rc.1. Session search is implemented;
view navigation and commands are planned, and the checks in [Verification](#verification)
distinguish automated coverage from the remaining live checks.

## Goal

A user should be able to stay on the keyboard to:

- switch to a registered sidebar view, such as Plugins, Automation tasks, Settings or a
  view another plugin adds;
- run a small set of common palette actions;
- find an active session from its title, workspace or ID, or from text in its messages,
  thinking and tool calls, and open it;
- open Settings, including **Keyboard shortcuts**, to rebind the palette's own shortcut.

The palette reuses dsh's existing search index, navigation services, slot registrations,
shortcut arbitration, theme and locale. It must not build a second index, replace the
sidebar, append another application to the document, or invoke shortcuts by synthesizing
keyboard events.

## MVP result groups

| Group        | Source                                                                                            | Selecting a row                                                            |
| ------------ | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Go to**    | Current `sidebar.panellist` registrations, plus Settings when its navigation service is available | Select the registered main panel with the layout service, or open Settings |
| **Commands** | A palette-private registry seeded with actions over existing public client services               | Close the palette and run the action                                       |
| **Sessions** | Local session metadata and the Host session search stream                                         | Close the palette and open the session                                     |

The first version uses one query and sections in the order above. Modes or tabs for
Commands and Sessions are deliberately deferred; see [Open questions](#open-questions).

### Included in the MVP

- One modal overlay opened by a shortcut registered through `ctx.shortcuts`, with the
  binding visible and editable in **Settings → Keyboard shortcuts**.
- All currently registered sidebar panel entries, including unpinned panels that the
  sidebar hides behind **More**, and including panels added by other plugins while the
  palette is open.
- Settings as a Go to destination.
- A short list of commands owned by the palette, such as New session and Toggle left
  sidebar, using the same public actions as the existing controls.
- Session matches from local metadata and streamed Host full-text search. Searching an
  empty query does not contact the Host.
- Archived sessions excluded by default. The palette does not add an archived filter.
- Opening a session result opens the session, not a particular message.
- Host theme tokens and the client locale service, with English and Chinese copy at
  minimum.
- Focus restoration, keyboard navigation, IME-safe input and pointer selection.

### Deferred or excluded

- Separate tabs, prefixes or modes for Commands and Sessions.
- Jumping to and highlighting the message that matched a full-text result.
- Searching archived sessions, workspace files or plugin pages.
- Executing composer slash commands. They are session-scoped and follow a different API
  and semantics.
- Public command contributions from other plugins. The first registry remains private
  while the UX is evaluated; see [Commands](#commands).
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
  user[Keyboard user] --> palette[Palette overlay and query]
  palette --> goto[Go to]
  palette --> commands[Private command registry]
  palette --> sessions[Sessions]
  goto --> panels[Registered sidebar panels]
  goto --> settings[Settings navigation]
  goto --> layout[Layout selection]
  commands --> actions[Existing public client services]
  sessions --> local[Session list, workspace labels and IDs]
  sessions --> host[Host session search index]
  sessions --> open[Open session]
```

The shortcut, overlay, local session metadata and Host search connections are implemented.
The **Go to** and **Commands** branches remain planned. The Host session search index and
the client navigation and layout services exist; this plugin composes them.

The browser module owns only transient interaction state: query, active row, current
result set and recent commands while the module is loaded. dsh remains the owner of
panels and layout, sessions and their search index, shortcut preferences, theme and
locale. Closing the palette clears the query and selection; page reload clears recents.

## Shortcut and overlay

The palette shortcut is a normal `ctx.shortcuts` command, not a raw document `keydown`
listener as Find uses. Registration gives it conflict checks, the shortcut catalog used by
Settings and tooltip keycaps, and Desktop's native keyboard arbitration. It does not open
over another modal; pressing the shortcut while the palette is open closes it.

On Desktop, the default is `primary+shift+CodeP`: `Ctrl+Shift+P` on Windows/Linux and
`Cmd+Shift+P` on macOS. No existing default found in the checked build overlaps it;
`primary+CodeP` is the separate workspace-files shortcut. On Web, browsers may claim this
combination, so the default is not yet chosen and the command is unbound there. Web needs a
browser delivery check before a default is chosen. Users can always rebind the command in
**Settings → Keyboard shortcuts**.

The overlay occupies the existing root-scoped `shell.overlay` list with its own id, as
Find and the shortcut reference do, and renders a modal dialog with the shared Modal
primitive. It uses host theme tokens and locale copy, not literal colors or a second
application root. The palette keeps focus in its search field, closes with Escape or an
outside press, and restores focus to the element that opened it. The dialog declares the
`commandPalette` shortcut modal scope, so background shortcuts and the composer's
type-to-focus behavior do not react while it is open. It is anchored at a fixed top offset
and centered horizontally, so growing or collapsing results never move its top border.

## Go to views

The sidebar's destination list is the `sidebar.panellist` slot registration, not a
hardcoded list in the palette. In the checked profile its entries are Plugins, Automation
tasks, GitHub and Git History. Each entry has an id, an order and a localized label, and
the same id addresses a main panel. Reading the list and subscribing to slot changes
makes future or dynamically enabled plugin panels appear without palette changes.

- Opening an entry selects that main panel through the layout service. A row whose
  registration disappears before activation is skipped or disabled; missing panel
  selection must not throw.
- Entries hidden behind **More** still have registrations, so the palette includes
  unpinned views too.
- **More** itself is a menu, not a destination. It is omitted; its panel destinations are
  already listed, while actions such as Browse plugins or Create plugin can become
  commands if their existing services justify them.
- **Settings** is not in `sidebar.panellist`; it is registered in the sidebar foot. Add it
  explicitly through the optional `settingsNavigation` service. Keep the palette usable
  when that service is absent.
- **New Session** and **Add Workspace** are actions, not destinations. They belong under
  Commands, not Go to.
- The current view can be marked from the layout's panel snapshot so the palette shows
  where the user already is.

## Commands

The checked client has no public command registry that both enumerates and executes
application actions. `ctx.shortcuts` publishes a catalog with labels and aliases, but its
execution path is internal and target-aware. The composer's command UI is for
session-scoped slash commands. The palette therefore cannot populate Commands
automatically from either registry.

For the MVP, the palette keeps a small private registry of command definitions: stable
id, localized title, optional aliases/keywords and description, an availability check with
a reason, and an action callback. The initial commands are limited to actions with
existing public client services, such as New session and Toggle left sidebar. Commands
must never fake a keyboard event to trigger a shortcut. A command that opens another
surface closes the palette first, then runs.

Exposing a palette service to other plugins is deferred until the UX and command shape
settle. If dsh adds a public browser command registry, or exposes execution for its
shortcut catalog, the palette should consume that instead of growing a parallel source of
truth. That upstream API remains an open dependency, not a requirement for the first
prototype.

## Sessions search

The sidebar session search combines two layers, and the palette reuses the same two
layers rather than calling only one:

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

- The request starts only for a non-empty trimmed query after the sidebar's 150 ms
  debounce, and aborts the stream when the query changes or the palette closes. Late frames
  from an obsolete query are ignored.
- Send `archived: 'exclude'`. Local metadata matching also drops archived sessions,
  including sessions archived while the palette is open. The sidebar follows its own
  archived filter; the palette intentionally does not.
- Keep the sidebar's query normalization: at most 500 UTF-16 code units, removing NULs,
  without splitting a surrogate pair. Do not require a minimum query length, so
  single-character CJK queries search like they do in the sidebar.
- Within the Sessions group, literal title/workspace/ID matches lead, followed by Host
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

With the current slice, an empty query shows a short hint and does not contact the Host.
With text, the Sessions group combines immediate metadata results with streamed content
results. When **Go to** and **Commands** are added, the group order stays Go to, Commands,
Sessions; if the local groups have no matches, Sessions naturally starts the list. The
current Sessions cap is eight visible rows before **Show more**. Exact caps and whether the
initial suggestion list should favor recents are tuning decisions for use, not MVP
blockers.

Keyboard focus stays in the search input. Arrow keys move one active row across all
groups, Enter activates it, Escape closes and restores focus, and IME composition owns
its keys. The search input and result list form one accessible combobox/listbox
interaction; the active row is programmatically identified and visible without relying on
color alone. Pointer hover and click use the same rows. Loading, indexing, metadata-only,
no-match and error states must be distinguishable in text.

## Lifecycle and next steps

The slug is in `private-development` in
[plugin-lifecycle.json](../../../plugin-lifecycle.json) and the private package lives at
`plugins/command-palette`. The package is built and linked into the development profile;
session search, the overlay and the shortcut are implemented. Do not add the plugin to the
root README catalog, add release entries or write a changelog before release preparation.

The next steps are the **Go to** group, the private **Commands** registry, and settling the
Web shortcut default. Then use the palette for a short trial before deciding on modes,
message-level linking or a public command API.

## Verification

Automated client tests now cover:

- **Local matching and ranking:** title/workspace/ID matching, phrase and whole-word tiers,
  fuzzy matching, deduplication, blank/archive/subagent/side exclusion, query
  normalization and the 500-code-unit surrogate boundary.
- **Streamed search:** debounce, cancellation and stale frames, incremental indexing
  refresh, unavailable index, partial results on error, expanded-window pagination and
  disposal.
- **Overlay and shortcut wiring:** immediate metadata results, streamed snippet
  highlighting, Show more, arrow/Enter activation, Escape, outside press, focus
  restoration, IME composition, status messages, modal gating and slot registration.

Live check completed (2026-12-30, dsh 0.4.0-rc.2 Desktop): the linked build opened with
`Ctrl+Shift+P`, kept the Host idle on the empty query, showed immediate metadata rows for
`p`, then streamed ranked snippets for `palette` with the indexing warning followed by
`8 shown`. Arrow keys moved the active row, `End` + `Enter` activated **Show more**
(`12 shown`), `Enter` on a session closed the palette and opened it, and `Escape` closed
the palette. Still unverified live: rebinding in Settings, archived exclusion,
metadata-only fallback, both locales and the dark theme.

Remaining planned coverage:

- **Web and deferred groups:** browser shortcut delivery on Web, the **Go to** group,
  the **Commands** registry and their keyboard/focus checks.

Workspace checks passed on 2026-12-30: `pnpm build`, `pnpm lint`, `pnpm test`,
`pnpm typecheck`, `pnpm check` and Prettier, following the
[testing guide](../../../docs/testing.md#workspace-checks) and the
[definition of done](../../../docs/development.md#definition-of-done).

## Open questions

| Question                                                                          | MVP position                                            | What would settle it                                                                                                                                                                                 |
| --------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Should Commands and Sessions share one sectioned list or use explicit modes/tabs? | One list, fixed group order, per-group caps             | A short real-use trial: note whether users overshoot session hits while aiming for commands, or whether session rows bury command results. Revisit this guide with observations before adding modes. |
| Should activating a content hit jump to its matching message?                     | Open the session only, matching sidebar search          | Observe whether users must search again inside the opened conversation. A message-level jump also needs a supported event target/navigation contract from dsh.                                       |
| What should the Web shortcut default be?                                          | Desktop `primary+shift+CodeP`; Web unbound until tested | Delivery checks in Chromium-based Web on Windows/macOS/Linux, including whether the browser consumes the chord. Choose the smallest safe default, or rely on Settings rebinding.                     |
| Where do commands come from longer term?                                          | Palette-private registry with seeded actions            | Whether other plugins need to contribute; whether dsh exposes a general browser command registry or shortcut invocation. If dsh provides one, migrate to it instead of keeping a parallel registry.  |
| Should palette commands include **More** actions and specific Settings sections?  | Omit **More**; add top-level Settings only              | Check demand during the trial. Browse/Create plugin and specific Settings sections already have services or slots and can be added as commands or Go to entries without a new Host contract.         |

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
