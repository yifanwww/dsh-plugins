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

The **GitHub** sidebar entry opens a global panel with a repository item list and a detail view.
It shows the first 100 issues and pull requests of each configured repository in the selected
state, rendered Markdown descriptions, the first 100 comments, labels, assignees, and pull request
branch and size facts. **Needs me** narrows the list to items assigned to the signed-in user or
whose review was requested directly from that user. Selecting an item shows it beside the list; on
narrow windows the detail replaces the list and a back button returns.

This first version is **read-only**: commenting, closing, labeling, assigning, reviewing, and
merging are not included. Every item has an **Open on GitHub** link for those actions.

The plugin and sidebar icons use the GitHub mark from GitHub Octicons, recolored for the plugin
palette; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for attribution and license details.

## Usage

Sign in to the GitHub CLI on the host once:

```sh
gh auth login --hostname github.com
```

The Host runs `gh` through DSH's subprocess service and uses the CLI's own stored sign-in. The
plugin never accepts or stores a GitHub token, and `GH_TOKEN` or `GITHUB_TOKEN` in the Host
environment is not forwarded to the child.

Open **GitHub** from the left sidebar. The first-run form asks for:

- **Repositories** — `owner/name` entries, one per line or comma-separated. GitHub repository URLs
  and SSH forms are accepted; only `github.com` is supported.

The form shows whether `gh` is signed in, not signed in, missing, or cannot start. When `gh` is not
signed in, it shows the sign-in command to run on the host.

The repository list is saved in `$DSH_HOME/storages/dsh-plugin-github/config.json` (normally
`~/.dsh/storages/...`). The **Settings** button reopens the same form from the panel.

Every request runs `gh api` on the host, so a fine-grained token signed in to `gh` needs only
Issues and Pull requests read access (for example, one repository can be selected). The Host
fetches the list when the panel opens, when the state filter changes or after settings change, and
when you click **Refresh**; it does not poll in the background.

## Limitations

- Requires the GitHub CLI (`gh`) installed and signed in on the host, and DSH's subprocess service.
- Only `github.com`; GitHub Enterprise hosts are not recognized.
- Read-only: no comment, label, assignee, review, merge, or other write action.
- One `gh` sign-in covers every configured repository. Fine-grained tokens restricted to certain
  repositories work as long as every listed repository is granted (at most 20 repositories).
- The list is the 100 most recently updated issues and pull requests per repository and state;
  comments are the first 100. There is no older-page navigation.
- **Needs me** counts direct assignment and direct review requests. Team review requests, "changes
  requested" on your own pull requests, and failing check status are not part of it.
- CI checks, diffs, and review threads are not shown. **Open on GitHub** is the path to them.

## Development

The package is linked into a dsh profile, so the profile reads this working tree directly:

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
