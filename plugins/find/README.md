# Find

Find text in the open conversation with Ctrl+F or Cmd+F.

## Install

Install from the npm registry in a CLI-managed profile:

```sh
dsh plugin add @dshai/find
```

On Desktop, enter `@dshai/find` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/find`.

## What it does

With a conversation open, `Ctrl+F` on Windows/Linux or `Cmd+F` on macOS opens a find bar over
the Chat view. Matches in rendered messages are highlighted in place, the current match is
marked, and the count shows your position, such as `3 of 17`. The bar does not change the
conversation's layout and is not clipped by its scroll container.

The bar works on the active conversation only. It does not search the composer, sidebar,
menus, terminal or a file preview, and it does not index sessions or fetch messages that are
not rendered.

## Usage

1. Open a conversation and press `Ctrl+F` (Windows/Linux) or `Cmd+F` (macOS).
2. Type the text to look for. Matching is literal and case-insensitive.
3. Press `Enter` for the next match or `Shift+Enter` for the previous one. Both wrap at the
   ends. The arrow buttons do the same.
4. Press `Escape` or the close button to finish. Highlights are removed and focus returns to
   the element you were using when the bar had focus.

Press the shortcut while the bar is open to focus and select its query. This also works when
focus is in the conversation composer. In a menu, dialog, terminal, the right sidebar or a
text control outside the conversation, the focused control keeps its own handling of the
shortcut and Escape.

Opening the bar never runs the query or scrolls the conversation. A retained query appears
selected with its matches previewed in the ordinary highlight tint, but with no current
match or count. Change the query, press `Enter` / `Shift+Enter`, or use an arrow button to
start the search.

When a search starts, it looks first for a match after your current conversation selection or
caret, wrapping to the beginning when nothing follows it. If the selection is elsewhere or
there is no selection in the conversation, Find starts from the match nearest the visible
reading area.

## Limitations

- Find supports the conversation's Chat view only. Other conversation views, file preview,
  terminal and plugin pages are not searched.
- Only rendered, loaded content is searched. Collapsed reasoning and tool bodies become
  searchable after you expand them. Older history is not loaded automatically; when the
  conversation still has older messages, the bar says **Searches loaded messages only**.
- Matching is literal and case-insensitive. Regular expressions, whole-word matching and a
  case-sensitive option are not available.
- Match highlighting needs the CSS Custom Highlight API (current Chromium-based dsh).
  Without it, counts and navigation still work, but the matches are not coloured.
- Emptying the query removes the count and highlights. Closing the bar keeps the query in
  memory for the next time it opens in that browser session; reopening does not search it or
  move the page.
- Very large rendered transcripts and queries with many matches have not been performance
  benchmarked. All matches for the query are highlighted.

## Development

[The Find design](docs/find-in-page.md) covers matching, highlights, scroll reveal, shortcut
handling and the proposed wider surface contract. The implementation starts at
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
