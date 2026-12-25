# How dsh plugins run

Each directory in [plugins/](plugins/) is an independently installable bundle. DeepSeek Harness
(dsh) owns the profile, the Node.js host and the Web or Desktop page. The workspace supplies the
packages and their build tools. No workspace process needs to run alongside dsh.

```mermaid
flowchart TB
    profile["Profile selects bundles"] --> patch["Cordis patch layers"]
    patch --> row["Enabled Loader row"]
    row --> host["Host entry · lib/host/index.js"]
    row -->|dsh.client + ./client| loader["dsh client module loader"]
    loader --> client["Browser module · lib/client.js"]
    client -->|registers| slots["Page slots and effects"]
    client -->|requests| routes["Authenticated Fetch routes"]
    host -->|registers| routes
    host --> services["dsh services and plugin storage"]
```

The host entry is required here. The browser module and Fetch routes are optional. A plugin that
only affects the page still needs an enabled row, as the
[Composer focus Host](plugins/composer-focus/src/host/index.ts) illustrates.

## From package to running code

1. The profile selects packages in `dsh.profile.bundles`. An npm install uses the published
   tarball, which contains the built runtime files. An absolute directory install links the
   checkout after its files have been built locally. Source installs from GitHub are not supported
   because generated runtime files are not committed. Private helper packages under `packages/*`
   are not installed from npm: consuming plugins bundle them into their own runtime files.
2. Each [manifest](templates/plugin/package.json) points `dsh.bundle.patch` at a
   [patch](templates/plugin/cordis.patch.yml) that inserts the plugin by package name. Later layers
   take precedence, with the user's patch last. Replacing a row's `config` replaces the whole value.
3. The Loader resolves the package's `.` export and applies it in the host context. Host code
   registers services, providers or request handlers. Effects can return cleanup functions for
   when their scope ends.
4. For active rows with `dsh.client.platform` set to `web`, dsh serves the `./client` export to the
   page. The classic script registers a factory under the package name. Its client `apply` receives
   a separate context with browser services. The [build conventions](docs/conventions.md#browser-build)
   explain how TSX and CSS become this single script.

## Shared helper packages

Shared code lives under `packages/*` only after a second plugin needs the same implementation.
These packages are private, source-only, and never published. A consuming plugin lists one only in
`devDependencies` as `workspace:*`. The client and host bundlers inline runtime helpers into that
plugin's generated output; test-only helpers are imported only by tests and test configuration.

[host-http](packages/host-http/README.md) holds stateless Fetch-route plumbing shared by GitHub
and Git History: JSON responses, guarded handlers, request parsing, optional subprocess lookup, and
bounded concurrency. [host-storage](packages/host-storage/README.md) holds the settings-file
mechanics shared by GitHub, Git History, and OS Notifications: `$DSH_HOME/storages/<namespace>`
resolution, lenient JSON reads, and atomic writes. Plugin error classes, status mapping, settings
schemas and validation, legacy fallbacks, and route logic remain local.

[settings](packages/settings/README.md) holds the settings UI shared by Git History and OS
Notifications: the collapsible card shell, the row with its title, description and right-hand
control, and the error row with an optional Retry action. The package owns the heading fold,
accessible expanded state, hidden body and the styles for them. Each plugin keeps its own controls,
translations and save behavior, and the package's stylesheets are bundled into that plugin's
client script.

Code whose module identity or state must be shared is not a bundling candidate; it belongs in a DSH
service or a declared runtime dependency.

[test-support](packages/test-support/README.md) holds test-only helpers shared by the plugins:
Vitest assertions that preserve narrowing, package-name parsing for metadata tests and the
UI-primitives stand-in for browser tests. It is never bundled into plugin runtime output.

## Who owns state

| State                                                    | Owner                                                                | Lifetime                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| Installed packages, enabled rows and overrides           | dsh profile and Plugin Manager                                       | Across profile restarts                            |
| Workspace paths and session status                       | dsh workspace registry and client session services                   | Read through dsh at runtime                        |
| Plugin preferences and GitHub repository list            | Each plugin's host owns `$DSH_HOME/storages/<namespace>/config.json` | Across restarts, shared by clients using that home |
| Selected panel views, loaded commits and scroll position | Browser module memory                                                | Can survive a panel remount, lost on page reload   |
| Settings page visibility                                 | Browser `pluginSettings` service                                     | While at least one contributor holds a claim       |

Storage namespaces stay stable across npm package renames. For example,
[`@dshai/github`](plugins/github/docs/requests.md#route-contract) uses `dsh-plugin-github`.

The browser and host never import one another. Put code both need in `src/shared/`, which
must run independently of either side. For example, when someone selects a workspace,
[Git History](plugins/git-history/docs/history.md) sends its ID to a host route. The host resolves
the path through dsh, runs Git through the subprocess service and returns a page of commits. The
browser computes the graph. The checkout remains the source of truth for Git history.

## Choosing a plugin boundary

| Need                                      | Implementation to follow                                                                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Supply a skill without a browser module   | [Skill creator](plugins/skill-creator/src/host/index.ts) registers a provider and reads its bundled instructions on demand.                   |
| React to a key without changing the draft | [Composer focus](plugins/composer-focus/src/client/index.tsx) scopes a window listener to the plugin and focuses the current session's input. |
| Read external data on the host            | [GitHub](plugins/github/docs/requests.md) uses the host's CLI sign-in. The page renders results and owns filters.                             |
| Observe sessions and persist preferences  | [OS Notifications](plugins/os-notify/docs/notifications.md) observes client state and saves preferences through the host.                     |
| Offer settings to another plugin          | [Plugin settings](plugins/settings-plugins/docs/cards.md) exposes a service and child slot. Contributors own their cards and storage.         |

The settings integration is optional at runtime. The two contributors can run independently of
the page provider. Shared build tooling lives in [scripts/](scripts/). Introduce a private shared
package only when multiple plugins actually need the same implementation; bundle it into each
consumer as described above.

See also [local development](docs/development.md), [reliability](docs/reliability.md) and
[the dsh loading reference](docs/references/plugin-development-notes.md).
