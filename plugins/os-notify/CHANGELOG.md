# Changelog

## 0.2.0 (2026-12-13)

### Changed

- The settings moved from a **Settings → Notifications** page of their own onto the **Plugins**
  page of Settings: expand the **OS Notifications** card there to reach the five toggles, the
  permission state, and the test notification. That page belongs to `dsh-plugin-settings-plugins`;
  without it the plugin notifies but shows no settings. The plugin is now titled **OS
  Notifications** instead of **Session notifications**.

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
