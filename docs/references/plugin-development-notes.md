# Plugin development reference

These are historical observations from **dsh 0.2.2-rc.5** (Desktop, profile `desktop`) with
selected compatibility checks on **0.3.0-rc.1** and **0.4.0-rc.1**. `[verified]` identifies
observations from those runs, `[source]` the shipped implementation and `[docs]` the shipped
documentation. Source paths and line numbers refer to the build named beside them. `<repo>`
stands for the absolute checkout path.

Use the [development guide](../development.md) for the current workflow and
[testing guide](../testing.md) for the evidence needed on a new change.

## Finding dsh APIs

Do not guess service methods, event names, slot names, or props. Use the real sources, in order:

1. In a dsh session with the `dsh-doc` skill, load it to find package READMEs, templates and
   authoring references.
2. When `cordis_inspect` is available, omit `query` to discover providers and methods, then
   query the exact entry for its schema. A connected page also exposes live client slots.
3. On Desktop, read shipped sources inside `app.asar` through an ASAR-aware tool such as dsh's
   `read`. Native filesystem paths alone may fail. These are read-only lookup paths.

   ```
   $env:DSH_INSTALL_DIR/package.json                     # running version
   $env:DSH_INSTALL_DIR/docs/user/develop/basic/publish.md
   $env:DSH_INSTALL_DIR/docs/user/develop/basic/config.md
   $env:DSH_INSTALL_DIR/../dsh-client-ui-conversation/src/client/contract/slots.ts   # slot names
   ```

   Package sources ship under each package's `src/`; the nearest `README.md` is the API reference.

---

## 1. Installing a local directory

**[verified]** `plugin_manager` `install_bundle` with `target = <repo>/plugins/<slug>` produced:

- Profile `package.json`: a new dependency and an appended bundle, in this shape:

  ```json
  {
    "dependencies": {
      "dsh-plugin-smoke-test": "link:<repo>/plugins/smoke-test"
    },
    "dsh": {
      "profile": { "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "...", "dsh-plugin-smoke-test"] }
    }
  }
  ```

- A Windows **junction** at `<profile>/node_modules/<package>` pointing at the checkout.
- The user's `<profile>/cordis.patch.yml` left byte-identical, and the user patch layer still
  applies after every bundle layer.
- Result `application: "applied"`; the bundle then appears in the inventory with
  `availability: "profile"`, `source: "link:..."`, `enabled: true`, its locale description, and
  one row (`entryId: "include:<rowId>"`).

**[source]** The install runs `pnpm add <spec>` in the profile
(`dsh-plugin-manager/src/index.ts:1039`), and a local path must be absolute
(`src/install-spec.ts:74-78`); pnpm records it as `link:`
(`src/install-spec.ts:138-158`). Installation then calls `selectBundle(name, true)`, which is what
appends the name to `dsh.profile.bundles` (`src/index.ts:1103`).

**[docs]** `$DSH_INSTALL_DIR/docs/user/develop/basic/publish.md:85` — "pnpm links the checkout,
and `dsh` appends the bundle to `dsh.profile.bundles` because the package declares `dsh.bundle`".

Bundle order is precedence: later layers win per row, and a patch replaces a row's whole `config`
rather than merging keys (`publish.md:131-134`). A bundle re-enabled after being disabled is
appended at the end, so its precedence can change.

## 2. Removing a plugin

**[verified]** On Windows, `remove_bundle` deselected the bundle and removed the dependency
and lockfile entry. The profile manifest matched its original bytes. The junction at
`<profile>/node_modules/<package>` remained. Its target was the checkout, so recursive cleanup
could damage the source tree. Verify the inventory separately and leave profile maintenance to
the owner.

## 3. What a bundle must declare

**[docs]** A bundle is an npm package with `dsh.bundle.patch`; the patch is a YAML array applied
as one layer, and it may name several files applied in order (`publish.md:56-64`). Rows insert
plugins by package name, not by relative path, so Node resolution finds the installed code.

