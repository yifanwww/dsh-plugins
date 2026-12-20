# Changelog

## Unreleased

### Added

- A **Git History** entry in the left sidebar with a welcome page that lists DSH's workspaces
  recognized as Git repositories; the chosen workspace or welcome page is remembered in page
  memory for the app session.
- A read-only commit history across all local branches, remote branches, tags, and `HEAD`, with a
  badge for each ref on its commit and expandable commit details.
- A commit graph beside the history: colored lanes follow branches and merges, the checked-out
  commit has an outlined vertex, and lanes continue through expanded details and across
  automatically loaded pages. The rail sizes itself to the loaded graph, uses colors for both
  DSH themes, and fades very wide graphs at 176px.
- Loading commits initially and then automatically as you scroll to the last loaded commit, with
  the refresh button re-reading the repository's current refs and commits after you fetch remotes
  with your own Git client. A failed automatic load shows its error with a **Retry** button.
- A **Git History** settings card under **Settings → Plugins** with separate initial-load and
  load-more commit counts.

### Changed

- Returning to **Git History** now paints the selected workspace's loaded history — every page
  loaded by scrolling — from page memory immediately, restores the history list's scroll
  position, and refreshes that loaded range in the background, so the commits no longer wait
  behind a loading page. The welcome page remembers no history data: switching back to it, or a
  workspace that is gone or no longer a Git repository, clears the remembered history and scroll
  position.
- The welcome page now remembers its workspace list and settings in page memory too, so going
  back to it — with the switch button or from another sidebar entry — shows the remembered
  workspaces immediately while the list refreshes in the background. Switching to the welcome
  page clears only the remembered history and scroll position.
- The separate **Commits** heading above the list is gone. The workspace label in the header now
  shows the loaded commits against the repository's total, as in `26 / 38`, between the workspace
  name and the switch button. The total counts every commit reachable from local branches, remote
  branches, tags, and `HEAD`. The workspace name, count, and switch stay grouped in the header when
  the panel is narrow.
- The shared commits-per-page setting is now two independent settings, **Initial load** and
  **Load more** (default 300 each), so for example 300 commits can load initially and 100 more at
  a time. A stored `pageSize` value carries over to both counts.
- The commit counts now save automatically when you leave a field or press Enter, so the settings
  card no longer needs a Save button; a check icon appears beside the saved field for three
  seconds.
- The plugin icon now reuses the sidebar entry's branch glyph, colored with the plugin palette.
- The welcome page shows the Git History icon at 48px without a bordered tile behind it.
- The workspace switch is now an icon-only switch button beside the workspace name, matching the
  GitHub repository switch button.
- Commit rows are now one compact line: the subject and ref chips share the left side while the
  short hash, author, and date align on the right. Long subjects truncate while collapsed and show
  in full when expanded, and less important metadata hides progressively in narrow panels so the
  subject and refs keep their space.
- Commit rows show the first eight hex digits of a hash and a 24-hour date, and only the
  checked-out commit's subject is bold. Expanded rows are marked by an active background fill
  instead of a trailing chevron; parent hashes in the details and ref tooltips also use eight
  digits.
- The commit log is now read in date order, keeping every parent after its children so the graph
  lanes stay continuous. This can reorder same-day commits compared with the previous date-only
  order.
- The refresh button is now an icon-only button beside the workspace switch button; it uses
  Lucide's refresh icon and swaps to Lucide's spinning loading icon while refreshing.
- Commits now load more automatically when you scroll down to the last loaded commit. The next
  page uses the **Load more** count, and a page too short to fill the view keeps loading until it
  does or no commits remain.

### Removed

- The **Branches, tags & remotes** card above the commit list is gone. Refs still appear as badges
  on the commits they point at.
- The read-only history note below the commit list is gone. The refresh button still re-reads the
  repository's refs and commits after you fetch remotes with your own Git client.
- The **Merge commit** label in commit rows is gone. Expanded commit details still list every
  parent.
- The manual **Load more commits** button is gone. When a page fails to load, the error and a
  **Retry** button appear at the end of the list instead.

### Fixed

- The welcome page now shows its icon, title, and intro help text from the first render on a fresh
  app start. Only the workspace list waits for the Host, with a loading status or an error and
  **Retry** in its section, instead of leaving the whole welcome page empty behind a loading text.
- Buttons, workspace choices, and commit rows now show the same visible hover fill in the light
  theme as in the dark theme. Current branch chips are highlighted in both themes.
- The workspace label in the panel header is now as tall as its switch button.
