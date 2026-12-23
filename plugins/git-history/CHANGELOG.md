# Changelog

## Unreleased

### Added

- Click a parent hash in a commit's details to jump to that parent and expand it.
  Git History loads older commits automatically if needed.
- Git History refreshes the commits you've loaded when you switch back to dsh, so you can
  see changes after a fetch or commit in your terminal.

### Changed

- Expanded details now show the full parent hashes just below **Commit** and list the
  committer separately. Matching author and committer dates appear once under **Date**.
- The package name has changed from `dsh-plugin-git-history` to `@dshai/git-history`.
  GitHub source installs are no longer supported.

### Fixed

- Commits with more tags or other references than fit in the summary now show a `+N` counter.
  Expand the commit to see every reference.

## 0.1.0 (2026-12-21)

### Added

- A **Git History** entry in the left sidebar with a welcome page for your Git workspaces; the
  chosen workspace or welcome page is remembered for the app session.
- A read-only commit history across all local branches, remote branches, tags, and `HEAD`, with ref
  badges, expandable commit details, and a commit graph that follows branches and merges.
- Automatic loading of older commits as you scroll, with a refresh button that reloads the loaded
  history after you fetch outside the plugin.
- A **Git History** settings card under **Settings → Plugins** with separate **Initial load** and
  **Load more** commit counts.
