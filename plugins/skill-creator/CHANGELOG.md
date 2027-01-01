# Changelog

## 0.2.3 (2027-01-01)

### Changed

- The bundled guidance now covers supporting files and testing: the agent adds scripts,
  references, or assets only when they help, checks trigger descriptions against realistic
  requests and near misses, and tries non-trivial skills with a fresh subagent when warranted.
- Skill drafts now stay within the requested scope, ask only questions that change the skill,
  and keep model and `/name` invocation enabled unless you ask to restrict them. Unrelated
  edits preserve an existing skill's invocation settings.

## 0.2.2 (2026-12-29)

### Added

- A new illustrated guide in Plugin Manager includes a `/skill-creator` example for turning
  a release checklist into a reusable project skill. It’s available in English and Chinese.

## 0.2.1 (2026-12-27)

### Changed

- Skill creator now installs and loads on dsh 0.4.x, including 0.4.0-rc.1. On dsh
  0.4.0 and later 0.4 releases, update to 0.2.1 to keep the plugin available.

## 0.2.0 (2026-12-23)

### Breaking Changes

- If you installed `dsh-plugin-skill-creator` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported.

### Added

- Install from npm with `dsh plugin add @dshai/skill-creator`. On Desktop, enter
  `@dshai/skill-creator` in **Plugins → Add plugin**.

## 0.1.1 (2026-12-13)

### Changed

- Support dsh 0.3.x alongside 0.2.2-rc.5 and later: `engines.dsh` is now
  `>=0.2.2-rc.5 <0.4.0`, so the 0.3 line installs, including 0.3.0 stable.

## 0.1.0 (2026-12-01)

### Added

- Initial release: registers the bundled `skill-creator` skill with the skill registry, so every
  session in an installed profile lists it in the catalog and can load it on demand.
- Instructions on where DSH skills live, the frontmatter keys the registry reads, and how to write
  a trigger description inside the catalog's 500-character cap.
- The bundled skill ranks 600, below project and user skills with the same name, and is
  instructions only: no scripts, validation, or evaluation loop.
