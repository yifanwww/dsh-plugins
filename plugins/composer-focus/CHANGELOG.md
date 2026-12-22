# Changelog

## Unreleased

### Changed

- Install releases from npm with `dsh plugin add @dshai/composer-focus`. GitHub source installs
  are no longer supported because generated runtime files are not committed.
- The plugin package is now named `@dshai/composer-focus` instead of
  `dsh-plugin-composer-focus`. Update commands that refer to the old package name.

## 0.2.1 (2026-12-13)

### Changed

- Support dsh 0.3.x alongside 0.2.2-rc.5 and later: `engines.dsh` is now
  `>=0.2.2-rc.5 <0.4.0`, so the 0.3 line installs, including 0.3.0 stable.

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
