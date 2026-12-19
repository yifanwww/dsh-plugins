# Changelog

## Unreleased

### Added

- A **GitHub** panel in the left sidebar that lists the selected repositories' issues and pull
  requests, with a **Needs me** filter for items assigned to the signed-in user or awaiting their
  review.
- One detail view with rendered Markdown descriptions, comments, labels, assignees, and pull
  request branch and size facts.
- Repository setup saves the selected repositories, accepting plain `owner/name` entries, GitHub
  URLs, and SSH forms.

### Changed

- GitHub requests now run through the signed-in GitHub CLI (`gh`) on the host using `gh api`,
  instead of the Host reading GitHub's REST API with a stored or environment token. Sign in with
  `gh auth login --hostname github.com`; the panel no longer accepts a token and `GH_TOKEN` or
  `GITHUB_TOKEN` is not forwarded to `gh`.
- The plugin and sidebar icons now use the GitHub mark from GitHub Octicons, recolored to match
  the plugin palette.
