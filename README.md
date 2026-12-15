# dsh-plugins

My [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) plugins: one
installable package per plugin, developed in a pnpm workspace and linked live into a dsh
profile.

## Using the plugins

Install a plugin from this repository by pointing `dsh plugin add` at the plugin's folder inside
the repo:

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/<slug>"
```

Add `--profile <name>` to target a specific profile; on the Desktop app, use **Plugins → Add
plugin** instead, since the `dsh` CLI can't manage the Desktop-managed `desktop` profile. Remove a
plugin with `dsh plugin remove dsh-plugin-<slug>`, or from **Plugins**.

## Plugins

### [`composer-focus`](plugins/composer-focus)

Focus the chat composer by just starting to type anywhere in the window, even while it's unfocused —
so you can jump back to typing without clicking first.

- **Install:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/composer-focus"`
- **Use it:** start typing.
- **Details:** [`plugins/composer-focus/README.md`](plugins/composer-focus/README.md) — typing
  declines in other inputs, dialogs, the terminal, and typeahead widgets; the plugin registers no
  command or shortcut.
- **Changelog:** [`plugins/composer-focus/CHANGELOG.md`](plugins/composer-focus/CHANGELOG.md)

### [`skill-creator`](plugins/skill-creator)

Gives every session a `skill-creator` skill that teaches the agent how to write DSH skills: where
they live, which frontmatter DSH reads, and how to keep the trigger description inside the catalog
cap. Instructions only — no scripts, no validation, no eval loop.

- **Install:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/skill-creator"`
- **Use it:** ask for a skill ("make a skill for X"), or type `/skill-creator`.
- **Details:** [`plugins/skill-creator/README.md`](plugins/skill-creator/README.md) — a same-name
  project or user skill outranks the bundled copy.
- **Changelog:** [`plugins/skill-creator/CHANGELOG.md`](plugins/skill-creator/CHANGELOG.md)

### [`os-notify`](plugins/os-notify)

System notifications when a turn finishes or a session waits for you — a confirmation, a question,
or a plan review — with click-to-open, plus an **OS Notifications** card on the Settings → Plugins
page. No webhooks, no channel integrations: only the operating system's own notification.

- **Install:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/os-notify"`
- **Use it:** leave the window and let a turn finish; configure it in **Settings → Plugins**
  (install [`settings-plugins`](plugins/settings-plugins) for that page).
- **Details:** [`plugins/os-notify/README.md`](plugins/os-notify/README.md) — settings persist in
  `$DSH_HOME/storages/dsh-plugin-os-notify/config.json`, so the file can be copied between machines.
- **Changelog:** [`plugins/os-notify/CHANGELOG.md`](plugins/os-notify/CHANGELOG.md)

### [`settings-plugins`](plugins/settings-plugins)

The **Plugins** page in Settings: one hub where each plugin expands its own settings card, instead
of every plugin adding a separate Settings entry. The page holds no settings itself.

- **Install:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/settings-plugins"`
- **Use it:** open **Settings → Plugins** and expand a plugin's card.
- **Details:** [`plugins/settings-plugins/README.md`](plugins/settings-plugins/README.md) — plugins
  contribute cards through the `settings.plugins.card` slot.
- **Changelog:** [`plugins/settings-plugins/CHANGELOG.md`](plugins/settings-plugins/CHANGELOG.md)

### [`github`](plugins/github)

Read the issues and pull requests of selected GitHub repositories in a **GitHub** panel in the
left sidebar, with a **Needs me** filter, rendered descriptions and comments, and links to open
items on GitHub. Read-only.

- **Install:** `dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/github"`
- **Use it:** open **GitHub** in the sidebar and add the repositories to read. If `gh` is signed in,
  its token is used automatically; otherwise add a fine-grained token with Read-only access to
  Issues and Pull requests.
- **Details:** [`plugins/github/README.md`](plugins/github/README.md) — token setup, the stored file,
  and the item and comment limits.
- **Changelog:** [`plugins/github/CHANGELOG.md`](plugins/github/CHANGELOG.md)

## Developing

dsh loads plugins from _bundles_: an npm package whose `dsh.bundle.patch` names a YAML file that
inserts Loader rows, optionally plus a browser half that registers a module in the Web/Desktop
page. A profile installs each bundle separately, so every plugin here is its own package with
its own manifest, patch, locale files, and icon.

