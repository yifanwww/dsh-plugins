# dsh-plugins

My [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) plugins: one
installable package per plugin, developed in a pnpm workspace and linked live into a dsh
profile.

## Using the plugins

Install a plugin from this repository with the commands under it — either its latest tagged release
or the unstable version.

Add `--profile <name>` to target a specific profile; on the Desktop app, use **Plugins → Add
plugin** instead, since the `dsh` CLI can't manage the Desktop-managed `desktop` profile. Remove a
plugin with `dsh plugin remove dsh-plugin-<slug>`, or from **Plugins**.

The exact install and remove behavior — including the residue removal leaves behind — is in
[`docs/references/plugin-development-notes.md`](docs/references/plugin-development-notes.md).

## Plugins

### [`composer-focus`](plugins/composer-focus)

Focus the chat composer by just starting to type anywhere in the window, even while it's unfocused —
so you can jump back to typing without clicking first.

- **Install latest release:** `dsh plugin add "github:yifanwww/dsh-plugins#composer-focus_v0.2.1&path:plugins/composer-focus"`
- **Install unstable:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/composer-focus"`
- **Details:** [`README.md`](plugins/composer-focus/README.md)
- **Changelog:** [`plugins/composer-focus/CHANGELOG.md`](plugins/composer-focus/CHANGELOG.md)

### [`skill-creator`](plugins/skill-creator)

Gives every session a `skill-creator` skill that teaches the agent how to write DSH skills: where
they live, which frontmatter DSH reads, and how to keep the trigger description inside the catalog
cap. Instructions only — no scripts, no validation, no eval loop.

- **Install latest release:** `dsh plugin add "github:yifanwww/dsh-plugins#skill-creator_v0.1.1&path:plugins/skill-creator"`
- **Install unstable:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/skill-creator"`
- **Try it:** ask for a skill ("make a skill for X"), or type `/skill-creator`.
- **Details:** [`README.md`](plugins/skill-creator/README.md)
- **Changelog:** [`plugins/skill-creator/CHANGELOG.md`](plugins/skill-creator/CHANGELOG.md)

### [`os-notify`](plugins/os-notify)

System notifications when a turn finishes or a session waits for you — a confirmation, a question,
or a plan review — with click-to-open, plus an **OS Notifications** card on the Settings → Plugins
page. No webhooks, no channel integrations: only the operating system's own notification.

- **Install latest release:** `dsh plugin add "github:yifanwww/dsh-plugins#os-notify_v0.2.2&path:plugins/os-notify"`
- **Install unstable:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/os-notify"`
- **Optional dependency:** [`settings-plugins`](plugins/settings-plugins) for the settings card —
  notifications still work without it.
- **Configure it:** open **Settings → Plugins** → **OS Notifications**.
- **Details:** [`README.md`](plugins/os-notify/README.md)
- **Changelog:** [`plugins/os-notify/CHANGELOG.md`](plugins/os-notify/CHANGELOG.md)

### [`settings-plugins`](plugins/settings-plugins)

The **Plugins** page in Settings: one hub where each plugin expands its own settings card, instead
of every plugin adding a separate Settings entry. The page holds no settings itself.

- **Install latest release:** `dsh plugin add "github:yifanwww/dsh-plugins#settings-plugins_v0.1.0&path:plugins/settings-plugins"`
- **Install unstable:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/settings-plugins"`
- **Details:** [`README.md`](plugins/settings-plugins/README.md)
- **Changelog:** [`plugins/settings-plugins/CHANGELOG.md`](plugins/settings-plugins/CHANGELOG.md)

### [`github`](plugins/github)

Read the issues and pull requests of selected GitHub repositories in a **GitHub** panel in the
left sidebar, with a **Needs me** filter, rendered descriptions and comments, and links to open
items on GitHub. Read-only.

- **Install latest release:** no tagged release yet.
- **Install unstable:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/github"`
- **Get started:** sign in with `gh auth login --hostname github.com` on the host, then open
  **GitHub** in the sidebar and add the repositories to read.
- **Details:** [`README.md`](plugins/github/README.md)
- **Changelog:** [`plugins/github/CHANGELOG.md`](plugins/github/CHANGELOG.md)

### [`git-history`](plugins/git-history)

Read the Git history of your workspaces in a **Git History** panel in the left sidebar. A welcome
page lists the workspaces that are Git repositories; choosing one shows all local branches, remote
branches, tags, and commits in a read-only view, with a commit graph beside the list that follows
branches and merges.

- **Install latest release:** no tagged release yet.
- **Install unstable:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/git-history"`
- **Optional dependency:** [`settings-plugins`](plugins/settings-plugins) for the settings card —
  Git History still works without it.
- **Configure it:** set the initial-load and load-more commit counts in **Settings → Plugins → Git History**.
- **Get started:** open **Git History** in the sidebar and choose a Git workspace.
- **Details:** [`README.md`](plugins/git-history/README.md)
- **Changelog:** [`plugins/git-history/CHANGELOG.md`](plugins/git-history/CHANGELOG.md)

## Developing

dsh loads plugins from _bundles_: an npm package whose `dsh.bundle.patch` names a YAML file that
inserts Loader rows, optionally plus a browser half that registers a module in the Web/Desktop
page. A profile installs each bundle separately, so every plugin here is its own package with
its own manifest, patch, locale files, and icon.

