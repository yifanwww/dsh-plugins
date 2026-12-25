# dsh-plugins agent guide

This pnpm workspace contains independently installable DeepSeek Harness (dsh) plugins.
Start with the shared rules below, then follow the links for the package you are changing.

## Non-negotiables

- **Never hand-edit the profile.** `$DSH_PROFILE_DIR/package.json`, its `cordis.patch.yml`, and
  its `cordis.yml`/lockfile belong to the user. Install, enable, disable, and remove through
  `plugin_manager` (`install_bundle` / `set_bundle` / `remove_bundle`) or the app's **Plugins**
  page. Do not run pnpm inside the profile yourself.
- **Never edit `dsh`'s installation.** It lives inside `app.asar`; read it, never write it.
- **One package per plugin.** Do not merge plugins into one package or create a shared package
  until a second plugin genuinely needs the same code. Then create a private, source-only package
  under `packages/*`, list it only in each consumer's `devDependencies` as `"workspace:*"`, and
  bundle it into the generated runtime. Do not publish shared packages or put them in runtime
  `dependencies`; keep them stateless.
- **Record the release you target.** `dsh-plugins.config.json` holds the dsh version this repo is
  developed against. After a dsh upgrade, update it and every plugin's `engines.dsh`.
- **Build before checks, artifact tests, linking or packing.** Edit only `src/`; `src/host/` and
  its local imports, including `src/shared/`, bundle into `lib/host/index.js`, while `src/client/`
  and its local imports bundle to `lib/client.js`. Source-level tests import `src/` directly and
  need no build. Generated `lib/` files are ignored by Git; run `pnpm build` before checks,
  artifact tests, linking, or packing. Never clean the directory as a build step.
- **Keep changelogs release-only.** Record user-visible updates for a future release in
  `pending-releases/<slug>.md` as the change is made. Leave package versions and `CHANGELOG.md`
  unchanged until release preparation, which turns the note into a dated changelog section and
  deletes it. Follow the [release conventions](docs/conventions.md#releases).

## Source map

| Path                                                           | Responsibility                                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [plugins/](plugins/)                                           | One `@dshai/<slug>` package per directory, with its own manifest, patch, code, tests and user docs.                 |
| [packages/](packages/)                                         | Private, source-only helpers shared by plugins; bundled into consumers and never published.                         |
| [pending-releases/](pending-releases/)                         | Draft user-visible notes for plugins waiting for a release; delete each note when releasing.                        |
| [templates/plugin/](templates/plugin/)                         | Starter copied by [new-plugin.mjs](scripts/new-plugin.mjs). Use brace placeholders such as `{{TITLE}}` in Markdown. |
| [scripts/](scripts/)                                           | Scaffolding, Host and browser builds, plugin validation and icon preview.                                           |
| [dsh-plugins.config.json](dsh-plugins.config.json)             | Development target and package scope.                                                                               |
| [eslint.config.mjs](eslint.config.mjs)                         | Shared ESLint base configuration, imported by each plugin's `eslint.config.mjs`.                                    |
| [tsconfig.base.json](tsconfig.base.json)                       | Shared strict TypeScript compiler options inherited by plugin configs.                                              |
| [.github/workflows/regular.yml](.github/workflows/regular.yml) | Push checks and path exclusions.                                                                                    |

## Shared documents

| File                                                               | When to Read                                                                                        |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| [README](README.md)                                                | Finding a plugin, its install command or the development prerequisites.                             |
| [Architecture](ARCHITECTURE.md)                                    | Changing bundle loading, runtime boundaries, service ownership or persistence.                      |
| [Development](docs/development.md)                                 | Creating, linking, reloading or removing a plugin, or checking the definition of done.              |
| [Testing](docs/testing.md)                                         | Choosing checks, adding fixtures, verifying a UI change or reporting gaps in evidence.              |
| [Conventions](docs/conventions.md)                                 | Naming files and rows, bundling dependencies, editing metadata or cutting a release.                |
| [Reliability](docs/reliability.md)                                 | Upgrading dsh, debugging activation, or handling unavailable services and failed requests.          |
| [dsh reference](docs/references/plugin-development-notes.md)       | Checking dsh API names, patch precedence, module loading or historical install observations.        |
| [Repo harness](.agents/skills/repo-harness/SKILL.md)               | Maintaining project docs, assessing quality or improving architectural checks and validation.       |
| [Plugin documentation](.agents/skills/maintain-documents/SKILL.md) | Applying dsh conventions to the plugin catalog, guides, READMEs, artwork, templates and changelogs. |

## Plugin documents

Read the plugin README for user-visible behavior. Keep implementation details with the plugin.
Only the root has `AGENTS.md` and `ARCHITECTURE.md`.

| File                                                                                                                 | When to Read                                                                                            |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Composer focus](plugins/composer-focus/README.md)                                                                   | Changing keyboard routing, IME behavior or the [detail artwork](plugins/composer-focus/docs/DETAIL.md). |
| [Git History](plugins/git-history/README.md) · [History and preview](plugins/git-history/docs/history.md)            | Changing Git reads, pagination, view memory, graph layout or demo fixtures.                             |
| [GitHub](plugins/github/README.md) · [Requests](plugins/github/docs/requests.md)                                     | Changing repository access, CLI errors, item filtering or rendered content.                             |
| [OS Notifications](plugins/os-notify/README.md) · [Notifications](plugins/os-notify/docs/notifications.md)           | Changing session transitions, permissions, preference storage or migration.                             |
| [Plugin settings](plugins/settings-plugins/README.md) · [Cards](plugins/settings-plugins/docs/cards.md)              | Adding a settings card or changing the page's lifetime.                                                 |
| [Skill creator](plugins/skill-creator/README.md) · [Skill body](plugins/skill-creator/assets/skill/skill-creator.md) | Changing catalog registration, invocation or the instructions delivered to dsh.                         |