```sh
pnpm install
pnpm new my-plugin --title "My plugin"   # creates plugins/my-plugin (dsh-plugin-my-plugin)
# ... implement plugins/my-plugin/src/index.js and src/client.js (or src/client.tsx built to lib/client.js) ...
pnpm check                                # validate manifests, patches, locales, icons, syntax
pnpm format                               # rewrite with prettier (the pre-commit hook does this too)
```

Then install it into a profile by absolute directory path: **Plugins > Add plugin** in the dsh
app, or `plugin_manager` `install_bundle`. The profile links the checkout, so later edits reach
the running app without reinstalling.

## Layout

```
plugins/<slug>/          one package per plugin: dsh-plugin-<slug>
  package.json           dsh.bundle.patch, optional dsh.client, exports, engines.dsh
  cordis.patch.yml       the bundle layer: inserts the plugin's Loader row
  src/index.js           Host half (plain ESM, run by Node inside dsh)
  src/client.js          browser half (classic script registering window.__ModuleLoader__)
  src/client.tsx         optional compiled browser source
  lib/client.js          compiled browser half (exported as ./client)
  locale/en.json         title and description shown by Plugin Manager
  locale/zh.json         the same, in Chinese (the app falls back to English)
  docs/DETAIL.md         optional detail page: one feature image, plus a localized variant
  icon.svg               row icon
  README.md              package documentation; the detail fallback without docs/DETAIL.md
  CHANGELOG.md           release history, newest first
templates/plugin/        the starter copied by `pnpm new`
scripts/                 new-plugin.mjs, check-plugins.mjs, icon-preview.mjs
dsh-plugins.config.json  recorded dsh release + package prefix
.prettierrc.json         formatting rules for every file (.prettierignore skips pnpm-lock.yaml)
.husky/pre-commit        git hook: lint-staged runs prettier on staged files
```

## Scripts

| Command             | What it does                                                                                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm new <slug>`   | Scaffold `plugins/<slug>` from `templates/plugin`, filling in the package name, row id, module id, and locale stubs.                                                                                                   |
| `pnpm check`        | Validate every plugin against the rules dsh applies on install/activation: manifest, patch rows, client export and module id, locale text, icon limits, `files` coverage, and JS syntax.                               |
| `pnpm icon-preview` | Render plugin icons at the sizes Plugin Manager shows them — 36px card, 30px row, 72px enlargement, in light and dark — to `out/icon-preview/icon-preview.png`; pass plugin slugs or icon files to compare candidates. |
| `pnpm format`       | Rewrite every supported file with Prettier (configuration in `.prettierrc.json`).                                                                                                                                      |
| `pnpm test`         | Run `test` scripts of plugins that define them (`node --test` is a good default).                                                                                                                                      |

## Development loop

- **Browser half**: the app polls each active plugin's client artifact (every 500 ms) and swaps
  in a rewritten bundle, so saving `src/client.js` updates the page without a restart. Most plugins
  serve that file directly; `dsh-plugin-github` compiles `src/client.tsx` into `lib/client.js`, so
  run `pnpm --filter dsh-plugin-github build` after editing its UI. The page only reloads when the
  built `lib/client.js` changes.
- **Host half**: dsh replaces a linked plugin at the next profile recomposition. To get that
  automatically, enable source watching for this repo in the profile's `cordis.patch.yml`,
  setting `root` to this checkout's absolute path (`<repo>` below):

  ```yaml
  - id: hmr
    disabled: false
    config:
      root: ['<repo>']
  ```

  Without it, restart the app after Host edits.

- **`package.json`**: read when a row starts, so manifest changes need a restart.
- **`cordis.patch.yml`**: applied on install; edit it in the repo and reinstall, or override the
  row in the profile's own patch layer.

Details, including exact install/remove behavior and the residue removal leaves behind, are in
[`docs/references/plugin-development-notes.md`](docs/references/plugin-development-notes.md).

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
- Node.js 20+ and pnpm 12 (pnpm is pinned by `packageManager` in `package.json`).
- Git: `pnpm install` installs the pre-commit formatting hook. Where hooks cannot run, call
  `pnpm format` before committing.
- The `desktop` profile is managed by the Desktop app; the npm `dsh` CLI refuses it and is only
  useful for other profiles.
