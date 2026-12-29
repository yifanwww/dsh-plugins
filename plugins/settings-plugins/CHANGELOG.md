# Changelog

## 0.2.2 (2026-12-29)

### Added

- A new illustrated guide in Plugin Manager explains when **Settings → Plugins** appears,
  how to expand a settings card and where to find plugins with their own settings pages.
  It’s available in English and Chinese.

## 0.2.1 (2026-12-27)

### Changed

- Plugin settings now installs and loads on dsh 0.4.x, including 0.4.0-rc.1. Update to
  0.2.1 when moving to dsh 0.4 to keep the **Settings → Plugins** page available.

## 0.2.0 (2026-12-23)

### Breaking Changes

- If you installed `dsh-plugin-settings-plugins` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported.

### Added

- Install from npm with `dsh plugin add @dshai/settings-plugins`. On Desktop, enter
  `@dshai/settings-plugins` in **Plugins → Add plugin**.

## 0.1.0 (2026-12-13)

### Added

- The **Plugins** page in Settings: one expandable settings card per contributing plugin, added
  through the `settings.plugins.card` child slot.
- The Settings entry exists only while a plugin claims the page through the `pluginSettings`
  client service, so an unused page never appears.
