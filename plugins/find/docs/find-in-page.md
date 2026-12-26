# Find in page

> **Status.** Find is implemented for the open conversation's Chat view and for the built-in
> plain-text and Markdown file previews against dsh 0.4.0-rc.1. Code previews use DSH's
> CodeMirror viewer and its own Find in file; Find leaves that shortcut alone. Terminal,
> PDF/image/HTML/spreadsheet/Office previews and the public page-surface contract remain
> proposals. The plugin is packaged as `@dshai/find`; see the [package README](../README.md)
> for installation, usage and limitations.

## Goal

Find in page is the browser-style `Ctrl+F` / `Cmd+F` interaction: the person stays in the
content they are reading, types a query in a find bar, sees matches highlighted in place, and
moves through them while the current match scrolls into view. It is not a search over data
that is not rendered.

Use **Find** for this interaction and **search** for data lookup. GitHub's loaded-item filter,
web search, session search and any future full-history search are separate capabilities
owned by the page or service that has the data. They remain; Find does not replace them.

## Current implementation

Find covers two reading surfaces: the **Chat view of the active conversation** and **loaded
plain-text and Markdown previews in file preview tabs** using the built-in plain-text and
Markdown renderers. A CodeMirror code viewer keeps its own Find in file.

- **One package, one Loader row.** `@dshai/find` has an empty Host entry and one browser module.
  The browser registers one component in the frame-wide `shell.overlay` slot, outside the
  reading surfaces' scroll containers. There is no Host service, storage or search endpoint.
- **Surfaces share the controller; adapters own their DOM.** [surface.ts](../src/client/surface.ts)
  is the internal surface shape: a stable frame, the rendered content root, a viewport
  anchor, the scroll owner, an optional bottom occluder, the observed subtree, a name and a
  partial flag. [conversation.ts](../src/client/conversation.ts) and
  [file-preview.ts](../src/client/file-preview.ts) resolve their own DOM to that shape;
  [target.ts](../src/client/target.ts) picks the reading surface a shortcut belongs to.
  [controller.ts](../src/client/controller.ts) owns query, search state, match selection,
  highlights and refresh for either surface. [FindOverlay.tsx](../src/client/FindOverlay.tsx)
  owns the bar and keyboard listeners. There is no public surface registration service yet.
- **Conversation source.** The main `[data-conversation-content]` and its `[data-chat-flow]`
  are the rendered source. Text stays joined across inline elements (emphasis, links, spans)
  so a phrase is not split by formatting, but block boundaries and `<br>` start a new run, so
  a match cannot span paragraphs or messages. [text-search.ts](../src/client/text-search.ts)
  owns this DOM text-run scan and literal matching for both surfaces.
