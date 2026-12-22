# GitHub

Read issues and pull requests in dsh. Use **Needs me** to find assignments and review requests.

## Install

Install the GitHub CLI (`gh`) on the machine running dsh and sign in there. If you already
use `gh`, check that the account can read the repositories you want.

```sh
gh auth login --hostname github.com
```

Use the default branch until the first tagged release.

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/github"
```

On Desktop, paste the source inside the quotes into **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/github`.

## What it does

The **GitHub** sidebar shows a repository's issues and pull requests, with descriptions,
comments, labels, assignees and pull request details. **Open on GitHub** takes you to the
original item to reply, review or merge.

## Usage

1. Open **GitHub → Add repository**. Enter `owner/name`, a GitHub URL or an SSH repository
   address, then choose **Add**. If the panel reports a sign-in problem, sign in on the host
   and reopen it.
2. Select a repository. Filter by state or item type, or search loaded items by title, number
   or author. **Needs me** includes direct assignments and direct review requests.
3. Select an item to read it. In a narrow window, use **Back to the list** to return.
4. Use **Refresh** for new results or **Switch repository** to manage the saved list.
   **Remove** only removes the entry from that list.

The repository list survives restarts. The panel remembers the chosen repository or welcome
page until you reload the page or restart the app. There is no background polling.

## Limitations

- One host `gh` sign-in serves up to 20 repositories on `github.com`. dsh needs its subprocess
  service. For a fine-grained credential, grant read access to Issues, Pull requests and
  Metadata on the selected repositories. The plugin has no token field.
- The list covers the 100 most recently updated items per repository and state. Details show
  the first 100 comments. Open GitHub for older entries, review threads, diffs and CI checks.
- **Needs me** excludes team review requests and failing checks. The panel is read-only.

## Development

See [host requests and panel state](docs/requests.md) and [icon credits](THIRD_PARTY_NOTICES.md).
Run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/github build
pnpm --filter @dshai/github typecheck
pnpm --filter @dshai/github test
```

## Changelog

[GitHub release history](CHANGELOG.md)
