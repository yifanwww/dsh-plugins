# Changelog

## 0.1.3 (2026-12-29)

### Added

- A new illustrated guide in Plugin Manager shows how to search conversations and file
  previews, jump between matches and clear highlights. It’s available in English and Chinese.

## 0.1.2 (2026-12-27)

### Changed

- The Find bar's search, previous/next and close buttons now use dsh's standard icons.

## 0.1.1 (2026-12-27)

### Changed

- Find now works with dsh 0.4.x alongside dsh 0.3.x.
- In dsh 0.4, code files use DSH's CodeMirror viewer with its own Find in file. `Ctrl+F` /
  `Cmd+F` and `Escape` stay with that viewer; the Chat view, plain-text and Markdown previews
  keep using Find.

## 0.1.0 (2026-12-26)

### Added

- Install from npm with `dsh plugin add @dshai/find`. On Desktop, enter `@dshai/find` in
  **Plugins → Add plugin**.
- Press `Ctrl+F` on Windows/Linux or `Cmd+F` on macOS to open Find over the active
  conversation's Chat view or a supported file preview in the right sidebar. Matches are
  highlighted in place, the current match is marked, and the count shows your position.
- Find searches plain-text files, Markdown previews and files in the default Code preview.
  Matching is literal and case-insensitive; `Enter`, `Shift+Enter` and the arrow buttons move
  through matches and wrap at the ends.
- Selecting text in rendered reading content prefills the query when Find opens. Starting a
  search looks after your selection or caret, or from the nearest visible content when there is
  no selection, without moving the view when Find opens.
- Find stays on its target while open. Pressing the shortcut in another supported reading
  surface moves the bar there with the retained or newly selected query, previewed until you
  start a search. Pressing the shortcut in the bar selects the current query.
- Rendered content changes refresh the count and highlights while keeping the current match
  where possible. A notice shows when only loaded messages or file content were searched.
- Press `Escape` or the close button to clear highlights and return focus to the element you
  were using before the bar took focus. Menus, dialogs, terminals, unsupported previews and the
  CodeMirror file preview keep their own shortcut and Escape handling.
