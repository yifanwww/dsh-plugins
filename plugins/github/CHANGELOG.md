# Changelog

## Unreleased

### Added

- A GitHub welcome page with a GitHub-mark hero, the stored repositories as cards, an **Add
  repository** action, and **Remove** controls. Choosing a repository opens it, the choice is
  remembered while the app runs, and a switch icon beside the repository name returns to the
  welcome page.
- A **GitHub** panel in the left sidebar that lists the chosen repository's issues and pull
  requests, with a **Needs me** filter for items assigned to the signed-in user or awaiting their
  review.
- One detail view with rendered Markdown descriptions, comments, labels, assignees, and pull
  request branch and size facts.
- Repository setup saves the selected repositories, accepting plain `owner/name` entries, GitHub
  URLs, and SSH forms.

### Changed

- Install releases from npm with `dsh plugin add @dshai/github`. GitHub source installs are no
  longer supported because generated runtime files are not committed.
- The plugin package is now named `@dshai/github` instead of `dsh-plugin-github`. Update commands
  that refer to the old package name.
- The panel now loads the chosen repository's issues and pull requests, and repository setup moved
  from the Settings button to the welcome page.
- GitHub data requests now run through the signed-in GitHub CLI (`gh`) on the host using `gh api`,
  instead of the Host reading GitHub's REST API with a stored or environment token. Sign in with
  `gh auth login --hostname github.com`; the panel no longer accepts a token and `GH_TOKEN` or
  `GITHUB_TOKEN` is not forwarded to `gh`.
- The plugin and sidebar icons now use the GitHub mark from GitHub Octicons, recolored to match
  the plugin palette.
- The welcome page shows the GitHub mark at 48px without a bordered tile behind it.
- The refresh button is now an icon-only button beside the repository switch button; it uses
  Lucide's refresh icon and swaps to Lucide's spinning loading icon while refreshing.

### Fixed

- Buttons, repository choices, and issue and pull request rows now show their hover fill in the
  light theme. The selected row and pressed filter are also highlighted in both themes.
- Returning to the GitHub page after switching back to the welcome page now keeps the welcome page
  instead of reopening the previously selected repository.
- The repository label in the panel header is now as tall as the switch button beside it.
