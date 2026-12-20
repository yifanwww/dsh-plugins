# Changelog

## Unreleased

### Added

- A **Git History** entry in the left sidebar with a welcome page that lists DSH's workspaces
  recognized as Git repositories; the chosen workspace or welcome page is remembered in page
  memory for the app session.
- A read-only commit history across all local branches, remote branches, tags, and `HEAD`, with a
  collapsible refs panel listing every branch, remote branch, and tag and expandable commit
  details.
- Loading 300 commits initially and 300 more per **Load more**, with **Refresh** re-reading the
  repository's current refs and commits after you fetch remotes with your own Git client.
- A **Git History** settings card under **Settings → Plugins** for the commits-per-page setting.

### Changed

- The plugin icon now reuses the sidebar entry's branch glyph, colored with the plugin palette.
