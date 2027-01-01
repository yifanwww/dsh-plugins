# GitHub

Read issues and pull requests in dsh, with separate **Issues** and **Pull requests** views.

## Install

Install the GitHub CLI (`gh`) on the machine running dsh and sign in there. If you already
use `gh`, check that the account can read the repositories you want.

```sh
gh auth login --hostname github.com
```

Install from the npm registry in a CLI-managed profile.

```sh
dsh plugin add @dshai/github
```

On Desktop, enter `@dshai/github` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/github`.

## What it does

The **GitHub** sidebar shows a repository's issues and pull requests in separate **Issues** and
**Pull requests** views, with descriptions, comments, labels, assignees and pull request details.
**Open on GitHub** takes you to the original item to reply, review or merge.

## Usage

1. Open **GitHub → Add repository**. Enter `owner/name`, a GitHub URL or an SSH repository
   address, then choose **Add**. If the panel reports a sign-in problem, sign in on the host
   and reopen it.
2. Select a repository, then choose **Issues** or **Pull requests**. Filter by state or search
   loaded items by title, number or author.
3. Select an item to read it. In a narrow window, use **Back to the list** to return.
4. Use **Refresh** for new results or **Switch repository** to manage the saved list.
   **Remove** only removes the entry from that list.

The repository list survives restarts. The panel remembers the chosen repository or welcome
page across page reloads and plugin page updates until you disable GitHub or restart dsh.
There is no background polling.

## Limitations

- One host `gh` sign-in serves up to 20 repositories on `github.com`. dsh needs its subprocess
  service. For a fine-grained credential, grant read access to Issues, Pull requests and
  Metadata on the selected repositories. The plugin has no token field.
- The list covers the 100 most recently updated items per repository and state. Details show
  the first 100 comments. Open GitHub for older entries, review threads, diffs and CI checks.
- The panel is read-only.

## Development

See [host requests and panel state](docs/requests.md) and [icon credits](THIRD_PARTY_NOTICES.md).
Run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/github build
pnpm --filter @dshai/github lint
pnpm --filter @dshai/github typecheck
pnpm --filter @dshai/github test
```

## Changelog

[GitHub release history](CHANGELOG.md)
