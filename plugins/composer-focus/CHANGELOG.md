# Changelog

## 0.3.2 (2026-12-29)

### Changed

- The Plugin Manager overview now includes a new illustration and explains in English and
  Chinese when typing returns you to your draft and when it stays in another text field or
  the terminal.

## 0.3.1 (2026-12-27)

### Changed

- Composer focus now installs and loads on dsh 0.4.x, including 0.4.0-rc.1. On dsh
  0.4.0 and later 0.4 releases, update to 0.3.1 to keep the plugin available.

## 0.3.0 (2026-12-23)

### Breaking Changes

- If you installed `dsh-plugin-composer-focus` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported.

### Added

- Install from npm with `dsh plugin add @dshai/composer-focus`. On Desktop, enter
  `@dshai/composer-focus` in **Plugins → Add plugin**.

## 0.2.1 (2026-12-13)

### Changed

- Support dsh 0.3.x alongside 0.2.2-rc.5 and later: `engines.dsh` is now
  `>=0.2.2-rc.5 <0.4.0`, so the 0.3 line installs, including 0.3.0 stable.

## 0.2.0 (2026-12-12)

### Breaking Changes

- The **Focus message input** application command and its `Ctrl+I` (`Cmd+I` on macOS) default are
  removed. The plugin no longer registers a command or a shortcut; typing is the only gesture.

### Changed

- Starting to type anywhere in the window now moves the keyboard into the message input and
  restores the caret the editor last held. Chromium delivers the first character to the newly
  focused editor, so no keystroke is lost.

## 0.1.1 (2026-12-01)

### Changed

- New square Plugin Manager icon with a filled composer mark, replacing the outlined artwork.

## 0.1.0 (2026-11-25)

### Added

- Initial release: the **Focus message input** application command returns the keyboard to the
  message input of the session the main view shows. Desktop binds it to `Ctrl+I` (`Cmd+I` on
  macOS); the binding is editable in **Settings → Keyboard shortcuts**.
