# Changelog

## Unreleased

### Changed

- Install releases from npm with `dsh plugin add @dshai/skill-creator`. GitHub source installs are
  no longer supported because generated runtime files are not committed.
- The plugin package is now named `@dshai/skill-creator` instead of `dsh-plugin-skill-creator`.
  Update commands that refer to the old package name.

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