```sh
pnpm install
pnpm new my-plugin --title "My plugin"   # creates plugins/my-plugin (dsh-plugin-my-plugin)
# ... implement plugins/my-plugin/lib/index.js and src/client.tsx (built to lib/client.js) ...
pnpm build                                # rebuild every plugin's browser half from src/
pnpm check                                # verify built clients, then validate plugins
pnpm typecheck                            # typecheck plugins that define a typecheck script
pnpm test                                 # run each plugin's tests
pnpm format                               # rewrite with prettier (the pre-commit hook does this too)
```

`pnpm new` starts from the TSX starter: its browser half is authored in `src/client.tsx`, built to
`lib/client.js`, with generated clients ignored by `.prettierignore`. Browser sources can import
CSS (`./styles.css` for global styles, `./card.module.css` for a class map); the build embeds the
compiled stylesheet in `lib/client.js`.

Then install it into a profile by absolute directory path: **Plugins > Add plugin** in the dsh
app, or `plugin_manager` `install_bundle`. The profile links the checkout, so later edits reach
the running app without reinstalling.

## Layout

```
plugins/<slug>/          one package per plugin: dsh-plugin-<slug>
  package.json           dsh.bundle.patch, optional dsh.client, exports, engines.dsh
  cordis.patch.yml       the bundle layer: inserts the plugin's Loader row
  lib/index.js           Host half (plain ESM, run by Node inside dsh)
  lib/client.js          browser half output (classic script registering window.__ModuleLoader__)
  src/                   browser TS/TSX sources (entry: client.tsx) and optional CSS, built into lib/client.js
  locale/en.json         title and description shown by Plugin Manager
  locale/zh.json         the same, in Chinese (the app falls back to English)
  docs/DETAIL.md         optional detail page: one feature image, plus a localized variant
  icon.svg               row icon
  README.md              package documentation; the detail fallback without docs/DETAIL.md
  CHANGELOG.md           release history, newest first
templates/plugin/        the TSX starter copied by `pnpm new`
scripts/                 new-plugin.mjs, check-plugins.mjs, icon-preview.mjs, build-client.mjs
.github/workflows/regular.yml  CI: build, typecheck, check, and test on Node.js 26
dsh-plugins.config.json  recorded dsh release + package prefix
.prettierrc.json         formatting rules; .prettierignore lists skipped files
.husky/pre-commit        git hook: lint-staged runs prettier on staged files
```

See [`docs/conventions.md`](docs/conventions.md) for the file-placement and build rules.

## Scripts

| Command             | What it does                                                                                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm new <slug>`   | Scaffold `plugins/<slug>` from the TSX `templates/plugin`, filling in the package name, row id, module id, and locale stubs.                                                                                                   |
| `pnpm build`        | Rebuild every plugin's browser half (`lib/client.js`) from its TypeScript sources.                                                                                                                                             |
| `pnpm check`        | Rebuild browser halves in memory with `check:build` (failing on stale output), then validate manifest, patch rows, client export and module id, locale text, icon limits, `files` coverage, and JS syntax with `check:plugin`. |
| `pnpm typecheck`    | Run the `typecheck` script of plugins that define one (for compiled TypeScript sources).                                                                                                                                       |
| `pnpm icon-preview` | Render plugin icons at the sizes Plugin Manager shows them — 36px card, 30px row, 72px enlargement, in light and dark — to `out/icon-preview/icon-preview.png`; pass plugin slugs or icon files to compare candidates.         |
| `pnpm format`       | Rewrite every supported file with Prettier (configuration in `.prettierrc.json`).                                                                                                                                              |
| `pnpm test`         | Run `test` scripts of plugins that define them (`node --test` is a good default).                                                                                                                                              |

## Reloading

Browser changes reach the running page when the served `lib/client.js` changes; rebuild it from
`src/client.tsx` first. Host changes need a profile recomposition, or the profile's `hmr` row
watching this checkout. See [`docs/development.md`](docs/development.md) for the working loop and
[`docs/references/plugin-development-notes.md`](docs/references/plugin-development-notes.md) for
the verified mechanics.

## Removing a plugin

**Plugins >** remove, or `plugin_manager` `remove_bundle`. dsh restores the profile manifest and
lockfile but can leave the `node_modules/<package>` junction behind; delete it with `rmdir`
(not a recursive delete, which would follow the link into this repo):

```powershell
cmd /c rmdir "$env:DSH_PROFILE_DIR\node_modules\dsh-plugin-my-plugin"
```

## Requirements

- dsh 0.3.0-rc.1 (the release recorded in `dsh-plugins.config.json`). Each plugin's `engines.dsh`
  is the span it supports: keep the oldest supported release as the floor and raise the cap when
  upgrading; see [`docs/reliability.md`](docs/reliability.md).
- Node.js 22.22.1+ (required by `lint-staged`; CI uses Node.js 26) and pnpm 12 (pinned by
  `packageManager` in `package.json`).
- Git: `pnpm install` installs the pre-commit formatting hook. Where hooks cannot run, call
  `pnpm format` before committing.
- The `desktop` profile is managed by the Desktop app; the npm `dsh` CLI refuses it and is only
  useful for other profiles.
