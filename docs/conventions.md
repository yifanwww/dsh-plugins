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
| Host entry        | `src/index.js`, plain ESM, exports `apply(ctx, config)`                              |
| Browser entry     | `src/client.js`, classic script, calls `window.__ModuleLoader__.load`                |
| Locales           | `locale/en.json` and `locale/zh.json`, each with `meta.title` and `meta.description` |
| Icon              | `icon.svg` on a 36×36 canvas, exported as `./icon`                                   |
| Formatting        | Prettier via `.prettierrc.json`; run `pnpm format`, never hand-align the diff        |

No build step: the files in `src/` are the files dsh executes and serves. Add a bundler only if a
plugin needs JSX, TypeScript, or npm code in the browser half; then export built files instead
and update `files`.

`package.json` `version` marks a release, not a change: bump it in its own commit and tag the release
`<slug>_v<version>` (for example `composer-focus_v0.1.1`) only when that release is cut. Feature and
fix commits leave it alone, so unreleased work keeps the last released version. `pnpm check` only
requires a valid semver value, and `engines.dsh` is the supported dsh range, not this package's release.

`CHANGELOG.md` records a plugin's notable, user-visible changes, and `files` ships it beside
`README.md`. Add or extend an `## Unreleased` section with those entries in the same commit as the
change, using the Keep a Changelog headings (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`,
`Security`). When a release commit bumps `version`, rename that section to `## {version} ({date})`;
release headings match the `<slug>_v<version>` tag, and an `## Unreleased` section exists only while
it has entries. Internal refactors, formatting, and test-only edits stay out.
