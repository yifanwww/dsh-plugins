# Conventions

The naming, layout, and formatting rules every plugin follows. These are what `pnpm check`
validates; keep them true rather than working around the checker. The file anatomy and the
host/browser split live in [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

| Thing             | Rule                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------ |
| Directory         | `plugins/<slug>` — lower-case words, single hyphens                                  |
| Package name      | `dsh-plugin-<slug>` (prefix in `dsh-plugins.config.json`)                            |
| Patch row id      | `<slug>`, unique across the whole repo                                               |
| Patch row name    | the package name, so Node resolves it from the install                               |
| Browser module id | exactly the package name                                                             |
| Host entry        | `lib/index.js`, plain ESM, exports `apply(ctx, config)`                              |
| Browser entry     | `lib/client.js`, classic script, calls `window.__ModuleLoader__.load`                |
| Locales           | `locale/en.json` and `locale/zh.json`, each with `meta.title` and `meta.description` |
| Icon              | `icon.svg` on a 36×36 canvas, exported as `./icon`                                   |
| Formatting        | Prettier via `.prettierrc.json`; run `pnpm format`, never hand-align the diff        |

Runtime JavaScript — the files dsh loads or serves — lives in `lib/`; `src/` holds only sources
that need compiling (`.ts`/`.tsx`) and builds into `lib/`. A pure-JS plugin has no `src/`, and
`files` ships `lib/` while leaving `src/` checkout-only.

Most plugins have no build step. A half that needs TypeScript, JSX, or npm code is authored under
`src/` and built into `lib/`; for the browser half that means `src/client.tsx` → `lib/client.js`,
exported as `./client`. Commit the refreshed output so a Git-URL install needs no build step.
`plugins/github` is the example. The browser bundler is shared at `scripts/build-client.mjs`; each
plugin keeps its `build` and `check:build` scripts, and lists any non-baseline module-table import in
`dsh.client.external`, which the bundler keeps external. The shared build dependencies (`esbuild`,
`typescript`, `@types/react`) are declared once in the root `package.json`, not repeated in each
plugin. A plugin with compiled sources also carries a `typecheck` script; root `pnpm check` runs
`check:build` (which rebuilds in memory and fails when `lib/` differs) and root `pnpm typecheck` runs
`typecheck`, so a `src/` edit is not complete until its rebuilt `lib/` output is committed.

Browser sources may also import CSS: a plain `.css` import is global, and a `.module.css` import
returns a class map whose names carry a per-plugin, per-file hash prefix. The bundler compiles those
imports into one stylesheet and embeds it in `lib/client.js`'s module metadata
(`meta().stylesheets`), so a plugin ships no separate CSS file; dsh installs the styles when the
module materializes and removes them with the plugin. Images and fonts referenced from CSS or TSX
are inlined as data URLs, because the module loader serves only `lib/client.js`; the `/plugins`
package-asset route is not used.

`lib/` is not a disposable build directory: it also holds hand-written runtime files, so do not
ignore, delete, or format-skip it as a whole. Build scripts must overwrite only their specific
outputs, and generated files are listed individually in `.prettierignore`.

Every new plugin starts at version `0.0.0` — the templates carry that value and `pnpm new` copies
it. `package.json` `version` marks a release, not a change: bump it in its own commit and tag the
release `<slug>_v<version>` (for example `composer-focus_v0.1.1`) only when that release is cut.
The first release bumps `0.0.0` to `0.1.0`, and later releases follow the same sequence. Feature and
fix commits leave the version alone, so unreleased work keeps the last released version (or
`0.0.0` before the first release). `pnpm check` only requires a valid semver value, and
`engines.dsh` is the supported dsh range, not this package's release.

`CHANGELOG.md` records a plugin's notable, user-visible changes, and `files` ships it beside
`README.md`. Add or extend an `## Unreleased` section with those entries in the same commit as the
change, using the Keep a Changelog headings (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`,
`Security`). When a release commit bumps `version`, rename that section to `## {version} ({date})`;
release headings match the `<slug>_v<version>` tag, and an `## Unreleased` section exists only while
it has entries. Internal refactors, formatting, and test-only edits stay out.
