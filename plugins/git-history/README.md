# Git History

Follow branches, tags and merges in a read-only commit graph for your dsh workspaces.

## Install

Git must be on the dsh host's `PATH` and the dsh subprocess service must be available.

Install from the npm registry in a CLI-managed profile:

```sh
dsh plugin add @dshai/git-history
```

On Desktop, enter `@dshai/git-history` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/git-history`.

The page-size settings are on the plugin's own page under **Plugins**; no separate settings plugin
is needed.

## What it does

The **Git History** sidebar lists workspaces inside Git work trees. Choose one to see commits
from local branches, remote-tracking branches, tags and the current checkout, including a
detached HEAD. A workspace in a subdirectory shows the whole repository.

## Usage

1. Open **Git History** and choose a workspace. The counter shows loaded commits against the
   total. The outlined graph point and bold subject mark the checked-out commit.
2. Select a commit to see its full message, hash, references, author, committer, dates with
   their local time zone, and parents. A local branch and its matching remote branch on the
   same commit share one label, such as `main | origin`, with a vertical divider between the
   branch name and the remote name.
   References that do not fit in the compact summary show a `+N` counter; expand the commit to
   see every branch, remote and tag. Scroll down to load more history. Select a parent hash to
   jump to that commit, expanding it and loading older pages when needed. An unfinished graph
   line can continue on the next page.
3. Returning to the DSH window refreshes the loaded history automatically, so commits made in a
   terminal appear without a manual refresh. Use **Refresh** at any time to reload it yourself.
   If a refresh fails, the previous list stays visible. If loading another page fails, select
   **Retry** to resume.
4. Use **Switch workspace** to return to the list. Switching sidebar panels, reloading the page
   or updating the plugin's page code preserves the selected workspace, loaded history and scroll
   position. Returning to the workspace list, disabling Git History or restarting dsh clears them.

### Page sizes

Open **Plugins**, select **Git History**, and open its **Settings** tab. **Initial load** and
**Load more** each default to 300 commits. Enter whole numbers from 1 to 5000 in both fields.
Press Enter or leave a field to save. A check mark confirms the change. Changing **Initial load**
restarts the open history at its first page. **Load more** takes effect on the next page.

## Limitations

- The panel never fetches or changes the repository. Bare repositories are skipped.
- There are no diffs, file lists, search or branch filters. A narrow panel may hide some
  metadata; expand a commit to see all of its references.
- Very large repositories can hit Git command limits. Try smaller pages. If another process
  changes the history while you stay on the page, use **Refresh** to reload the current range.

## Development

See [history loading, graph layout and the Chromium preview](docs/history.md) and
[icon credits](THIRD_PARTY_NOTICES.md). Run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/git-history build
pnpm --filter @dshai/git-history lint
pnpm --filter @dshai/git-history typecheck
pnpm --filter @dshai/git-history test
```

## Changelog

[Git History release history](CHANGELOG.md)
