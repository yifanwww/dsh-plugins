# Changelog

## Unreleased

### Changed

- Install releases from npm with `dsh plugin add @dshai/settings-plugins`. GitHub source installs
  are no longer supported because generated runtime files are not committed.
- The plugin package is now named `@dshai/settings-plugins` instead of
  `dsh-plugin-settings-plugins`. Update commands that refer to the old package name.

## 0.1.0 (2026-12-13)

### Added

- The **Plugins** page in Settings: one expandable settings card per contributing plugin, added
  through the `settings.plugins.card` child slot.
- The Settings entry exists only while a plugin claims the page through the `pluginSettings`
  client service, so an unused page never appears.
