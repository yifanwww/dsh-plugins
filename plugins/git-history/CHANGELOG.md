# Changelog

## 0.5.0 (2027-01-01)

### Breaking Changes

- Saved **Initial load** and **Load more** sizes no longer carry over from earlier versions. To
  keep them, copy `$DSH_HOME/storages/dsh-plugin-git-history/config.json` to
  `$DSH_HOME/storages/@dshai-git-history/config.json` before opening
  **Plugins → Git History → Settings**, or set both again there. Otherwise both return to 300.

### Added

- Reloading the page or updating the plugin's page code now keeps the selected workspace, loaded
  history and scroll position. Returning to the workspace list, disabling Git History or
  restarting dsh clears them.

## 0.4.3 (2026-12-29)

### Added

- A new illustrated guide in Plugin Manager shows how to trace a merge, identify your current
  checkout and jump to a parent commit. It’s available in English and Chinese.

### Changed

- The settings on the Git History page now take up less space above the first option and
  below the last.

## 0.4.2 (2026-12-27)

### Changed

- Expanded commit details now show each date with your local time zone.
- Commit rows are easier to read: author, date and hash details stand out more clearly, remote
  names shown beside their local branch are italicized, and parent hashes keep their usual
  underline when hovered.

## 0.4.1 (2026-12-27)

### Changed

- The **Refresh** button and its loading icon now use dsh's standard icons, as does the checkmark
  after saving a page size.

## 0.4.0 (2026-12-27)

### Changed

- Page-size settings moved from **Settings → Plugins** to the **Git History** page under
  **Plugins**, in its **Settings** tab. Saved values carry over, and the separate Plugin settings
  plugin is no longer needed.

## 0.3.0 (2026-12-27)

### Breaking Changes

- Git History now works with dsh 0.4.x, including 0.4.0-rc.1. Update to 0.3.0 when moving to
  dsh 0.4 to keep the sidebar panel and settings card available.
- dsh 0.3.x is no longer supported. Upgrade dsh to 0.4.0-rc.1 or later before updating the
  plugin.

## 0.2.0 (2026-12-26)

### Breaking Changes

- If you installed `dsh-plugin-git-history` from GitHub, switch to the npm package for future
  updates. GitHub source installs are no longer supported.

### Added

- Install from npm with `dsh plugin add @dshai/git-history`. On Desktop, enter
  `@dshai/git-history` in **Plugins → Add plugin**.
- Parent hashes in expanded commit details are clickable: selecting one jumps to and expands that
  commit, loading older pages when needed.
- Git History refreshes the loaded history when you return to the dsh window, so commits made or
  fetched in a terminal appear without selecting **Refresh**.

### Changed

- A local branch and its matching remote branch on the same commit now share one label, such as
  `main | origin`, with a vertical divider between the branch name and the remote name.
- Expanded commit details now label the full hash as **Commit**, show full parent hashes, list the
  committer separately, and collapse matching author and committer dates into one **Date** field.
- The current branch label has a subtler background in both themes, and expanded commits have a
  darker background in dark theme.
- Icons in workspace rows, the welcome page and the settings card now match the rest of dsh.

### Fixed

- Commits with more branches, remotes or tags than fit in the summary now show a `+N` counter.
  Expand the commit to see every reference in the new **References** field.
- Branch and tag labels that are not the current branch now match the history surface in dark
  theme instead of appearing black.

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
