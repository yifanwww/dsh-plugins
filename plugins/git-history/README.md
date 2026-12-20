# dsh-plugin-git-history

Read the Git history of your DSH workspaces. Adds a **Git History** entry to the left sidebar: its
welcome page lists the workspaces Git recognizes as repositories, and choosing one opens a
read-only commit history with all local branches, remote branches, and tags. Git runs on the host
through DSH's subprocess service.

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/git-history"
```

Remove it with `dsh plugin remove dsh-plugin-git-history`, or from the app's **Plugins** page.

The settings card lives on the **Plugins** page of Settings, which the
[`settings-plugins`](../settings-plugins/README.md) bundle provides. Install that once as well, or
Git History still works but shows no settings anywhere and keeps its defaults of 300 commits for
the initial load and 300 for each automatic load-more page.

## What it does

The **Git History** sidebar entry opens a welcome page on each fresh app start. The Host reads
DSH's workspace list, probes each workspace directory with Git, and the page lists the workspaces
that are Git repositories (a workspace inside a repository counts, and its history covers the
whole repository). Workspaces that are not Git repositories are skipped with a count. Choosing a
workspace opens its history; the chosen workspace — or the welcome page when none is chosen — is
remembered for the rest of the app session, so returning to the page restores what you viewed
last. When the workspace list is refreshed and the selected workspace is gone or no longer a Git
repository, the page returns to the welcome page and forgets the remembered history.

Within the app session, views paint from page memory and refresh in the background. The workspace
list and last-loaded settings are cached there too, so going back to the welcome page — with the
switch button or by returning from another sidebar entry while the welcome page was showing —
shows the workspaces immediately while the list refreshes. On a fresh app start, the welcome
page's icon, title, and intro help text also appear immediately; only the workspace list shows a
loading status until the Host answers, or an error with **Retry** if it cannot be reached. While a
workspace stays selected, all the commits loaded for it — including pages loaded by scrolling —
and the history list's scroll position are remembered: returning to Git History shows those
commits at the same scroll position immediately and refreshes the loaded range in the background.
Switching back to the welcome page clears the remembered history and scroll position. The switch
icon beside the workspace name returns to the welcome page. An icon-only refresh button sits beside
the switch and reloads the current refs and commits.

The history view lists commits from every local branch, remote branch, tag, and `HEAD` (including a
detached `HEAD`), ordered by commit date with every parent after its children. Each commit has a
badge for every local branch, remote branch, and tag that points at it; annotated tags attach to
the commit they peel to, and symbolic refs such as `origin/HEAD` are skipped. Selecting a commit
expands its full message, full hash, author name and email, author date, committer name, commit
date, and any parents. A repository with no commits shows a **No commits yet** empty state. This is
a read-only view: it cannot check out, commit, push, fetch, reset, merge, tag, or change repository
configuration.

Each commit occupies one compact line: the subject and its ref chips sit together on the left, and
the eight-character short hash, author, and localized 24-hour author date sit on the right. Only the
checked-out commit's subject is bold; every other subject uses normal weight. A long subject is
truncated with an ellipsis while collapsed (hover it for the full text); expanding the commit shows
the whole subject and marks the row with an active background color. As the panel narrows, the
author hides first, then the date, and finally the remaining hash, so the subject and refs keep
their space.

Beside the commits, a graph rail connects each commit to its parents. Colored lanes separate
concurrent lines of history; lanes converge at a shared commit, each additional parent of a merge
opens a lane, and a commit with no loaded child starts a new lane. The checked-out commit has an
outlined vertex, and expanding a commit leaves its lane running beside the details. The rail uses
colors chosen for both DSH themes, takes only the width its lanes need, and follows the list when
rows wrap or the window resizes. When more commits are loaded, the graph is redrawn for the larger
set so lanes that were open at the bottom continue into the next page. A graph with very many
concurrent lanes fades past its 176px limit; every commit stays listed at full width to the right
of the rail.

The initial load shows 300 commits by default. When the end marker beneath the loaded commits
enters view — by scrolling to the last loaded commit, or because the current page does not fill the
view — the next page loads automatically using the **Load more** count (300 by default). If those
commits still do not fill the view, loading continues until they do or no commits remain. Both
counts can be set independently. If loading the next page fails, the end of the list shows the
error with a **Retry** button, and automatic loading pauses until you retry or refresh the history.
If refs move between pages and the loaded list no longer agrees with the known total, Git History
refreshes the loaded range automatically instead of keeping an inconsistent list.

Git History never fetches remotes itself. When you or an agent fetch them with a Git client, press
the refresh button beside the switch button in the panel header to re-read the repository's current
refs and commits. Refresh, including the background refresh when you return to a workspace, re-reads
fresh history until it again covers the number of commits already loaded, or the history ends; the
list and scroll position stay in place while it runs. If a refresh fails, the existing list stays
visible with a notice above it, and you can press refresh again. Refresh does not run Git fetch.

## Usage

Open **Git History** from the left sidebar. On a fresh app start the welcome page lists the
workspaces that are Git repositories. Choosing one opens its commit history. The header's
workspace label shows the loaded commits against the repository's total, for example `26 / 38`,
and its icon-only switch button returns to the welcome page to choose another workspace. The
icon-only refresh button beside the switch reloads the current refs and commits.

Returning to Git History — for example after visiting another sidebar entry — restores the view you
last had. If that is the welcome page, the workspaces you last saw appear immediately while the
list refreshes in the background. If a workspace is selected, the commits you had loaded appear
immediately at the same scroll position while that refresh runs in the background; the refresh
button spins until the fresh history arrives.

Fetch remotes with your own Git client or agent when needed, then press the refresh button
beside the switch button in the Git History header to reload the current refs and commits.

Change the settings in **Settings → Plugins → Git History**:

- **Initial load** (1–5000, default 300) is how many commits a history view loads when it opens.
- **Load more** (1–5000, default 300) is how many additional commits load each time you scroll to
  the last loaded commit.

The counts save automatically when you leave a field or press Enter; there is no Save button. Both
fields need a whole number from 1 to 5000 before either count saves, and an invalid field shows an
inline error until corrected. After a changed count saves, a check icon appears beside that field
for three seconds. The check, arrow-left-right, refresh-cw, and loader-circle icons are from
Lucide; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for attribution and license details.

The settings are stored in `$DSH_HOME/storages/dsh-plugin-git-history/config.json` (normally
`~/.dsh/storages/...`) and persist across app restarts. Changing the initial load count replaces an
open Git History view's loaded history with a fresh first page; changing the Load more count applies
to the next automatically loaded page. A `pageSize` saved before the counts were split carries over
to both until the next save. The chosen workspace or welcome page, the workspace list, and the
selected workspace's loaded history and scroll position are kept only in page memory for the app
session and are not restored after an app restart. The history and scroll position are cleared
whenever no workspace is selected.

Reading the history runs `git for-each-ref`, `git rev-parse`, `git log`, and — on the first page —
`git rev-list --count` on the host. The plugin runs no Git command that changes the repository: no
fetch, no branch, tag, or configuration changes.

## Limitations

- Requires Git installed and on the host's `PATH`, and DSH's subprocess service.
- Each host Git command has a 30-second deadline and a 32 MiB stdout limit. A very large or slow
  repository can hit one of these limits and show a Git error.
- Read-only: there are no branch, commit, push, fetch, reset, merge, tag, or configuration actions,
  and no issue or pull-request features.
- Git History does not fetch remotes. After fetching outside the plugin, press the refresh button
  (or reopen the workspace) to see the new refs and commits.
- Commit details show the message and metadata, not diffs or changed files.
- The graph is drawn from the loaded commits. A parent that is not loaded yet ends in an open lane
  at the bottom of the list until scrolling to the end loads the next page.
- The log has no text search or per-ref filter. Refs appear only as badges on the commits they point
  at, and a commit row clips badges that do not fit on its one-line chip strip.
- A workspace counts when Git reports it is inside a work tree. Bare repositories and directories
  that are not in a Git work tree are skipped.
- If another process changes refs between pages, one automatic load-more request can overlap or skip
  relative to a fresh log. When the loaded count and known total disagree, Git History refreshes
  the loaded range automatically; you can also press refresh or reopen the workspace.
- The workspace list, selected workspace, loaded history, and scroll position are remembered in
  memory only, so reloading the app starts again on the welcome page, with an empty workspace list
  until the Host answers.

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check                                    # validate plugins and verify lib/client.js
pnpm typecheck                                # typecheck plugins that define it
pnpm format                                   # write Prettier formatting
pnpm --filter dsh-plugin-git-history build    # rebuild lib/client.js from src/client.tsx
pnpm --filter dsh-plugin-git-history check:build  # fail when lib/client.js is stale
pnpm test                                     # run the plugin tests
```

