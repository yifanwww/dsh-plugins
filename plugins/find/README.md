# Find

Find text in the open conversation or a text file preview with Ctrl+F or Cmd+F.

## Install

Install from the npm registry in a CLI-managed profile:

```sh
dsh plugin add @dshai/find
```

On Desktop, enter `@dshai/find` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/find`.

## What it does

`Ctrl+F` on Windows/Linux or `Cmd+F` on macOS opens a find bar over the reading surface you
last focused or clicked. Matches are highlighted in place, the current match is marked, and
the count shows your position, such as `3 of 17`. The bar floats over the reading column
without changing its layout or being clipped by its scroll container.

Find searches the active conversation's Chat view and text previews in the right sidebar:

- Plain-text files
- Markdown previews
- Files shown by the older built-in Code preview on dsh 0.3

PDF, image, HTML, spreadsheet and Office previews are not searched. The opt-in **Enable new
file preview** setting on dsh 0.3 switches Code files to a CodeMirror editor with its own Find
in file panel; Find leaves its shortcut and Escape handling to that editor. In dsh 0.4, Code
files use DSH's CodeMirror viewer, which keeps its own Find in file panel.

The bar searches one reading surface at a time. It does not search the composer, sidebar
chrome, menus, terminal, plugin pages or a mixed selection from several surfaces. It does
not index sessions or fetch content that is not rendered.

## Usage

1. Focus or click the reading surface you want to search, then press `Ctrl+F` (Windows/Linux)
   or `Cmd+F` (macOS). This can be the conversation, its composer, or a supported text file
   preview.
2. If text is selected in the rendered reading content, Find fills the query with that text.
   Otherwise, type the text to look for. Matching is literal and case-insensitive.
3. Press `Enter` for the next match or `Shift+Enter` for the previous one. Both wrap at the
   ends. The arrow buttons do the same.
4. Press `Escape` or the close button to finish. Highlights are removed and focus returns to
   the element you were using when the bar had focus.

Press the shortcut while the bar is open to focus and select its query. The target stays
locked while the bar is open: clicking or focusing another surface does not move its matches.
Press the shortcut on another supported reading surface to move the bar there. The current
query moves with it unless that surface has selected text, which becomes the new query. In
either case the query appears as a passive preview until you start the search with `Enter`,
`Shift+Enter`, an arrow button or a change to the query.

In a menu, dialog, terminal, an unsupported file preview, a CodeMirror code viewer or a text
control outside the conversation, the focused control keeps its own handling of the shortcut
and Escape, if any. A file-preview pane that is not a supported text preview does not fall
back to searching the conversation.

Opening the bar never runs the query or scrolls the conversation. A selection with
non-whitespace text whose ends are both inside the target surface's rendered content replaces
any retained query. Find trims outer whitespace and turns line breaks in the selection into
spaces so it fits the single-line input. A caret, a whitespace-only selection, a selection in
the composer or a selection outside the target leaves the retained query alone. The query
appears selected with its matches previewed in the ordinary highlight tint, but with no
current match or count. Change the query, press `Enter` / `Shift+Enter`, or use an arrow
button to start the search; moving the bar to another surface behaves the same way.

When a search starts, it looks first for a match after your current selection or caret in the
target surface, wrapping to the beginning when nothing follows it. If the selection is
elsewhere or there is no selection in that surface, Find starts from the match nearest the
visible reading area.

## Limitations

- Find supports the conversation's Chat view, plain-text and Markdown previews, and the older
  default Code preview on dsh 0.3. Other conversation views, unsupported file previews,
  CodeMirror code viewers, terminal and plugin pages are not searched.
- Only rendered, loaded content is searched. Collapsed reasoning and tool bodies become
  searchable after you expand them. Older history and unloaded file pages are not loaded
  automatically. When the conversation still has older messages, the bar says **Searches
  loaded messages only**; when a file preview has more pages, it says **Searches loaded
  file content only**.
- Matching is literal and case-insensitive. Regular expressions, whole-word matching and a
  case-sensitive option are not available in this bar. The CodeMirror code viewer's native
  Find panel keeps its own options.
- Match highlighting needs the CSS Custom Highlight API (current Chromium-based dsh).
  Without it, counts and navigation still work, but the matches are not coloured.
- Emptying the query removes the count and highlights. Closing the bar keeps the query in
  memory for the next time it opens in that browser session, including on another surface;
  reopening or switching surfaces without a new selection does not search it or move the
  view.
- A selection can seed the query, but matches still cannot span block boundaries. A
  multi-paragraph selection is normalized to a single line and does not match across the
  paragraphs.
- Very large rendered transcripts and queries with many matches have not been performance
  benchmarked. All matches for the query are highlighted.

## Development

[The Find design](docs/find-in-page.md) covers matching, highlights, scroll reveal, target
selection, shortcut handling and the wider surface contract. The implementation starts at
[the browser entry](src/client/index.tsx).

```sh
pnpm --filter @dshai/find build
pnpm --filter @dshai/find lint
pnpm --filter @dshai/find typecheck
pnpm --filter @dshai/find test
```

After building, [link your checkout](../../docs/development.md#link-a-checkout) at
`plugins/find` to try local changes.

## Changelog

[Find release history](CHANGELOG.md)
