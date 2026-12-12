# Changelog

## 0.1.0 (2026-12-01)

### Added

- Initial release: registers the bundled `skill-creator` skill with the skill registry, so every
  session in an installed profile lists it in the catalog and can load it on demand.
- Instructions on where DSH skills live, the frontmatter keys the registry reads, and how to write
  a trigger description inside the catalog's 500-character cap.
- The bundled skill ranks 600, below project and user skills with the same name, and is
  instructions only: no scripts, validation, or evaluation loop.
