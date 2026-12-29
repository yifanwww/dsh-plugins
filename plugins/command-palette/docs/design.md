# Command palette design

The command palette is in private development and is not implemented. The
`@dshai/command-palette` package is scaffolded with an inert Host entry and browser module;
it adds no palette UI or behavior yet. The planned plugin is browser-first and opens a
keyboard palette with one query over three result groups: **Go to** views, **Commands**, and
**Sessions**. This guide owns the design: the goal, the agreed MVP boundaries, the dsh
contracts it relies on, and the questions left for real use to settle.

The dsh client details below were checked against the running **dsh 0.4.0-rc.2** Desktop
profile; the workspace development target remains 0.4.0-rc.1. No palette behavior has been
implemented or verified yet, and the checks in [Verification](#verification) are planned.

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

All connections in this diagram are planned. The Host session search index and the
client navigation and layout services already exist; this plugin only composes them.

The browser module owns only transient interaction state: query, active row, current
result set and recent commands while the module is loaded. dsh remains the owner of
panels and layout, sessions and their search index, shortcut preferences, theme and
locale. Closing the palette clears the query and selection; page reload clears recents.

## Shortcut and overlay

The palette shortcut must be a normal `ctx.shortcuts` command, not a raw document
`keydown` listener as Find uses. Registration gives it conflict checks, the shortcut
catalog used by Settings and tooltip keycaps, and Desktop's native keyboard arbitration.
It should not open over another modal in the MVP.

On Desktop, the proposed default is `primary+shift+CodeP`: `Ctrl+Shift+P` on
Windows/Linux and `Cmd+Shift+P` on macOS. No existing default I found in the checked
build overlaps it; `primary+CodeP` is the separate workspace-files shortcut. On Web,
browsers may claim this combination, so the default is not yet chosen. It needs a
Chromium/Web delivery check; until then, an omitted Web default or a documented
browser-safe binding is acceptable. Users can always rebind the command.

The overlay occupies the existing root-scoped `shell.overlay` list with its own id, as
Find and the shortcut reference do. It must use host theme tokens and locale copy, not
literal colors or a second application root. The palette must keep focus inside its
dialog, close with Escape or an outside press, and restore focus to the element that
opened it. Typing keys belong to the search input, so background shortcuts and the
composer's type-to-focus behavior must not react while the palette is open.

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

The sidebar session search combines two layers, and the palette should reuse the same
two layers rather than call only one:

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
client service. Mirroring it in the palette could drift from sidebar ranking. The first
prototype can own that small matcher; if both surfaces evolve, extract or ask dsh for one
reusable client search service.

Search behavior:

- The request starts only for a non-empty trimmed query. Use the sidebar's 150 ms debounce
  as the starting point and abort the stream when the query changes or the palette
  closes. Late frames from an obsolete query must not render.
- Send `archived: 'exclude'`. Local metadata matching also drops archived sessions,
  including sessions archived while the palette is open. The sidebar follows its own
  archived filter; the palette intentionally does not.
- Keep the sidebar's query normalization: at most 500 UTF-16 code units, removing NULs,
  without splitting a surrogate pair. Do not require a minimum query length, so
  single-character CJK queries search like they do in the sidebar.
- Within the Sessions group, preserve the sidebar's ranking intent: literal
  title/workspace matches, then Host content hits, then partial and fuzzy metadata
  matches, deduplicated by session. A Host hit with a snippet replaces the metadata-only
  row for that session. Matching those local tiers is a planned unit test, not yet
  verified.
- When the Host reports no full-text index, keep showing metadata results and explain the
  fallback. While the index is incomplete, show that indexing is still in progress and
  refresh without duplicating rows. A failed or aborted request must not remove valid local
  matches. If the index reports more matches, show a **Show more** row instead of flooding
  the palette.
- Result rows show the session title, workspace context and, for content hits, the
  provided snippet with highlighted terms. Blank sessions and archived sessions never
  appear.
- Activating a result closes the palette and opens that session through the workspace
  navigation service. It does not jump to or highlight the matched event; that is outside
  the sidebar search contract in this build.

## Interaction and presentation

With an empty query, the palette shows **Go to** and recent or suggested **Commands**
without contacting the Host. With text, Go to and Commands filter locally at once, while
Sessions combines immediate metadata results with streamed content results. The group
order stays Go to, Commands, Sessions; if the local groups have no matches, Sessions
naturally starts the list. Cap rows per group and expose more results explicitly so one
group cannot bury the others. Exact caps and whether the initial suggestion list should
favor recents are tuning decisions for use, not MVP blockers.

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
no palette behavior exists yet. Do not add the plugin to the root README catalog, add
release entries or write a changelog before release preparation.

A first prototype should settle the shortcut binding on Desktop and Web, prove automatic
Go to discovery, and exercise search against a real index including indexing and
metadata-only states. Then use it for a short trial before deciding on modes,
message-level linking or a public command API.

## Verification

No behavior has been implemented or verified yet. Planned coverage:

- **Local matching and ranking:** title/workspace/id matching, deduplication, ranking
  around Host hits, blank exclusion, archive exclusion, query normalization and the
  500-code-unit boundary.
- **Streamed search:** debounce and cancellation, stale frames, incremental indexing
  refresh, unavailable index, errors, more-results pagination and closing the palette
  mid-stream.
- **Navigation and commands:** labels follow locale, added/removed sidebar panels update
  the list, missing panels do not throw, Settings absence is handled, and command
  availability prevents stale execution.
- **Keyboard and focus:** opening from shortcut, arrow/Enter across groups, Escape and
  focus restoration, IME composition, pointer selection, no background shortcut
  activation and accessible names/roles.
- **Live check in dsh:** install a linked private build and verify Desktop and Web shortcut
  delivery and rebinding, every registered view, Settings, seeded commands,
  message/thinking/tool-call snippets, archived exclusion, metadata-only fallback and
  both locales. A test profile can use a small index; full production index timing and
  browser shortcut interception remain explicit manual checks.
- **Workspace checks for the scaffold:** `pnpm build`, `pnpm lint`, `pnpm test`,
  `pnpm typecheck`, `pnpm check` and Prettier. Implementation will additionally require the
  checks in the [testing guide](../../../docs/testing.md#workspace-checks) and the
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
