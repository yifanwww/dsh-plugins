# GitHub requests and panel state

[The GitHub panel](../README.md) uses the host's GitHub CLI sign-in. The configured repository
list is the only setting it stores on disk; its current view lives in Host activation memory.
Actions that change GitHub content happen on GitHub.

## Route contract

Keep [host routes](../src/host/index.ts) and [client paths](../src/client/constants.ts) aligned under
`/api/dshai/github/`. The page uses document-relative paths to preserve a deployment prefix.

| Request                    | Inputs and result                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET state`                | Read stored repositories and probe `gh auth status --hostname github.com`. Return readiness, missing CLI, unavailable service or sign-in instructions.                     |
| `POST settings`            | Parse `repositories`, normalize names, deduplicate case-insensitively and reject invalid entries or more than 20 unique names. Save the full list and probe sign-in again. |
| `GET items`                | Accept `open` (default), `closed` or `all`. The panel sends a configured `repo`. Omitting it reads all configured repos. Return summaries, errors and warnings.            |
| `GET detail`               | Require a configured repository and positive item number. Load the issue, then comments and applicable pull request metadata.                                              |
| `GET view` and `POST view` | Read or validate and replace the remembered repository and welcome-page flag. Invalid values return `invalid-request`.                                                     |

`$DSH_HOME/storages/@dshai-github/config.json` contains the repository list. An unreadable
or malformed file yields an empty list. Writes use a temporary sibling and rename.
[The shared view validator](../src/shared/view-memory.ts) normalizes the chosen repository and
welcome-page flag; the [Host route registration](../src/host/index.ts) keeps that view in memory
for one plugin activation. [Client view sync](../src/client/view-sync.ts) loads it when a fresh
browser module mounts and saves each change. A page reload or client module replacement restores
the same view; disabling the plugin, reloading it on the Host or restarting dsh returns to the
welcome page. A repository removed from the stored list falls back to the welcome page. A failed
view read or save leaves module memory working.

## Reading GitHub

[github.ts](../src/host/github.ts) resolves `gh` through the dsh subprocess service. The runner
passes argument arrays and noninteractive environment options. It sets a 30-second deadline and
an 8 MiB stdout limit per invocation. Keep credentials out of plugin settings and browser inputs.

The issue list includes pull requests. Join pull metadata by number for draft and merged details.
A failed pull lookup leaves the issues useful but can hide draft or merged details. Preserve the
warning so users can tell when that metadata is incomplete. The items response contains both
issues and pull requests; the panel's **Issues** and **Pull requests** views filter the loaded
summaries by kind without another request. A repository failure can yield partial results
alongside warnings. Authentication, rate limits and other
[fatal read errors](../src/host/github.ts) stop the list read. A failed comment or pull lookup in
the detail view leaves the issue readable.

## Rendering and stale responses

[The panel](../src/client/github-panel.tsx) keeps separate request counters for state, list and detail.
A list and an open detail can refresh together. Starting one must not discard the other's reply.
Switching repository or state invalidates older list requests and clears selection. Switching
between the **Issues** and **Pull requests** views filters the loaded results and clears the open
detail. To check this ordering, delay the first repository's reply until the second list appears.
The second list should remain visible even if the delayed request fails. The state and text
filters also operate on loaded results.
Check narrow layouts for focus moving to the detail heading and back to the selected row.

GitHub supplies rendered descriptions and comments. [RichText](../src/client/ui.tsx) passes HTML
through [sanitizeGitHubHtml](../src/client/format.ts) before inserting it. The filter removes blocked
elements, limits attributes and restricts resolved links and image sources to HTTP(S). It can
still display remote images. Plain text is the fallback when cleaned HTML is unavailable.

See also [host fixtures](../src/host/__tests__/helpers.ts),
[Host route tests](../src/host/__tests__/host.test.ts),
[GitHub unit tests](../src/host/__tests__/github.test.ts),
[client registration](../src/client/__tests__/client-behavior.node.test.ts),
[view memory tests](../src/client/__tests__/view-memory.node.test.ts),
[Host view memory tests](../src/client/__tests__/host-view-memory.jsdom.test.tsx) and
[shared view tests](../src/shared/__tests__/view-memory.test.ts). For a
[live check](../../../docs/testing.md#live-check) use a repository the host account can already
read. Verify the list, one item and a return to the list without changing the remote repository.
