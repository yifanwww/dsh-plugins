# Find in page

> **Status.** Find is implemented for the open conversation's Chat view against dsh
> 0.3.0-rc.5. File preview, terminal and the public page-surface contract remain proposals.
> The package is private in this workspace, so this checkout is its only distribution.

## Goal

Find in page is the browser-style `Ctrl+F` / `Cmd+F` interaction: the person stays in the
content they are reading, types a query in a find bar, sees matches highlighted in place, and
moves through them while the current match scrolls into view. It is not a search over data
that is not rendered.

Use **Find** for this interaction and **search** for data lookup. GitHub's loaded-item filter,
web search, session search and any future full-history search are separate capabilities
owned by the page or service that has the data. They remain; Find does not replace them.

## Current implementation

The first version covers the **Chat view of the active conversation**. The rest of this guide
keeps the wider direction for later surfaces.

- **One package, one Loader row.** `@dshai/find` has an empty Host entry and one browser module.
  The browser registers one component in the frame-wide `shell.overlay` slot, outside the
  conversation's scroll containers. There is no Host service, storage or search endpoint.
- **The rendered conversation is the only source.** [conversation.ts](../src/client/conversation.ts)
  locates the main `[data-conversation-content]` and its `[data-chat-flow]`. Text stays joined
  across inline elements (emphasis, links, spans) so a phrase is not split by formatting, but
  block boundaries and `<br>` start a new run, so a match cannot span paragraphs or messages.
  [controller.ts](../src/client/controller.ts) owns the state; [FindOverlay.tsx](../src/client/FindOverlay.tsx)
  owns the bar and keyboard listeners.
- **Chrome is not content.** The walker excludes the composer by searching only the Chat flow.
  Inside it, script/style/SVG, form controls, button/ARIA-button chrome, menu/toolbar/tooltip
  subtrees, contenteditable regions, hidden/display-none/visually-hidden subtrees, the
  history control, the text-interaction layer and KaTeX's hidden MathML copy are not
  searchable. File-mention and file-link buttons embedded in Markdown are kept because they
  carry prose labels even though the DOM uses a button for opening the file. The Chat flow's
  `data-chat-flow-key` rows are the stable match owners.
- **Matching is literal and case-insensitive.** The query is escaped and matched with a Unicode
  case-insensitive expression; there is no regex or whole-word UI. Matches are non-overlapping
  and in DOM order. After a search, the bar shows `3 of 17`, or `0/0` with a "No matches"
  announcement.
- **Shortcut and focus.** `Ctrl+F` (Windows/Linux) or `Cmd+F` (macOS) opens the bar when a
  rendered conversation exists. It also works from the conversation composer, but not from a
  menu, dialog, terminal, iframe, right-sidebar surface or a text control outside the
  conversation. Outside those conditions the browser's own Find remains untouched. Pressing
  the shortcut again focuses and selects the query. **Opening is not a search:** opening or
  refocusing the bar neither runs a retained query nor scrolls the conversation. A retained
  query shows a passive preview: all its matches use the ordinary tint, with no current
  match or count. Editing it or pressing `Enter`, `Shift+Enter` or an arrow starts the search
  from the current viewport or conversation cursor. After that, `Enter` and `Shift+Enter`
  move and wrap; `Escape` closes, clears highlights and returns focus when focus was still in
  the bar.
  The bar sits over the Chat reading column's top-right edge, follows layout changes and is
  not clipped by the conversation scroller. Measuring from the reading column rather than
  the wider conversation container keeps it clear of a floating right sidebar.
- **Highlights use DOM ranges, not injected elements.** [highlight.ts](../src/client/highlight.ts)
  paints every match through the CSS Custom Highlight API. Other matches use a light amber
  tint and the current match uses a stronger amber tint, without changing the text decoration.
  The other-match tint is softer in light mode and slightly stronger in dark mode. If the API
  is unavailable, counts and navigation still work without painting. The theme colours live in
  [find.css](../src/client/find.css).
