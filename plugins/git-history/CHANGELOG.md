# Changelog

## Unreleased

### Added

- Parent hashes in expanded commit details are clickable: selecting one jumps to and expands that
  commit, loading older pages first when it is not loaded yet.
- Git History refreshes the loaded commit list when you return to the DSH window from another
  application, such as a terminal.

### Changed

- Install releases from npm with `dsh plugin add @dshai/git-history`. GitHub source installs
  are no longer supported because generated runtime files are not committed.
- The plugin package is now named `@dshai/git-history` instead of `dsh-plugin-git-history`.
  Update commands that refer to the old package name.
- Expanded commit details now label the commit hash as **Commit**, list full parent hashes
  second, give the committer its own line, and collapse matching author and committer dates
  into a single **Date** field.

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
