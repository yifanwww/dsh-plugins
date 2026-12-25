# GitHub

## Added

- Open **GitHub** in the sidebar to read issues and pull requests. Choose **Add repository**
  and enter `owner/name`, a GitHub URL or an SSH address. Your list survives restarts.
- Use **Needs me** to find items assigned to you and pull requests awaiting your review.
  Search loaded items by title, number or author.
- Read formatted descriptions and comments, check labels and assignees, and see the branches
  and size of a pull request. Choose **Open on GitHub** to reply, review or merge.

## Changed

- Sign in on the machine running dsh with `gh auth login --hostname github.com`.
  The panel now uses your GitHub CLI account and no longer accepts pasted tokens or reads
  `GH_TOKEN` or `GITHUB_TOKEN`.
- Use **Switch repository** to return to the welcome page, where you can add or remove
  repositories. The **Refresh** icon beside it spins while new results load.
- Install from npm with `dsh plugin add @dshai/github`. On Desktop, enter
  `@dshai/github` in **Plugins → Add plugin**.
- If you installed `dsh-plugin-github` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported.
- Icons in repository rows and on the welcome page now match the rest of dsh.

## Fixed

- Returning to the panel now keeps the welcome page open if you left it there.
- Hover highlights are visible in the light theme. Selected items and active filters are
  easier to spot in both themes.
