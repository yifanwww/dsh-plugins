# dsh-plugin-github

Read issues and pull requests from selected GitHub repositories inside DSH. Adds a **GitHub** entry
to the left sidebar and a read-only view of those repositories, with a **Needs me** filter for
items assigned to you or awaiting your review. GitHub requests run through the GitHub CLI (`gh`)
signed in on the host.

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/github"
```

Remove it with `dsh plugin remove dsh-plugin-github`, or from the app's **Plugins** page.

## What it does

The **GitHub** sidebar entry opens a welcome page on each fresh app start. It has a GitHub welcome
header, the stored repositories as cards, an **Add repository** button, and an icon-only
**Remove** button beside each repository. Choosing a repository opens its item list and detail
view. The chosen repository and the welcome page are remembered for the rest of the app session,
so returning to the GitHub page restores whichever you viewed last; the switch icon beside the
repository name opens the welcome page again, and the refresh icon beside the switch reloads the
repository's issues and pull requests.

The item list shows the first 100 issues and pull requests of the selected repository in the
chosen state, rendered Markdown descriptions, the first 100 comments, labels, assignees, and pull
request branch and size facts. **Needs me** narrows the list to items assigned to the signed-in
user or whose review was requested directly from that user. Selecting an item shows it beside the
list; on narrow windows the detail replaces the list and a back button returns.

This first version is **read-only**: commenting, closing, labeling, assigning, reviewing, and
merging are not included. Every item has an **Open on GitHub** link for those actions.

The plugin and sidebar icons use the GitHub mark from GitHub Octicons, recolored for the plugin
palette, and the repository remove, switch, and refresh buttons use Lucide's trash,
arrow-left-right, refresh-cw, and loader-circle icons; see
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for attribution and license details.

## Usage

Sign in to the GitHub CLI on the host once:

```sh
gh auth login --hostname github.com
```

The Host runs `gh` through DSH's subprocess service and uses the CLI's own stored sign-in. The
plugin never accepts or stores a GitHub token, and `GH_TOKEN` or `GITHUB_TOKEN` in the Host
environment is not forwarded to the child.

Open **GitHub** from the left sidebar. On a fresh app start the welcome page lists the stored
repositories. **Add repository** opens a one-field form that accepts an `owner/name` entry, a
GitHub repository URL, or an SSH form; only `github.com` is supported, and up to 20 repositories
can be stored. Each stored repository has an icon-only **Remove** button. Choosing a repository
opens its issues and pull requests.

When `gh` needs attention — not signed in, missing, or unable to start — the welcome page shows
the reason. When `gh` is not signed in, it also shows the sign-in command to run on the host.

The repository list is saved in `$DSH_HOME/storages/dsh-plugin-github/config.json` (normally
`~/.dsh/storages/...`). The current view is kept only in page memory for the app session: returning
to the GitHub page restores the chosen repository or the welcome page, whichever you viewed last,
and restarting the app returns to the welcome page. The icon-only switch button beside the
repository name returns to the welcome page to choose another repository or manage the stored
list. The icon-only refresh button beside the switch reloads the current repository's items.

GitHub data requests run `gh api` on the host; the sign-in check uses `gh auth status`. A
fine-grained token signed in to `gh` needs read-only Issues and Pull requests access, plus GitHub's
mandatory Metadata read (for example, one repository can be selected). The Host fetches the list
when a repository opens, when the state filter changes, and when you click the refresh button
beside the switch button; it does not poll in the background.

## Limitations

- Requires the GitHub CLI (`gh`) installed and signed in on the host, and DSH's subprocess service.
- Only `github.com`; GitHub Enterprise hosts are not recognized.
- Read-only: no comment, label, assignee, review, merge, or other write action.
- The chosen repository and last view (a repository or the welcome page) are not restored after an
  app restart; the welcome page is shown again.
- One `gh` sign-in covers every configured repository. Fine-grained tokens restricted to certain
  repositories work as long as every listed repository is granted (at most 20 repositories).
- The list is the 100 most recently updated issues and pull requests per repository and state;
  comments are the first 100. There is no older-page navigation.
- **Needs me** counts direct assignment and direct review requests. Team review requests, "changes
  requested" on your own pull requests, and failing check status are not part of it.
- CI checks, diffs, and review threads are not shown. **Open on GitHub** is the path to them.

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check                                  # validate plugins and verify lib/client.js
pnpm typecheck                              # typecheck plugins that define it
pnpm format                                 # write Prettier formatting
pnpm --filter dsh-plugin-github typecheck   # TypeScript check for src/client.tsx
pnpm --filter dsh-plugin-github check:build  # fail when lib/client.js is stale
pnpm --filter dsh-plugin-github build       # rebuild lib/client.js from src/client.tsx
pnpm test                                   # run the plugin tests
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
repo's `docs/references/plugin-development-notes.md`).

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
