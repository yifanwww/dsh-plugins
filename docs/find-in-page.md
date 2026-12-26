# Find in page

> **Proposed design.** No Find plugin exists in this workspace yet. This guide records the
> direction and open questions from the initial design discussion. The live API observations
> were made against dsh 0.3.0-rc.5; verify them when implementation starts.

## Goal

Find in page is the browser-style `Ctrl+F` / `Cmd+F` interaction: the person stays in the
content they are reading, types a query in a find bar, sees matches highlighted in place, and
moves through them while the current match scrolls into view. It is not a search over data
that is not rendered.

The surfaces in scope are the open conversation, the file preview, and the terminal's live
buffer. Plugin-provided pages can expose the same kind of surface.

Use **Find** for this feature and **search** for data lookup. GitHub's loaded-item filter,
web search, session search and any future full-history search are separate capabilities
owned by the page or service that has the data. They remain; Find does not replace them.

## Direction

- **One plugin, one Loader row.** The feature is one bundle with one plugin component (one
  switchable Loader row). Its browser face owns the find controller, find bar, and built-in
  surface adapters; its host face is minimal. Host and browser halves are faces of the same
  component, not two components. Do not add a plugin component per surface.
- **Shared controller, surface-owned text.** The find plugin owns the shortcut, query and
  navigation state, count, highlight styling, and active-surface selection. A surface adapter
  owns where searchable text comes from, what a match location means, how to highlight it,
  which scroll container reveals it, and whether all its content is available.
- **Pages get support, not their own Find UI.** A page plugin registers its findable surface
  with the find plugin. A surface is an element and a label for ordinary DOM content; a page
  only needs a custom adapter for content that is not regular DOM or is virtualized. Page
  plugins do not add a second find bar or their own global `Ctrl+F` handler.
- **Find what is rendered.** `Ctrl+F` acts on the reading surface the person is using, not
  the whole dsh window. It does not include sidebar chrome, toolbars or the composer. Find
  does not fetch unloaded data; a domain search that queries the host or GitHub is a
  different feature.
- **A surface says when it is partial.** Loaded commits, loaded issues, visible comments and
  loaded conversation history are not the whole dataset. The find bar must not report a
  misleading zero when only loaded content was searched.

## Proposed browser-like behavior

- `Ctrl+F` on Windows/Linux and `Cmd+F` on macOS opens the find bar; the browser's own find
  UI must not open instead. Pressing the shortcut while the bar is open focuses and selects
  the query.
- The bar overlays the active reading surface. Show the target's label in it, keep the bar
  from being clipped by the surface's overflow, and avoid changing the content's layout.
- Search as you type with literal, case-insensitive substring matching by default. Match
  case can be added later; regex and whole-word are not initial requirements.
- Highlight all matches; render the current match differently. Show the position and count as
  `3 of 17`. `Enter` goes to the next match, `Shift+Enter` to the previous, wrapping at the
  ends. `Escape` closes the bar and clears the highlights.
- Choose the first current match near the current viewport instead of always starting at the
  top. Scroll the current match into view inside the surface's own scroll container, moving
  as little as needed.
- No matches shows `0/0` and does not scroll. When content changes while the bar is open,
  recompute matches and keep the current match where possible. During a streaming response,
  debounce or wait for settles; do not scan every streamed chunk.

## Built-in surfaces

The shared controller knows only that a surface has matches, a current one, and a way to
highlight and reveal them. The mechanisms differ:

| Surface      | Likely adapter                                                                                                                                             | Constraint                                                                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversation | Search rendered message text as DOM ranges. Map matches to `Range`s and paint them with the CSS Custom Highlight API instead of inserting `<mark>` nodes.  | Only rendered messages and expanded content are in the DOM. Older history is loaded in pages and collapsed blocks are conditional renders.                                |
| File preview | Start with the same DOM-range approach. A large or virtualized preview may need an adapter that searches its text model and asks the view to reveal a row. | It is unresolved whether Find must cover the whole file or only the loaded/rendered window. For someone reading a file, "find in the file" arguably means the whole file. |
| Terminal     | Search the terminal buffer rather than DOM text. The terminal library or its search add-on owns scrolling and highlighting.                                | Only a retained terminal is available: bounded scrollback and Host lifetime, not durable history after restart.                                                           |

The conversation surface probably needs the most care around partial history and rendered
text. Collapsed and virtualized content can remove text from the DOM, and incidental DOM
attributes are not a durable API by themselves. Prefer a surface adapter that reads the
conversation's rendered representation or its view model rather than relying on DOM structure.

## Plugin-provided pages

