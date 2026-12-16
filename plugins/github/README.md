# dsh-plugin-github

Read issues and pull requests from selected GitHub repositories inside DSH. Adds a **GitHub** entry
to the left sidebar and a read-only view of those repositories, with a **Needs me** filter for
items assigned to you or awaiting your review.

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

Open **GitHub** from the left sidebar. The first-run form asks for:

- **Fine-grained token** — optional when a usable token already exists, as described below. A pasted
  token needs repository access to the repositories you want to read, plus **Issues: Read-only** and
  **Pull requests: Read-only**. GitHub adds Metadata access automatically. No Contents, Checks,
  Actions, or Workflows permission is needed. A classic read token also works.
- **Repositories** — `owner/name` entries, one per line or comma-separated. GitHub repository URLs
  and SSH forms are accepted; only `github.com` is supported.

The token is stored as the DSH credential record `github/token` through the Host's credential
store. It never reaches the browser and is never written to the plugin's settings file.
The Host resolves a token in this order: the stored DSH record, `GITHUB_TOKEN`, `GH_TOKEN`, then
the signed-in GitHub CLI's github.com token from `gh auth token`. The panel says which source it is
using. If the profile has no credential store, the environment and `gh` sources still work; the
token field in the form is disabled, and the form only saves repositories.

The repository list is saved in `$DSH_HOME/storages/dsh-plugin-github/config.json` (normally
`~/.dsh/storages/...`), separate from the token. The **Settings** button reopens the same form from
the panel.

The Host reads GitHub's REST API directly. It runs `gh` only to read the CLI's stored token, never
for its API calls, checks, or GraphQL queries; a fine-grained token signed in to `gh` therefore
needs only Issues and Pull requests read access (for example, one repository can be selected). It
fetches the list when the panel opens, when the state filter changes or after settings change, and
when you click **Refresh**; it does not poll in the background.

## Limitations

- Only `github.com`; GitHub Enterprise hosts are not recognized.
- Read-only: no comment, label, assignee, review, merge, or other write action.
- One token covers every configured repository. Fine-grained tokens restricted to certain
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
TypeScript check, so a source edit without a matching rebuild fails the check.

Then install it once per profile: **Plugins > Add plugin** and give the absolute path of this
directory, or let an agent call `plugin_manager` `install_bundle` with that path.

Browser changes are picked up by the running page once the build rewrites `lib/client.js`. Host
changes need the plugin to restart: restart the app, or configure the profile's `hmr` row (see the
repo's `docs/references/plugin-development-notes.md`).

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
