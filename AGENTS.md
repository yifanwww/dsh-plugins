# dsh-plugins — agent instructions

This repository is a pnpm workspace of installable DeepSeek Harness (dsh) plugin packages. This
file is the **table of contents**: it names what the repository is and where each piece of
knowledge lives. Read it once, then open the doc for the task at hand.

## Non-negotiables

- **Never hand-edit the profile.** `$DSH_PROFILE_DIR/package.json`, its `cordis.patch.yml`, and
  its `cordis.yml`/lockfile belong to the user. Install, enable, disable, and remove through
  `plugin_manager` (`install_bundle` / `set_bundle` / `remove_bundle`) or the app's **Plugins**
  page. Do not run pnpm inside the profile yourself.
- **Never edit `dsh`'s installation.** It lives inside `app.asar`; read it, never write it.
- **One package per plugin.** Do not merge plugins into one package or create a shared package
  until a second plugin genuinely needs the same code (then use `packages/*` and `workspace:*`).
- **Record the release you target.** `dsh-plugins.config.json` holds the dsh version this repo is
  developed against. After a dsh upgrade, update it and every plugin's `engines.dsh`.

## Documents

Open the document that owns the task; each one owns its facts, so summarize and link rather than
duplicate.

| File                                                                                         | When to Read                                                                                                                   |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [`README.md`](README.md)                                                                     | Using the plugins as a user — install, usage, removal, requirements — or wanting the repo layout at a glance.                  |
| [`ARCHITECTURE.md`](ARCHITECTURE.md)                                                         | Changing how a plugin is layered or wired into dsh: the bundle, the host/browser halves, the patch layer, or the file anatomy. |
| [`docs/development.md`](docs/development.md)                                                 | Adding, installing, verifying, reloading, or removing a plugin; checking the definition of done.                               |
| [`docs/conventions.md`](docs/conventions.md)                                                 | Naming a directory, package, patch row, or browser module; file placement; when to bump a release version.                     |
| [`docs/reliability.md`](docs/reliability.md)                                                 | Changing `engines.dsh` or version gating; diagnosing an install, activation, or browser-half failure.                          |
| [`docs/references/plugin-development-notes.md`](docs/references/plugin-development-notes.md) | Needing verified dsh API facts or the deep mechanics of plugin loading before writing code.                                    |
| [`.agents/skills/maintain-documents/SKILL.md`](.agents/skills/maintain-documents/SKILL.md)   | Writing, moving, or reviewing docs in this repository: each document's audience, ownership, and link rules.                    |

## Commands

| Command                                         | Purpose                                                                  | Agent access |
| ----------------------------------------------- | ------------------------------------------------------------------------ | ------------ |
| `pnpm new <slug> --title "…" --description "…"` | Scaffold a plugin from `templates/plugin`, with its browser half in TSX. | Safe         |
| `pnpm build`                                    | Rebuild each plugin's browser half from its TypeScript sources.          | Safe         |
| `pnpm check`                                    | Run `check:build` then `check:plugin`.                                   | Safe         |
| `pnpm check:build`                              | Verify compiled plugin output matches its source.                        | Safe         |
| `pnpm check:plugin`                             | Validate plugin layouts, manifests, patches, locales, icons, and syntax. | Safe         |
| `pnpm icon-preview [<plugin\|file>...]`         | Render icons at Plugin Manager sizes.                                    | Safe         |
| `pnpm format`                                   | Rewrite supported files with Prettier.                                   | Safe         |
| `pnpm test`                                     | Run each plugin's `test` script.                                         | Safe         |
| `pnpm typecheck`                                | Run each plugin's `typecheck` script.                                    | Safe         |

## Definition of done

Before reporting a change complete, satisfy [`docs/development.md`](docs/development.md)'s
definition of done: `pnpm check`, `pnpm typecheck`, and `pnpm test` pass, `pnpm format` leaves no
diff, the bundle installs with `application: "applied"`, and the report states what was verified
and what remains unverified.
