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
the count shows your position, such as `3 of 17`.

Find searches the active conversation's Chat view and loaded plain-text and Markdown
previews, plus files in the older default Code preview on dsh 0.3. CodeMirror code viewers
keep their own Find in file panel; PDF, image, HTML, spreadsheet, Office, terminal and
plugin pages are not searched.

## Usage

1. Click or focus the conversation (including its composer) or a supported file preview,
   then press `Ctrl+F` (Windows/Linux) or `Cmd+F` (macOS).
2. If text is selected in the rendered content, Find uses it as the query; otherwise type
   what to look for. Matching is literal and case-insensitive.
3. Press `Enter` or `Shift+Enter` for the next or previous match, or use the arrow buttons.
   Press `Escape` or the close button to clear highlights and return focus.

The bar stays on the surface it opened on while open. Press the shortcut again to select
the query, or on another supported surface to move the bar there. A query taken from a
selection previews matches without searching until you press `Enter` or change the query.

## Limitations

- Only loaded, rendered content is searched. Expand collapsed reasoning or tool bodies and
  load older messages or file pages separately. When content is partial, the bar says so.
- Matching is literal and case-insensitive; regular expressions, whole-word matching and a
  case-sensitive option are not available in this bar. A selection can seed the query, but
  matches cannot span block boundaries.
- Match highlighting needs the CSS Custom Highlight API. Without it, counts and navigation
  still work, but matches are not coloured.
- Menus, dialogs, terminals, unsupported previews, CodeMirror viewers and text controls
  outside the conversation keep their own shortcut and `Escape` handling.
- Emptying the query removes the count and highlights; closing the bar keeps the query in
  memory for that browser session. Very large transcripts and high-match queries have not
  been performance benchmarked.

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