- **Search starts after the current conversation cursor.** The DOM selection is captured
  before the bar takes focus and is refreshed by `selectionchange` while the bar is open. If
  both ends of its range are inside the Chat flow, a fresh search starts at the first match
  after the selection's end, wrapping to the first match if none follows. A detached or
  outside selection falls back to the viewport. [scroll.ts](../src/client/scroll.ts) then
  selects the first match visible in the reading band, or the first below it, and scrolls as
  little as possible. It accounts for the sticky composer at the bottom and for scrollable
  process groups inside the transcript.
- **Changes are debounced.** A `MutationObserver` invalidates the text-run cache and recomputes
  an active search after 180 ms; typing a new query reuses the cached runs. While a retained
  query is idle, a content change refreshes its preview highlights and the history-completeness
  notice without selecting or scrolling to a match. The current match is preserved by its
  owner row and offset, falling back to the same result-list position. When the conversation
  or its flow is replaced, the bar closes instead of searching a different view.
- **Partial history is visible.** If `[data-chat-history]` is present, the bar says
  **Searches loaded messages only**. Find does not load older pages. Once all history is
  available, the note disappears after the next recompute.
- **IME is respected.** Composition never triggers navigation or closes the bar. Focus returns
  to the previous element only when it is still connected and focus is still in the bar.

The live DOM contract observed in dsh 0.3.0-rc.5 is summarized here. These attributes are
implementation anchors, not a public API; verify them on every dsh upgrade.

| Anchor                                                          | Use                                                               |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| `[data-conversation-content][data-conversation-variant="main"]` | The active conversation container.                                |
| `[data-chat-flow]`                                              | Root of the rendered Chat transcript.                             |
| `[data-conversation-scroll]`                                    | The outer conversation scroller.                                  |
| `[data-conversation-region="composer"]`                         | Bottom limit of the reading band; never searched.                 |
| `[data-chat-history]`                                           | Present while history is partial; excluded from searches.         |
| `[data-chat-flow-key]`                                          | Stable owner used to preserve the current match.                  |
| `[data-rightbar-col]`                                           | Foreign reading/sidebar context; keeps its own shortcut handling. |

In this version, Markdown file-mention/file-link content buttons are recognized by the
`fileMention` and `fileLink` suffixes of their generated CSS-module class names. Verify that
detail when upgrading dsh too.

### Evidence and limits

The conversation implementation is covered by source tests for matching, boundaries,
exclusions, wrapped navigation, retained-query reopening without searching or scrolling,
idle-query content changes, highlight state, debounced refresh, partial history, focus, IME,
shortcut eligibility, overlay rendering and nested scrolling. The tests run in jsdom with
stand-ins for layout and highlights.

A live Desktop check against dsh 0.3.0-rc.5 on 2026-12-26 confirmed that `Ctrl+F` opens Find,
a typed query counts and highlights matches including an inline file link, `Enter` and
`Shift+Enter` wrap, no matches shows `0/0`, pressing the shortcut again replaces the selected
query, and `Escape` closes the bar and clears its highlights. It also caught and confirmed
the bar placement fix beside the floating right sidebar. IME handling, highlight fallback
without the CSS API and large-transcript performance are not covered by a live check. The
later behavior that keeps a reopened bar from actively searching or scrolling, previews its
matches, and starts from the conversation selection is covered by source tests but was not
part of that live check.

Known limits of this first version:

- Only the Chat view is a Find surface. Other conversation views, file preview, terminal and
  plugin pages are not searched.
- Only rendered, loaded content is searched. Collapsed reasoning/tool bodies, virtualized or
  unloaded history are absent until the page renders them. Find never fetches more data.
- Regex, whole-word and case-sensitive options are not implemented.
- The full match ranges for a query are built synchronously and are not capped. Performance
  on very large rendered transcripts and high-frequency matches is not yet measured.
- The shortcut is not routed through the customizable shortcut catalog; it follows the
  platform's browser-style primary-F convention.

## Direction for later surfaces

The original direction still applies when the next surface is added:

- **Shared controller, surface-owned text.** Find owns the shortcut, query, navigation state,
  count, highlight painting and active-surface selection. A surface adapter owns where text
  comes from, what a match means, how to highlight and reveal it, and whether all content is
  available. One package must not become one plugin per surface.
