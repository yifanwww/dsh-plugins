# Changelog

## 0.2.0 (2026-12-12)

### Changed

- Starting to type anywhere in the window now moves the keyboard into the message input and
  restores the caret the editor last held. Chromium delivers the first character to the newly
  focused editor, so no keystroke is lost.

### Removed

- **Breaking:** the **Focus message input** application command and its `Ctrl+I` (`Cmd+I` on macOS)
  default. The plugin no longer registers a command or a shortcut; typing is the only gesture.

## 0.1.1 (2026-12-01)

### Changed

- New square Plugin Manager icon with a filled composer mark, replacing the outlined artwork.

## 0.1.0 (2026-11-25)

### Added

- Initial release: the **Focus message input** application command returns the keyboard to the
  message input of the session the main view shows. Desktop binds it to `Ctrl+I` (`Cmd+I` on
  macOS); the binding is editable in **Settings → Keyboard shortcuts**.