```json
{
  "name": "@dshai/demo",
  "version": "0.0.0",
  "type": "module",
  "exports": { ".": "./lib/host/index.js" },
  "engines": { "dsh": "^0.4.0-rc.1" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

A package **without** `dsh.bundle` still installs, but only as a dependency: it prints a warning
and contributes no layer (`publish.md:64`). That is the right shape for a shared library.

## 4. The browser half

**[source]** A web client declares `dsh.client` with `platform: "web"` and exports `./client`.
If the manifest declares a client but omits the export, the graph throws
`declares dsh.client but exports no "./client" bundle` (`dsh-client-modules/src/index.ts:906-909`).
The other supported fields are `inject` (ordering-only package dependencies), `immediately`
(boot-phase-one barrier), and `external` (exact extra module-table requests; type-only imports
create none) — `dsh-package-manifest/src/types.ts:86-100`.

The artifact is a **classic script**, not an ES module
(`dsh-client-modules/src/client/manifest.ts:348-374`):

```js
window.__ModuleLoader__.load({
  id: '<package name>', // must equal the package name
  factory(require) {
    const React = require('react'); // baseline external
    return {
      inject: ['slots'],
      apply(ctx) {
        /* register slots here */
      },
    };
  },
});
```

It is loaded with `document.createElement('script')` and no `type="module"`
(`src/client/system.ts:15-29`), `factory` runs once when the module materializes, and duplicate
registration throws. See [browser build conventions](../conventions.md#browser-build) for the shared module table
and how the bundler treats requests for other libraries.

**[verified]** A browser bundle may also `require('@deepseek-ai/dsh-client-ui-primitives')`
at runtime: the shared module table is answered by the `immediately` rows of `ui-slots`,
`ui-primitives`, and `ui-dockkit` (`dsh-client-modules/README.md`), so the plugin can render the
same `Switch`, `Button`, and icons as the shipped settings pages. Listing the package in
`dsh.client.external` lets the bundler leave the request for the module table, and naming it in
`dsh.client.inject` orders the bundle after it; the client graph ignores an `inject` name that is
not a graph row (`src/client/system.ts:433-436`).

Host-only plugins legitimately omit `dsh.client` entirely.

**[verified]** The slot used by this repo's template, `conversation.composer.dock`, is declared as
`{ kind: 'list', scope: 'session' }` (`dsh-client-ui-conversation/src/client/contract/slots.ts:315`)
and rendered by `src/client/skeleton/InputBar.tsx:598` in this build.

## 5. Reload behavior

- **Browser half** — **[source]** the client artifact is read from disk when the graph
  reconciles, and its revision is derived from `mtimeMs`/`ctimeMs`/`size`
  (`dsh-client-modules/src/index.ts:1099-1114`). `dsh-client-hmr` stat-polls every active row's
  bundle every 500 ms and republishes a changed one (`dsh-client-hmr/src/index.ts:2-8`), so
  rewriting the exported file is enough; nothing recompiles. Only the exported artifact is
  watched: a source-only edit changes nothing until something rewrites that file.
- **Host half** — **[docs]** a profile recomposition replaces plugins "whose loaded files below
  the profile directory changed on disk… [including] the targets of linked packages"
  (`dsh-hmr/README.md:49`). Recompositions follow config or bundle changes.
  For automatic reload, the existing `hmr` row must cover the checkout in its watch roots
  (default `root: []`, `dsh-hmr/README.md:27-45`). See [reload](../development.md#reload) for
  the normal workflow.
- **`package.json`** — **[source]** read when a Loader entry starts or restarts
  (`dsh-client-modules/README.md:149`), so manifest edits need a restart.

## 6. Version gating

**[source]** `engines.dsh` is evaluated with
`semver.satisfies(runtimeVersion, range, { includePrerelease: true })`
(`dsh-app-boot/src/plugin-compatibility.ts:51-53`). dsh refuses an incompatible bundle
(`publish.md:66`). When `engines.dsh` is absent, dsh checks `@deepseek-ai/dsh*` peer ranges.
The [compatibility table](../reliability.md#version-gating) shows the effect on prereleases.
On 0.4.0-rc.1 a new plugin starts at `^0.4.0-rc.1`. Existing plugins keep their oldest floor
when the code remains compatible and raise the cap to `<0.5.0`; Git History and OS Notifications
moved to `^0.4.0-rc.1` because their migrations use the workspace-environment and
associated-service-key changes. Live verification covers 0.4.0-rc.1; older floors rest on
earlier observations and the API audit, and other 0.4.x releases remain unverified.

## 7. Dependencies of a linked package

**[docs]** "A linked checkout keeps its own `node_modules`. Declare dsh packages whose instances
the plugin must share with the host under both `peerDependencies` and `devDependencies`… Keep
independently versioned third-party dependencies and stateless dsh utilities under
`dependencies`." (`publish.md:105`). Peers resolve from the running installation at the link's
lookup position (`publish.md:107`).

The shipped `dsh-repeat-tool-reminder/src/index.ts:10,52` uses `@deepseek-ai/schemastery`
for its `Config` schema. See [dependency placement](../conventions.md#dependencies) for host,
shared and build-only dependencies in this workspace.

## 8. Historical verification

Verified on 0.2.2-rc.5 by installing a generated template plugin and removing it again: link
dependency and junction creation, bundle selection, row activation (`include:smoke-test`),
locale-driven description in the inventory, `application: "applied"`, exact restoration of the
profile manifest on removal, and validator coverage of the failure modes it claims.

Re-checked on 0.3.0-rc.1 against a live desktop profile (2026-12-12, with the Settings → Plugins
hub added on 2026-12-13): the four plugins present at that time loaded with active rows, the
`skill-creator` catalog entry is listed, `dsh-plugin-settings-plugins` registers the
`Settings → Plugins` section and its `settings.plugins.card` child slot, and os-notify registers
its OS Notifications card into that slot; the APIs their host and client halves use match that
release. GitHub and Git History were outside that check.

Re-checked on 0.4.0-rc.1 (2026-12-27) against the running Desktop profile: after rebuilding the
linked packages and recomposing the profile through `plugin_manager`, all eight bundles pass
version gating and their rows are active. The live client slot tree contains Find in
`shell.overlay`, Mermaid in `conversation.chat.markdown.fence`, Git History and GitHub in
`main` and `sidebar.panellist`, the `plugin-settings` section from settings-plugins, and both
settings cards in `settings.plugins.card`; the sidebar shows GitHub and Git History, and
`GET /dsh-mermaid/runtime.js` returned 200 (the route is now
`/plugin-assets/dshai/mermaid/runtime.js`). Git History reads directories through
`ctx.workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)`, and OS
Notifications injects `uiSession:sessionStatus`, as the 0.4 upgrade guides require.

Full interactive rendering of every affected surface and live client HMR were not exercised.
The reload mechanism above comes from shipped code. See [live checks](../testing.md#live-check)
to verify a current build.

After OS Notifications and Git History moved to dsh's bundle settings slot, the live client slot
tree on 0.4.0-rc.1 shows `plugins.bundle.config` occupied for `@dshai/os-notify` and
`@dshai/git-history`, while `settings.plugins.card` is unavailable because no bundled plugin
claims the shared [Plugin settings](../../plugins/settings-plugins/README.md) page. Opening
**Plugins → OS Notifications → Settings** shows the five toggles, the test-notification row and
the component list directly inside the Settings tab. Git History's
[form tests](../../plugins/git-history/src/client/__tests__/settings-form.jsdom.test.tsx) cover its two
fields; its Plugins page was not opened interactively during that check.