- **File preview sources.** A loaded preview is identified by
  `[data-textpreview-state="text"][data-textpreview-url]`; that frame also carries the file
  address used as content identity. Find searches the rendered content root only:
  `[data-textpreview-plain]` for plain text, `[data-document-markdown]` for Markdown, and
  `[data-code-preview] [data-code-block-content]` for the older default Code renderer. Headers,
  path labels, banners, copy/language toolbars, navigator chrome and the **Load more**
  button are outside the root or excluded as chrome. PDF, image, HTML, spreadsheet, Office
  and other renderers expose no text root and are not Find surfaces. A CodeMirror viewer
  (`.cm-editor`, including DSH 0.4's `[data-code-viewer]` container) keeps its own Find in
  file panel; Find leaves it its shortcut and Escape handling.
- **Chrome is not content.** The shared walker excludes script/style/SVG, form controls,
  button/ARIA-button chrome, menu/toolbar/tooltip subtrees, contenteditable regions,
  hidden/display-none/visually-hidden subtrees, the conversation history control, the
  text-interaction layer and KaTeX's hidden MathML copy. File mentions and file links in
  Markdown are kept because they carry prose labels even though the DOM uses a button for
  opening the file. Conversation matches keep their `data-chat-flow-key` owner row; file
  matches have no owner key and preserve their current position by list index when loaded
  content grows.
- **Matching is literal and case-insensitive.** The query is escaped and matched with a Unicode
  case-insensitive expression; there is no regex or whole-word UI. Matches are non-overlapping
  and in DOM order. After a search, the bar shows `3 of 17`, or `0/0` with a "No matches"
  announcement.
- **A selection seeds the query.** Before the bar takes focus, Find checks both ends of the
  DOM selection against the resolved surface's content root. A selection with non-whitespace
  text becomes the query, replacing any retained one. Outer whitespace is trimmed and line
  breaks become spaces so the single-line input can hold it. A caret, a whitespace-only
  selection, a composer selection or a selection outside that content leaves the retained
  query alone. The same rule applies when an explicit shortcut targets another supported
  surface with selected text, or targets the open bar's surface with a new selection; a
  shortcut aimed at the bar itself keeps its existing query. Seeding is still not a search:
  the prefilled query uses the passive preview, and the selection's end remains the search
  anchor, so a fresh search still starts after the selected range rather than at its
  beginning.
- **Target selection and locking.** At shortcut time the event target (or active element)
  decides the surface. A focus or click in the right sidebar stays there: a supported text
  preview is selected (using the preview under the pointer/focus, then that pane's selected
  preview, then the active pane for right-sidebar chrome); an unsupported preview or another
  right-sidebar page blocks the shortcut instead of falling back to the conversation. Focus
  outside the right sidebar keeps the conversation fallback. Pressing the shortcut while the
  bar itself has focus focuses and selects its query. Moving focus or clicking another
  reading surface does not move the bar: the open target is locked. Pressing the shortcut on
  another supported surface moves the bar there: selected text in that surface becomes the
  query, otherwise the retained query moves with it. Either query is previewed there without
  searching or scrolling. Opening or refocusing the bar never runs the query or scrolls.
- **Shortcut and focus.** `Ctrl+F` (Windows/Linux) or `Cmd+F` (macOS) opens the bar on a
  Find surface. It works from a supported conversation or file preview, including the
  conversation composer. Menus, dialogs, terminals, iframes, unsupported right-sidebar pages
  and CodeMirror code viewers keep their own shortcut handling, as do text controls outside
  the conversation. The bar's accessible name distinguishes conversation and file targets;
  its footer is reserved for the partial-content notice. `Escape` closes from the bar, the
  conversation (including its composer) and a supported file preview; foreign controls keep
  their own Escape behavior. Closing clears highlights and, when focus was still in the bar,
  returns focus to the element that had it. The bar sits over the reading column's top-right
  edge, follows layout changes and is not clipped by the scroller. It uses the content column
  rather than the wider conversation frame, keeping clear of a floating right sidebar; a file
  preview uses its own scroller as the position anchor.
- **Highlights use DOM ranges, not injected elements.** [highlight.ts](../src/client/highlight.ts)
  paints every match through the CSS Custom Highlight API. Other matches use a light amber
  tint and the current match uses a stronger amber tint, without changing the text decoration.
  The other-match tint is softer in light mode and slightly stronger in dark mode. If the API
  is unavailable, counts and navigation still work without painting. The theme colours live in
  [find.css](../src/client/find.css).
- **Search starts after the current selection or caret.** The DOM selection is captured
  before the bar takes focus and is refreshed by `selectionchange` while the bar is open,
  both when the selection lies inside the surface's rendered content. A fresh search starts at
  the first match after the selection's end, wrapping to the first match if none follows. A
  selection that seeded the query keeps that same boundary, so the first search moves past
  the selected text. A detached, outside or empty selection falls back to the viewport.
  [scroll.ts](../src/client/scroll.ts) selects the first match visible in the reading band,
  or the first below it, and scrolls as little as possible. It accounts for the sticky
  composer at the bottom, scrollable process groups inside the transcript and the older
  default Code preview's inner source scroller.
- **Changes are debounced.** A `MutationObserver` on the conversation flow or the loaded
  preview frame invalidates the text-run cache and recomputes an active search after 180 ms;
  typing a new query reuses the cached runs. While a query is idle, whether retained or
  prefilled from a selection, a content change refreshes its preview highlights and the
  partial-content notice without selecting or scrolling to a match. The current match is
  preserved by its owner row and offset for conversation content, or by list position for
  file content. When the conversation or flow, a file preview or its content root is
  replaced or hidden, the bar closes instead of searching a different view. Preview loads
  append loaded pages to the same content root and refresh the count in place.
- **Partial content is visible.** If `[data-chat-history]` is present, the bar says
  **Searches loaded messages only**. If a file preview still has a loaded-content control or
  a failure over retained content (`[data-textpreview-more]` or `[data-textpreview-failed]`),
  it says **Searches loaded file content only**. Find does not load older messages or more
  file pages. Once all content is available, the note disappears after the next recompute.
- **IME is respected.** Composition never triggers navigation or closes the bar. Focus returns
  to the previous element only when it is still connected and focus is still in the bar.

The live DOM contract observed in dsh 0.4.0-rc.1 and 0.3.0-rc.5 is summarized here. These
attributes are implementation anchors, not a public API; verify them on every dsh upgrade.

| Anchor                                                          | Use                                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `[data-conversation-content][data-conversation-variant="main"]` | The active conversation container.                                         |
| `[data-chat-flow]`                                              | Root of the rendered Chat transcript; conversation text root.              |
| `[data-conversation-scroll]`                                    | The outer conversation scroller.                                           |
| `[data-conversation-region="composer"]`                         | Bottom limit of the reading band; never searched.                          |
| `[data-chat-history]`                                           | Present while history is partial; excluded from searches.                  |
| `[data-chat-flow-key]`                                          | Stable owner used to preserve the current conversation match.              |
| `[data-textpreview-state="text"][data-textpreview-url]`         | Loaded file preview frame; the URL value is its content identity.          |
| `[data-textpreview-body]`                                       | Shared scroll body for plain text and Markdown previews.                   |
| `[data-textpreview-plain]`                                      | Plain-text content root.                                                   |
| `[data-document-markdown]`                                      | Renderer root for Markdown-style search and DOM highlighting.              |
| `[data-code-preview] [data-code-block-content]`                 | Older default Code content root and inner source scroller.                 |
| `[data-textpreview-more]`, `[data-textpreview-failed]`          | While present over content, remaining pages are not loaded.                |
| `.cm-editor` (including `[data-code-viewer] .cm-editor`)        | CodeMirror code viewer; its native Find owns the shortcut.                 |
| `[data-rightbar-col]`                                           | Right-sidebar boundary for file-preview target selection.                  |
| `[data-dockkit-pane]`, `[data-dockkit-float]`, active markers   | Pane or floating tab whose text preview receives a right-sidebar shortcut. |

In this version, Markdown file-mention/file-link content buttons are recognized by the
`fileMention` and `fileLink` suffixes of their generated CSS-module class names. Verify that
detail when upgrading dsh too.

### Evidence and limits

The implementation is covered by source tests for matching, boundaries, exclusions, wrapped
navigation, retained-query reopening without searching or scrolling, idle-query content
changes, highlight state, debounced refresh, partial history, focus, IME, shortcut
eligibility, overlay rendering and nested scrolling. File coverage adds plain-text, Markdown
and default Code roots, target resolution in docked panes and right-sidebar chrome, native
CodeMirror handoff, unsupported previews, partial page refresh, selection start, target
switching and file liveness. Selection-prefill coverage checks the conversation and file
previews, retained-query replacement, the passive preview, the preserved search anchor and
single-line normalization; it also confirms that a caret or composer selection leaves the
retained query alone. The tests run in jsdom with stand-ins for layout and highlights.

A live Desktop check against dsh 0.3.0-rc.5 on 2026-12-26 confirmed that `Ctrl+F` opens Find,
a typed query counts and highlights matches including an inline file link, `Enter` and
`Shift+Enter` wrap, no matches shows `0/0`, pressing the shortcut again replaces the selected
query, and `Escape` closes the bar and clears its highlights. It also caught and confirmed
the bar placement fix beside the floating right sidebar. File preview support is covered by
the source tests above; no live Desktop check of the file surfaces is recorded yet. IME
handling, highlight fallback without the CSS API and large-surface performance are not
covered by a live check. The later behavior that keeps a reopened bar from actively
searching or scrolling, previews its matches and starts from the selection is covered by
source tests. A subsequent Desktop check confirmed that selecting `Rebuilt` in a completed
conversation and pressing `Ctrl+F` fills and selects the query, previews its match without a
count, and pressing `Enter` shows `1 of 1`. The file-preview selection path has source
coverage only.

Known limits:

- The conversation Chat view, built-in plain-text and Markdown previews, and the older default
  Code preview on dsh 0.3 are Find surfaces. Other conversation views,
  PDF/image/HTML/spreadsheet/Office previews, CodeMirror code viewers, terminal and plugin
  pages are not searched by this bar.
- Only rendered, loaded content is searched. Collapsed reasoning/tool bodies, virtualized or
  unloaded history and unloaded file pages are absent until the page renders them. Find never
  fetches more data. A partial-history or partial-file notice is shown while applicable.
- Regex, whole-word and case-sensitive options are not implemented in this bar. The
  CodeMirror code viewer's own Find panel keeps its options.
- The full match ranges for a query are built synchronously and are not capped. Performance
  on very large transcripts, large rendered files and high-frequency matches is not yet
  measured.
- The shortcut is not routed through the customizable shortcut catalog; it follows the
  platform's browser-style primary-F convention.
- File preview search covers only the rendered text roots. Renderers that paint text to
  canvas or isolate it in an iframe (spreadsheet, HTML) cannot be searched this way.

## Direction for later surfaces

The original direction still applies when the next surface is added:

- **Shared controller, surface-owned text.** Find owns the shortcut, query, target lock,
  navigation state, count, highlight painting and active-surface selection. A surface adapter
  owns where text comes from, what a match means, how to highlight and reveal it, and whether
  all content is available. One package must not become one plugin per surface.
- **Pages get support, not their own Find UI.** A page registers a findable surface instead
  of installing another global shortcut. Page plugins keep working when Find is absent and
  must not assume install order.
- **Find what is rendered.** Find acts on the active reading surface, not the whole window.
  It does not include sidebar chrome, toolbars or the composer.
- **A surface says when it is partial.** Loaded commits, loaded issues, visible comments and
  loaded conversation history are not the whole dataset. The bar must not report a misleading
  zero when only loaded content was searched.

The surface shape is now exercised by two internal adapters (conversation and file preview),
but the public registration contract is deliberately not defined yet. Measure how future
surfaces want to own text, ranges and reveal before naming operations; use the optional
provider precedent of [plugin settings](../../settings-plugins/docs/cards.md). The current
controller must stay usable with only the built-in adapters.

## Proposed surfaces

| Surface                | Direction                                                                                                                                                                                        | Constraint                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Conversation           | **Implemented** through the Chat flow's DOM ranges and the shared bar.                                                                                                                           | Loaded, expanded content only; partial history is called out.                                                       |
| File preview           | **Implemented for loaded plain text, Markdown and the older default Code renderer on dsh 0.3.** It uses the shared DOM text scan on the renderer's text root; partial page loads are called out. | PDF/image/HTML/spreadsheet/Office renderers are not searchable. CodeMirror code viewers keep their own native Find. |
| Terminal               | Search the terminal buffer, not DOM text. The terminal library or its search add-on should own scrolling and highlighting.                                                                       | Only the retained terminal is available: bounded scrollback and Host lifetime, not durable history after restart.   |
| Git History and GitHub | Register readable roots for the loaded commit or issue/PR list and open detail. Leave toolbars, filters and pickers outside.                                                                     | The existing domain filters remain. Searching all commits or all GitHub issues is a separate capability.            |

Pages that render ordinary DOM should eventually need only a readable root or several roots,
a label and an optional completeness flag. A custom adapter is for content that is not
ordinary DOM or must use its own view model to highlight or navigate.

## Choosing the target

The target is chosen at shortcut time from the focused or clicked reading surface. A
supported conversation or file preview wins over the rest of the window. Focus in a
right-sidebar pane that is not a text preview does not fall back to the conversation.
Outside the right sidebar, the rendered conversation remains the fallback. The open bar
locks its target. An explicit Find shortcut on another supported reading surface moves the
bar there with the retained query previewed passively; ordinary focus changes never do.

Future surfaces should extend this target resolution with their own reading roots, still
preferring the surface the person last focused or clicked. Terminal input and editor-like
previews may have their own meaning for `Ctrl+F`: CodeMirror code viewers already keep their
native Find panel and Escape. A future adapter should let such a surface own the shortcut or
reuse its native Find instead of adding a competing handler.

## Open questions

| Question                                                                                            | What would settle it                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What should the public surface contract be, and when should it be exposed?                          | Use the conversation and file-preview adapters as evidence, then expose only the operations the next real surface (likely terminal or GitHub) needs.                 |
| Should file Find load further pages when a query has no matches below the loaded prefix?            | Compare reading cost and file size limits. Today Find reports loaded content only and leaves **Load more** to the reader.                                            |
| How should PDF text layers, spreadsheet cells or iframe HTML become searchable?                     | Test renderer-owned text models; the generic DOM adapter cannot cover canvas, virtualized or cross-origin content.                                                   |
| Who owns `Ctrl+F` when terminal input or another editor-like preview has its own handling?          | Test with the terminal. Prefer the surface's native Find where it has one.                                                                                           |
| What are the performance limits for very large conversations, file previews and high-match queries? | Measure scan, range and highlight cost on large content; decide whether to cache match text, batch scanning or cap highlighted ranges without hiding the true count. |
| How should accessibility handle large count changes during typing or streaming?                     | Test keyboard-only and screen-reader use with a live region and both themes.                                                                                         |

## See also

- [Architecture: choosing a plugin boundary](../../../ARCHITECTURE.md#choosing-a-plugin-boundary)
- [Plugin settings: cards](../../settings-plugins/docs/cards.md) — optional service-provider pattern
- [Git History](../../git-history/README.md) and [GitHub](../../github/README.md)
- [Find package README](../README.md)
- [Workspace checks](../../../docs/testing.md#workspace-checks)
