# Git History

## Added

- Click a parent hash in a commit's details to jump to that parent and expand it.
  Git History loads older commits automatically if needed.
- Git History refreshes the commits you've loaded when you switch back to dsh, so you can
  see changes after a fetch or commit in your terminal.

## Changed

- A local branch and its matching remote branch on the same commit now share one label, such
  as `main | origin`, with a vertical divider between them.
- Expanded details now show the full parent hashes just below **Commit** and list the
  committer separately. Matching author and committer dates appear once under **Date**.
- Install from npm with `dsh plugin add @dshai/git-history`. On Desktop, enter
  `@dshai/git-history` in **Plugins → Add plugin**.
- If you installed `dsh-plugin-git-history` from GitHub, switch to the npm package for
  future updates. GitHub source installs are no longer supported.
- Icons in workspace rows, the welcome page and the settings card now match the rest of dsh.

## Fixed

- Commits with more tags or other references than fit in the summary now show a `+N` counter.
  Expand the commit to see every reference.
