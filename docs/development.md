# Development

The working loop for this repository: add a plugin, install it, verify it, remove it. Ends with
the definition of done.

## Add a plugin

```sh
pnpm new <slug> --title "Sentence case title" --description "What it does and where it appears."
pnpm check
```

`pnpm new` scaffolds `plugins/<slug>` from `templates/plugin`: the Host half is `lib/index.js`, and
the browser half is authored in `src/client.tsx`, built to `lib/client.js` by
`scripts/build-client.mjs` when scaffolding. Generated clients are covered by `.prettierignore`.
It fills in the package name, row id, module id, and locale stubs. Then implement, keeping
`pnpm check` at zero errors:

1. Decide the extension point first (Host effect, tool policy, slot, Chat row, settings section),
   and read the applicable reference before writing code — see
   [`references/plugin-development-notes.md`](references/plugin-development-notes.md).
2. Keep `cordis.patch.yml` naming this package's own row. Add `config:` only when the plugin
   exports a `Config` schema.
3. Add or extend an `## Unreleased` section in `CHANGELOG.md` and record the user-visible change
   there.
4. After editing a browser source in `src/`, rebuild with `pnpm --filter <package-name> build`;
   `pnpm check` fails while `lib/client.js` is stale. `pnpm check` must pass; the only acceptable
   warnings are `locale/zh.json` TODOs you are about to translate. Run `pnpm typecheck` when the
   plugin defines a `typecheck` script, run `pnpm test`, then run `pnpm format`.
5. Install and verify, then report exactly what you observed and what you could not observe.

## Install

```
plugin_manager action=install_bundle target=<absolute path of plugins/<slug>>
```

A successful install reports `application: "applied"`.

## Preview icons

`pnpm icon-preview` renders every plugin icon the way Plugin Manager shows it — 36px artwork in a
48px card frame, 30px artwork in a 40px row frame, and a 72px enlargement, each in light and dark —
into `out/icon-preview/icon-preview.png`, which git ignores. Pass plugin slugs or icon files to
compare alternatives:

```sh
pnpm icon-preview composer-focus temp/bolder.svg temp/quieter.svg
```

Judge the sheet at its printed sizes: balance and margins, contrast in both themes, and how the
icon sits beside the other plugins. It previews the artwork only; the rendered Plugins page still
has to be checked separately.

## Verify

1. `plugin_manager action=list_bundles`: the bundle appears with `availability: "profile"`,
   `source: "link:..."`, `enabled: true`, its locale `description`, and one row
   (`entryId: "include:<slug>"`).
2. The profile `package.json` gained `"<package name>": "link:<absolute path>"` and appended the
   package to `dsh.profile.bundles`. The user's `cordis.patch.yml` stays untouched.
3. The feature itself, with a compact live check — see below.

### Right-size the live check

Automated checks and tests are the primary coverage; the live app is for integration and appearance
that tests cannot show. Before opening the UI, use slot inspection (for example `cordis_inspect`'s
`Slots.listSubTree`) to confirm the registrations are active. When browser control is available, do
one compact smoke pass:

1. Open the new or changed surface and confirm the main user flow reaches its result.
2. Exercise the main changed control once (a save, a load-more, an open/close) and check its visible
   feedback and final state.
3. Take a screenshot for the visual review. Check light and dark only when the change affects
   styling, icons, or layout.

Trust deterministic tests for edge cases, error branches, timers, and settings permutations rather
than replaying every one in the UI. After a rebuild or review fix, recheck only the path that
changed. Stop once the requested result is visible; do not toggle unrelated settings or wait out
real intervals just to duplicate test coverage.

Without browser control, report rendering as unverified rather than inferring visual success from
installation or tests. In the final report, say what was observed live and what remains unverified.

## Reload

- **Browser half** hot-reloads: the app stat-polls each active plugin's client artifact and swaps
  a rewritten bundle in, so saving `lib/client.js` reaches the page without a restart. Rebuild it
  with the plugin's `build` script after editing a browser source in `src/`; the source edit alone
  is not watched, and `pnpm check` fails while the committed output is stale.
- **Host half** does not: a linked package is replaced at the next profile recomposition.
  Automatic watching requires the profile's `hmr` row to include this repo (`root: [...]`,
  default `root: []`); otherwise restart the app.
- **`package.json`** edits take effect only when a row restarts. **`cordis.patch.yml`** is read at
  install and on recomposition.

## Remove

`plugin_manager action=remove_bundle` restores the profile manifest and lockfile but **leaves the
`node_modules/<package>` junction behind**. Delete it without following the link:

```powershell
cmd /c rmdir "$env:DSH_PROFILE_DIR\node_modules\dsh-plugin-<slug>"
```

## Definition of done

CI runs the build, typecheck, check, and test jobs on Node.js 26
(`.github/workflows/regular.yml`).

- `pnpm check` passes with no errors (warnings understood and reported).
- `pnpm typecheck` passes for every plugin that defines the script.
- `pnpm test` passes.
- `pnpm format` leaves no further diff, so the change is Prettier-clean.
- `CHANGELOG.md` records the user-visible change under `## Unreleased`; no empty section is left.
- The bundle installs with `application: "applied"` and its row is active in `list_bundles`.
- Locale title/description, detail document if declared, and a real (non-placeholder) icon are in
  place; `locale/zh.json` is translated.
- The report states where the plugin lives, what was verified, and what remains unverified.
