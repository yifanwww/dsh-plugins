# How dsh plugins run

Each directory in [plugins/](plugins/) is an independently installable bundle. DeepSeek Harness
(dsh) owns the profile, the Node.js host and the Web or Desktop page. The workspace supplies the
packages and their build tools. No workspace process needs to run alongside dsh.

A user can install one plugin, disable another and keep using the first. This shapes both how
we share code and where state lives. Start with [choosing a plugin boundary](#choosing-a-plugin-boundary)
for examples, or [shared helpers](#shared-helper-packages) for code used by several plugins.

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
   because generated runtime files are not committed. A link exposes the whole checkout directory
   for that package. The [published file list](docs/conventions.md#package-layout) determines
   which assets the installed copy can read.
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

Keep a helper local until a second plugin needs the same implementation. Each consumer bundles
its own copy so a user can install or upgrade it without installing a private workspace package.
Those copies cannot coordinate state across plugins. If two plugins must see the same object,
use a dsh service or a runtime dependency that provides the required identity. See the
[dependency rules](docs/conventions.md#dependencies) for manifest and bundling details.

[host](packages/host/README.md) holds stateless Host plumbing in two subpaths. `./http` supplies
Fetch-route JSON responses, guarded handlers, request parsing, optional subprocess lookup, and
bounded concurrency for GitHub and Git History. `./storage` supplies
`$DSH_HOME/storages/<namespace>` resolution, lenient JSON reads, and atomic writes for GitHub,
Git History, OS Notifications, and Mermaid. Plugin error classes, status mapping, settings schemas
and validation, legacy fallbacks, and route logic remain local.

[settings](packages/settings/README.md) holds browser settings UI shared by Git History and OS
Notifications: the collapsible card shell, the row with its title, description and right-hand
control, and the error row with an optional Retry action. Both plugins use the rows and error row
inside the settings form on their own page under **Plugins**; the card shell serves cards
contributed to **Settings → Plugins**. Each plugin keeps its own controls, translations and save
behavior, and the package's stylesheets are bundled into that plugin's client script.

[icons](packages/icons/README.md) holds the custom monochrome client glyphs used by GitHub, Git
History and Mermaid: plugin and item marks plus custom diagram controls. Standard navigation and
action glyphs come from DSH's shared UI primitives. The components inherit `currentColor` and are
bundled into each consumer's client script. Plugin Manager `icon.svg` artwork stays local to each
plugin, as do rendered diagrams and commit graphs.

[test-support](packages/test-support/README.md) holds test-only helpers shared by the plugins:
Vitest assertions that preserve narrowing, package-name parsing for metadata tests and the
UI-primitives stand-in for browser tests. Keep it out of runtime imports. This boundary
[currently depends on review](docs/tech-debt.md#private-helpers-in-runtime-code).

## Who owns state

| State                                                    | Owner                                                                                    | Lifetime                                                                                                |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Installed packages, enabled rows and overrides           | dsh profile and Plugin Manager                                                           | Across profile restarts                                                                                 |
| Workspace paths and session status                       | dsh workspace registry and client session services                                       | Read through dsh at runtime                                                                             |
| Plugin preferences and GitHub repository list            | Each plugin's host owns `$DSH_HOME/storages/<namespace>/config.json`                     | Across restarts, shared by clients using that home                                                      |
| Selected panel views, loaded commits and scroll position | Each plugin's Host activation keeps the view in memory; browser module memory mirrors it | Survives page reloads and client module replacement; lost on plugin disable, Host reload or app restart |
| Find query, matches and current match                    | Find browser controller                                                                  | In page memory; closing clears highlights                                                               |
| Plugin settings page visibility                          | Browser `pluginSettings` service                                                         | While at least one contributor holds a claim                                                            |

Storage namespaces stay stable across npm package renames. For example,
[`@dshai/github`](plugins/github/docs/requests.md#route-contract) uses `@dshai-github`.

The browser and Host never import one another. Put portable logic they both need in
`src/shared/`. A shared type describes the expected data. The receiving side still has to
check the values that determine what it will read or change.

### Following a workspace selection

1. The [Git History view](plugins/git-history/src/client/history-view.tsx) sends a workspace ID
   and offset to the authenticated commits route. The browser keeps selection, loaded commits
   and scroll position in module memory and [syncs that view](plugins/git-history/docs/history.md#refresh-and-memory)
   with the Host activation, so a page reload or client module replacement restores it.
2. The [Host](plugins/git-history/src/host/index.ts) resolves the ID against the current dsh
   registry, checks the offset and probes the work tree. A remembered selection can outlive
   a workspace registration, so a path cached by the page cannot authorize a Git read.
3. The [Git runner](plugins/git-history/src/host/git.ts) returns commits in child-before-parent
   order. The page can draw a partial graph and extend it as more parents arrive. The checkout
   can change between reads. The [refresh guide](plugins/git-history/docs/history.md#refresh-and-memory)
   explains which changes the page detects and where it can miss one.

### Sharing a settings page

OS Notifications and Git History register their settings forms through dsh's
`plugins.bundle.config` slot, keyed by their bundle package names, so their settings live on their
own pages under **Plugins** without another plugin. [Plugin settings](plugins/settings-plugins/docs/cards.md)
still provides a shared **Settings → Plugins** page for cards from several plugins: a contributor
claims the page through the `pluginSettings` service, and the page declares the
`settings.plugins.card` slot for the cards. The
[page provider](plugins/settings-plugins/docs/cards.md#lifetime-and-diagnosis) counts claims so
disabling one contributor leaves the page available to the others. The providers never own a
plugin's preferences.

## Choosing a plugin boundary

| Need                                             | Implementation to follow                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supply a skill without a browser module          | [Skill creator](plugins/skill-creator/src/host/index.ts) registers a provider and reads its bundled instructions on demand.                                                                                                                                                                                                                                                                               |
| React to a key without changing the draft        | [Composer focus](plugins/composer-focus/src/client/index.tsx) focuses the current session's input and leaves insertion to the browser.                                                                                                                                                                                                                                                                    |
| Read workspace data and draw a view              | [Git History](plugins/git-history/docs/history.md) separates Host repository access and activation-scoped view memory from browser layout.                                                                                                                                                                                                                                                                |
| Read external data on the host                   | [GitHub](plugins/github/docs/requests.md) uses the host's CLI sign-in. The page renders results and owns filters.                                                                                                                                                                                                                                                                                         |
| Observe sessions and persist preferences         | [OS Notifications](plugins/os-notify/docs/notifications.md) observes client state, saves preferences through the host and asks Desktop to surface its window through `dsh://open`.                                                                                                                                                                                                                        |
| Offer settings to another plugin                 | [Plugin settings](plugins/settings-plugins/docs/cards.md) exposes a service and child slot. Contributors own their cards and storage.                                                                                                                                                                                                                                                                     |
| Put settings on a plugin's own Plugins page      | [OS Notifications](plugins/os-notify/docs/notifications.md) and [Git History](plugins/git-history/docs/history.md) register a `plugins.bundle.config` form for their bundle and keep their own store and save route.                                                                                                                                                                                      |
| Find text in a conversation or file preview      | [Find](plugins/find/docs/find-in-page.md) reads rendered Chat and built-in plain-text, Markdown and older default Code previews, owns the bar and highlights, and keeps the surface contract internal. A shared contract for terminal, other file renderers and plugin pages is still proposed; CodeMirror keeps its native Find.                                                                         |
| Go to a view or find a session from the keyboard | [Command palette](plugins/command-palette/docs/design.md) (private development) composes shortcuts, slot, layout, navigation, right-sidebar, locale, theme and session-search services. Session search, `>` modes, Go to for views/Settings, New session in the current or a chosen workspace, Change language/theme pickers, Add workspace and sidebar toggles work. Browser-only; no new Host contract. |

Keep decisions about a single interaction in its linked guide. Update this map when a change
affects how plugins depend on each other, where data lives or which side owns a capability.
Distinguish a proposed connection from an agreed plan. Describe which parts work as each
component adds support.

See also [local development](docs/development.md), [reliability](docs/reliability.md) and
[the dsh loading reference](docs/references/plugin-development-notes.md).