- **Pages get support, not their own Find UI.** A page registers a findable surface instead
  of installing another global shortcut. Page plugins keep working when Find is absent and
  must not assume install order.
- **Find what is rendered.** Find acts on the active reading surface, not the whole window.
  It does not include sidebar chrome, toolbars or the composer.
- **A surface says when it is partial.** Loaded commits, loaded issues, visible comments and
  loaded conversation history are not the whole dataset. The bar must not report a misleading
  zero when only loaded content was searched.

The public surface contract is deliberately not defined yet. The current conversation adapter
is internal. Build and measure one more adapter against that implementation before exposing a
service; use the optional-provider precedent of
[plugin settings](../../settings-plugins/docs/cards.md).

## Proposed surfaces

| Surface                | Direction                                                                                                                              | Constraint                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Conversation           | **Implemented** through the Chat flow's DOM ranges and the shared bar.                                                                 | Loaded, expanded content only; partial history is called out.                                                     |
| File preview           | Start with the generic DOM adapter. A large or virtualized preview may need to search its text model and ask the view to reveal a row. | Decide whether Find means the whole file or only the rendered preview.                                            |
| Terminal               | Search the terminal buffer, not DOM text. The terminal library or its search add-on should own scrolling and highlighting.             | Only the retained terminal is available: bounded scrollback and Host lifetime, not durable history after restart. |
| Git History and GitHub | Register readable roots for the loaded commit or issue/PR list and open detail. Leave toolbars, filters and pickers outside.           | The existing domain filters remain. Searching all commits or all GitHub issues is a separate capability.          |

Pages that render ordinary DOM should eventually need only a readable root or several roots,
a label and an optional completeness flag. A custom adapter is for content that is not
ordinary DOM or must use its own view model to highlight or navigate.

## Choosing the target

Today there is only one surface: the main rendered conversation's Chat view. Its rendered
presence decides whether the shortcut applies. A conversation owns several scroll roots
(outer and nested), and the reveal logic walks those ancestors. Because it is the only Find
surface, the bar does not show a permanent target label; its footer appears only for the
loaded-history completeness notice.

For later surfaces the target should be the reading surface the person last focused or clicked,
not the whole window. For example, GitHub's list and detail can be separate roots of one
surface. When multiple reading surfaces can share the bar, show the target's name and lock it
while the bar is open. Switching to another reading surface starts a new Find there. Keep the
conversation fallback until focus behavior with sidebars, dialogs and the composer has been
tested.

Terminal input and editor-like previews may have their own meaning for `Ctrl+F`. A future
adapter should let such a surface own the shortcut or reuse its native Find instead of adding
a competing handler.

## Open questions

| Question                                                                              | What would settle it                                                                                                                                                     |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What should the public surface contract be, and when should it be exposed?            | Implement file preview or one page integration against the internal conversation code, then expose only the operations both need.                                        |
| Must file Find cover the whole file, including unrendered rows, or only the preview?  | Inspect the preview implementation and large-file behavior. An adapter that reads the whole file needs the file's existing read scope.                                   |
| Who owns `Ctrl+F` when terminal input or an editor-like preview has its own handling? | Test with the terminal and file preview. Prefer the surface's native Find where it has one.                                                                              |
| What are the performance limits for very large conversations and high-match queries?  | Measure scan, range and highlight cost on large transcripts; decide whether to cache match text, batch scanning or cap highlighted ranges without hiding the true count. |
| How should accessibility handle large count changes during typing or streaming?       | Test keyboard-only and screen-reader use with a live region and both themes.                                                                                             |

## See also

- [Architecture: choosing a plugin boundary](../../../ARCHITECTURE.md#choosing-a-plugin-boundary)
- [Plugin settings: cards](../../settings-plugins/docs/cards.md) — optional service-provider pattern
- [Git History](../../git-history/README.md) and [GitHub](../../github/README.md)
- [Find package README](../README.md)
- [Workspace checks](../../../docs/testing.md#workspace-checks)
