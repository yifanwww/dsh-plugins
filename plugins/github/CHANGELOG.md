# Changelog

## Unreleased

### Added

- A **GitHub** panel in the left sidebar that lists the selected repositories' issues and pull
  requests, with a **Needs me** filter for items assigned to the signed-in user or awaiting their
  review.
- One detail view with rendered Markdown descriptions, comments, labels, assignees, and pull
  request branch and size facts.
- Token setup accepts a pasted fine-grained token stored as a DSH credential record, a
  `GITHUB_TOKEN`/`GH_TOKEN` host environment token, or the token of a signed-in `gh` CLI. The Host
  reads GitHub's REST API directly, using only Issues and Pull requests read permissions; it runs
  `gh` only to read its token, so a fine-grained token restricted to one repository needs no
  Checks/Contents or gh-driven GraphQL permissions.

### Changed

- The plugin and sidebar icons now use the GitHub mark from GitHub Octicons, recolored to match
  the plugin palette.
