# Changelog

## 0.2.0 (2026-12-23)

### Installation

- Install from npm with `dsh plugin add @dshai/settings-plugins`. On Desktop, enter
  `@dshai/settings-plugins` in **Plugins → Add plugin**.
- If you installed `dsh-plugin-settings-plugins` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported.

## 0.1.0 (2026-12-13)

### Added

- The **Plugins** page in Settings: one expandable settings card per contributing plugin, added
  through the `settings.plugins.card` child slot.
- The Settings entry exists only while a plugin claims the page through the `pluginSettings`
  client service, so an unused page never appears.
