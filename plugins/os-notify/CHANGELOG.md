# Changelog

## 0.7.0 (2027-01-01)

### Breaking Changes

- Saved notification preferences no longer carry over from earlier versions. To keep settings
  saved by 0.6.x, copy `$DSH_HOME/storages/dsh-plugin-os-notify/config.json` to
  `$DSH_HOME/storages/@dshai-os-notify/config.json` before opening
  **Plugins → OS Notifications → Settings**; otherwise review every switch there. Without the
  file, notifications and sound return to their defaults.

## 0.6.1 (2026-12-29)

### Added

- A new illustrated guide in Plugin Manager explains when alerts appear, why they may stay
  quiet and how to send a test notification. It’s available in English and Chinese.

## 0.6.0 (2026-12-28)

### Added

- In DSH Desktop, clicking a notification now asks the DSH window to come forward, including when
  the window is minimized or hidden in the tray. The session still opens when the window cannot be
  brought forward.

### Changed

- The settings on the **OS Notifications** page now sit closer to the page edges, with less empty
  space above the first row and below the last, matching other plugin settings pages.

## 0.5.0 (2026-12-27)

### Changed

- Settings and the test notification moved from **Settings → Plugins** to the **OS Notifications**
  page under **Plugins**, in its **Settings** tab. Saved notification preferences carry over, and
  the separate Plugin settings plugin is no longer needed.

### Fixed

- Notification permission changes made while the settings page is open now take effect when you
  return to dsh or select **Send**.
- **Allow notifications** is disabled while the browser's permission prompt is pending.

## 0.4.0 (2026-12-27)

### Breaking Changes

- OS Notifications now works with dsh 0.4.x, including 0.4.0-rc.1. Update to 0.4.0 when
  moving to dsh 0.4 to keep notifications and the settings card available. Saved notification
  preferences carry over.
- dsh 0.3.x is no longer supported. Upgrade dsh to 0.4.0-rc.1 or later before updating the
  plugin.

### Fixed

- Error messages in the **OS Notifications** settings card are now announced by screen readers.

## 0.3.0 (2026-12-23)

### Breaking Changes

- If you installed `dsh-plugin-os-notify` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported. Your saved notification
  preferences carry over.

### Added

- Install from npm with `dsh plugin add @dshai/os-notify`. On Desktop, enter
  `@dshai/os-notify` in **Plugins → Add plugin**.

## 0.2.2 (2026-12-19)

### Changed

- The **Turn finished** setting became **Enable Turn completion notifications**.
- The test notification is now a titled row with a description and a **Send** button.
- The settings card no longer shows the settings file path.
- The focused-window setting is now titled **Notify when window is focused**, with the hint
  "When on, notifications appear while you are looking at the app."

### Fixed

- The test notification no longer keeps a stale "Allow system notifications first." message after
  notification permission is granted.

## 0.2.1 (2026-12-13)

### Changed

- The **Only when the window is not focused** toggle became the opt-in **Notify even when the window
  is focused**, off by default, so the behavior stays the same until it is turned on. A saved
  `onlyWhenUnfocused` value carries over inverted, so existing settings keep meaning what they did.

## 0.2.0 (2026-12-13)

### Changed

- The settings moved from a **Settings → Notifications** page of their own onto the **Plugins**
  page of Settings: expand the **OS Notifications** card there to reach the five toggles, the
  permission prompt when one is needed, and the test notification. That page belongs to
  `dsh-plugin-settings-plugins`; without it the plugin notifies but shows no settings. The plugin
  is now titled **OS Notifications** instead of **Session notifications**.

## 0.1.0 (2026-12-12)

### Added

- System notifications when a turn finishes, or when a Session waits for a confirmation, a
  question, or a plan review; clicking one opens that Session.
- **Settings → Notifications** with five toggles — turn end, waiting for you, only when the window
  is unfocused, include subagent Sessions, and system sound — plus a permission line and a test
  notification.
- Settings persist in `$DSH_HOME/storages/dsh-plugin-os-notify/config.json` behind one authenticated
  route, so the Web page and the Desktop window share them and the file can be copied to another
  machine.