## Commands

Run from the workspace root. Package-specific examples live in the linked guides.

| Command                                         | Purpose                                                      | Agent access |
| ----------------------------------------------- | ------------------------------------------------------------ | ------------ |
| `pnpm new <slug> --title "…" --description "…"` | Create a package and build its starter runtime files.        | Safe         |
| `pnpm build`                                    | Generate ignored runtime files; needed for checks/artifacts. | Safe         |
| `pnpm clean`                                    | Remove coverage reports and generated plugin `lib/` files.   | Safe         |
| `pnpm check`                                    | Run `check:plugin`.                                          | Safe         |
| `pnpm check:plugin`                             | Check plugin metadata, layout, patches and demo syntax.      | Safe         |
| `pnpm icon-preview [<slug> ...]`                | Write an icon comparison sheet under `out/`.                 | Safe         |
| `pnpm format`                                   | Rewrite supported files with Prettier.                       | Safe         |
| `pnpm lint`                                     | Lint every plugin, shared package and the starter.           | Safe         |
| `pnpm test:source`                              | Run all source-level Vitest projects; no build needed.       | Safe         |
| `pnpm test:source --project <package>`          | Run one package's source-level Vitest project.               | Safe         |
| `pnpm test:artifact`                            | Build all packages, then run artifact-contract tests.        | Safe         |
| `pnpm test:artifact --project <package>`        | Build all packages, then run one package's artifact project. | Safe         |
| `pnpm test`                                     | Run source tests, then build and run artifact tests.         | Safe         |
| `pnpm typecheck`                                | Run root tooling, shared-package and plugin type checks.     | Safe         |

`--project` takes the plugin's package name, for example `pnpm test:source --project @dshai/github`.
The artifact command still builds all packages before filtering the tests. See
[focused tests](docs/testing.md#focused-tests).

## Before finishing

Follow the [definition of done](docs/development.md#definition-of-done). Run `pnpm check`,
`pnpm typecheck`, `pnpm lint` and `pnpm test`, and verify `pnpm format` leaves no further changes.
For a bundle change, confirm `application: "applied"` and the active row. Report what you verified
and what remains unverified.