`lib/client.js` is generated from `src/client.tsx`; edit the TSX and rebuild rather than editing
the served file by hand. The generated file is tracked so installing from the Git URL needs no
build step. The root `pnpm check` runs this plugin's `check:build`, and `pnpm typecheck` runs its
TypeScript check, so a source edit without a matching rebuild fails the check. The browser
stylesheet lives in `src/client.css`; the build embeds it in `lib/client.js`.

Then install it once per profile: **Plugins > Add plugin** and give the absolute path of this
directory, or let an agent call `plugin_manager` `install_bundle` with that path.

Browser changes are picked up by the running page once the build rewrites `lib/client.js`. Host
changes need the plugin to restart: restart the app, or configure the profile's `hmr` row (see the
repo's [plugin development notes](../../docs/references/plugin-development-notes.md)).

### Demo preview

The `demo/` folder renders the plugin's real `GitHistoryView` component and stylesheet against
deterministic fixture histories in headless Chrome. It is a development surface for checking the
graph rail, theme colours, compact commit rows, expanding details, and automatic loading of the
next page without opening DSH. Nothing in `demo/` is part of the installed plugin package.

From the repository root:

```sh
pnpm install
pnpm --filter dsh-plugin-git-history demo:build
pnpm --filter dsh-plugin-git-history demo:capture
```

The build script writes fixtures to `demo/data/fixtures.json` and compiles the entry to
`demo/dist/bundle.js` and `demo/dist/bundle.css`. The capture script then launches headless Chrome
through the DevTools protocol, exercises the history view, saves screenshots to `demo/shots/`, and
writes the measured checks to `demo/data/metrics.json`. It needs a Chromium-based browser. Set
`CHROME_PATH` when it is not in a standard location:

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

`demo:build` alone is enough to inspect the page yourself. Open `demo/index.html` with
`?fixture=branchy` and optionally `&theme=dark`. The available fixtures are:

- `branchy` — merges, parallel lanes, refs and tags, and two pages of commits.
- `linear` — a long single-lane history across three pages.
- `wide` — twenty concurrent lanes, beyond the 176px rail cap.

The fixture generator, screenshot script, and harness stylesheet are tracked in `demo/`; its
generated `data/`, `dist/`, and `shots/` folders are ignored. Screenshot scenarios cover light and
dark themes, 1280px, 760px, and 420px widths, an expanded commit, and scrolling to load the next
page.

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