Git History and GitHub render ordinary React DOM in the main panel, so they should not
implement their own Find. They should eventually register their readable root with the find
plugin's optional client-side surface service and use the generic DOM adapter.

- **Git History:** the surface is the loaded commit list and the open commit detail. Leave the
  workspace picker, refresh control and other toolbar content outside it. `Ctrl+F` searches
  only loaded commits. Searching all commits in the repository would be a separate Git
  History feature that reads data from the host.
- **GitHub:** the surface is the loaded issue/PR list plus the open item's detail. Leave the
  filter field and toolbar outside it. The existing filter by title, number or author is a
  page-owned domain filter and remains. `Ctrl+F` does not mean searching all issues on GitHub
  or comments that were not loaded.
- Both pages change what is on screen when a repository, workspace, commit or item changes.
  Registration follows the page's lifetime, and results recompute for the new visible
  content.

The proposed page contract has two levels:

1. **Declarative surface.** A readable root (or several roots, for example the GitHub list
   and detail), a label, and optionally whether the content is complete. The generic DOM
   adapter reads the text, maps matches to ranges, highlights them, and scrolls the right
   container. This is enough for ordinary pages.
2. **Custom adapter.** A page whose content is not readable DOM, or that must use its own
   view model to navigate (terminal, a virtualized preview), supplies search, highlight, and
   reveal operations. It still uses the shared find bar and shortcut.

Keep the contract internal while the built-in adapters are built; expose it as a documented
optional client service once the built-in surfaces, Git History and GitHub have used it. It
should follow the optional-provider precedent of
[plugin settings](../plugins/settings-plugins/docs/cards.md): a page must keep working when
the find plugin is absent, and install order cannot be assumed.

## Choosing the target

- The target is the reading surface the person last focused or clicked, not the whole dsh
  window. With several panes visible (for example GitHub's list and detail), a single
  surface can own several scroll roots.
- Show the target's name in the bar, for example the file name or "Git History". Lock the
  target while the bar is open; switching to another pane starts a new find there.
- Default to the conversation when there is no last reading surface. Confirm this against
  focus in the composer, menus, dialogs and the right sidebar before relying on it.
- Page plugins must not install competing `Ctrl+F` handlers. Terminal input and editor-like
  previews may have their own meaning for the shortcut; resolving that is still open.

## Open questions

| Question                                                                                    | What would settle it                                                                                                                                 |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which surfaces ship first?                                                                  | Proposed: conversation and file preview first, then the terminal adapter. Build one and measure the shared contract before committing.               |
| Does conversation Find search loaded messages only, or page in older history?               | Check the cost and behavior of loading older pages, and whether a partial-result notice is enough. Do not imply full-history coverage otherwise.     |
| Must file Find cover the whole file, including unrendered rows, or only the preview?        | Inspect the actual preview implementation and large-file behavior. An adapter that reads the whole file would need the file's existing read scope.   |
| What should the public surface contract be, and when is it public?                          | Build the built-in adapters and both plugin-page integrations against an internal version first; expose only what those cases require.               |
| How is the target selected and locked with multiple panes, composer focus and dialogs?      | Test those interactions with registered surfaces and record the chosen rule here.                                                                    |
| Who owns `Ctrl+F` when terminal input or an editor-like preview has its own handling?       | Test with the terminal and file preview. The direction is that Find wins in a reading surface, or reuses a surface's existing find UI if it has one. |
| What is the fallback when CSS Custom Highlight API is unavailable?                          | Check the supported dsh web and desktop browsers and choose a fallback if needed.                                                                    |
| What are the performance limits and accessibility requirements for highlighting and counts? | Measure large conversations and terminal buffers. Give the count a live announcement and test keyboard-only use.                                     |
| What are the package slug and display name?                                                 | Decide before scaffolding; use "Find" rather than "Search" in user-facing copy.                                                                      |

## Evidence and maintenance

The design discussion checked the running Desktop dsh 0.3.0-rc.5 on 2026-12-26. Client
services expose data-search operations (`sessions.search`, `workspaceFiles.search`) but those
are different features; terminal screen reads return bounded rendered text. Verify the
current dsh version and contracts before implementation, and update this guide as
observations replace the proposals above.

When the plugin is scaffolded, move this design to `plugins/<slug>/docs/` (or keep this shared
guide only if more than one plugin consumes it) and update the pointers from the agent map
and architecture map.

## See also

- [Architecture: choosing a plugin boundary](../ARCHITECTURE.md#choosing-a-plugin-boundary)
- [Plugin settings: cards](../plugins/settings-plugins/docs/cards.md) — optional service-provider pattern
- [Git History](../plugins/git-history/README.md) and [GitHub](../plugins/github/README.md)
- [Workspace checks](testing.md#workspace-checks)
