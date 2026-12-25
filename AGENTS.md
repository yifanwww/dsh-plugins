# dsh-plugins agent guide

This pnpm workspace contains independently installable DeepSeek Harness (dsh) plugins.
Start with the shared rules below, then follow the links for the package you are changing.

## Non-negotiables

- **Never hand-edit the profile.** `$DSH_PROFILE_DIR/package.json`, its `cordis.patch.yml`, and
  its `cordis.yml`/lockfile belong to the user. Install, enable, disable, and remove through
  `plugin_manager` (`install_bundle` / `set_bundle` / `remove_bundle`) or the app's **Plugins**
  page. Do not run pnpm inside the profile yourself.
- **Treat the dsh installation as read-only.** Inspect `app.asar` when investigating runtime behavior.
- **Keep one package per plugin.** Extract shared code only when at least two plugins need it.
  Keep helpers private, stateless and source-only under `packages/*`. Use `workspace:*` in
  consumer `devDependencies` and [bundle runtime helpers](docs/conventions.md#dependencies) into
  each consumer. Never publish shared packages or declare them in runtime `dependencies`;
  test-only helpers stay out of runtime bundles.
- **Update compatibility together.** On a dsh upgrade, follow [version gating](docs/reliability.md#version-gating)
  for the development target, every plugin and the starter.
- **Never edit generated runtime files.** Change runtime code under `src/` and regenerate `lib/`
  with `pnpm build`. Build before plugin validation, linking or packing. Never clean as a build step.
- **Keep changelogs release-only.** Record user-visible updates for a future release in
  `pending-releases/<slug>.md` as the change is made. Leave package versions and `CHANGELOG.md`
  unchanged until release preparation, which turns the note into a dated changelog section and
  deletes it. Follow the [release conventions](docs/conventions.md#releases).
- **Keep guidance current.** When behavior, commands or boundaries change, update the owning
  guide and its pointers in the same change. Verify them against the implementation.
- **Learn from recurring mistakes.** Trace why the guidance or checks missed a repeated mistake
  or lasting correction. Make the smallest fix in scope, preferably a reliable check for an
  objective rule. Keep one-off requests local and flag uncertain policy changes for a decision.

## Source map

| Path                                                           | Responsibility                                                                                                                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [plugins/](plugins/)                                           | One `@dshai/<slug>` package per directory, with its own manifest, patch, code, tests and user docs.                                |
| [packages/](packages/)                                         | Private, source-only helpers shared by plugins; runtime helpers are bundled, test helpers are test-only, and neither is published. |
| `pending-releases/`                                            | Draft user-visible notes for plugins waiting for a release; delete each note when releasing.                                       |
| [templates/plugin/](templates/plugin/)                         | Starter copied by [new-plugin.mjs](scripts/new-plugin.mjs). Use brace placeholders such as `{{TITLE}}` in Markdown.                |
| [scripts/](scripts/)                                           | Scaffolding, Host and browser builds, plugin validation and icon preview.                                                          |
| [dsh-plugins.config.json](dsh-plugins.config.json)             | Development target and package scope.                                                                                              |
| [eslint.config.mjs](eslint.config.mjs)                         | Shared ESLint base configuration, imported by each plugin's `eslint.config.mjs`.                                                   |
| [tsconfig.base.json](tsconfig.base.json)                       | Shared strict TypeScript compiler options inherited by plugin configs.                                                             |
| [.github/workflows/regular.yml](.github/workflows/regular.yml) | Build, validation, lint and tests on branch pushes, including bundled Markdown changes.                                            |
| [.github/workflows/docs.yml](.github/workflows/docs.yml)       | Documentation checks for Markdown and root guides.                                                                                 |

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

Run these commands from the workspace root. `Safe` means agents may run a command without additional approval
when relevant to the task. See [workspace checks](docs/testing.md#workspace-checks) for coverage
and [focused tests](docs/testing.md#focused-tests) for package filters.

| Command                                         | Purpose                                                | Prerequisites and effects                              | Agent access |
| ----------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ | ------------ |
| `pnpm new <slug> --title "…" --description "…"` | Scaffold a plugin                                      | Creates and builds a package                           | Safe         |
| `pnpm build`                                    | Bundle runtime code                                    | Writes generated `lib/` files                          | Safe         |
| `pnpm clean`                                    | Remove generated output                                | Deletes coverage reports and plugin `lib/` directories | Safe         |
| `pnpm check`                                    | Run plugin and documentation checks                    | Requires a build                                       | Safe         |
| `pnpm check:plugin`                             | Validate plugin bundles                                | Requires a build                                       | Safe         |
| `pnpm check:docs`                               | Check local links, indexes, commands and compatibility | Reads the checkout without building                    | Safe         |
| `pnpm icon-preview [<slug> ...]`                | Compare icons                                          | Writes under `out/`                                    | Safe         |
| `pnpm format`                                   | Apply Prettier                                         | Rewrites files across the workspace                    | Safe         |
| `pnpm lint`                                     | Lint plugins and shared packages                       | No build required                                      | Safe         |
| `pnpm typecheck`                                | Check tooling, plugins and shared packages             | Requires built client bundles. Emits no files.         | Safe         |
| `pnpm test:source`                              | Run source tests                                       | No build required                                      | Safe         |
| `pnpm test:source --project <project>`          | Run one package's source tests or the tooling tests    | No build required                                      | Safe         |
| `pnpm test:artifact`                            | Test generated bundles                                 | Builds all plugins                                     | Safe         |
| `pnpm test:artifact --project <package>`        | Run one package's artifact tests                       | Builds all plugins before filtering tests              | Safe         |
| `pnpm test`                                     | Run source and artifact suites                         | Builds between suites                                  | Safe         |

Filter by package name, as in `pnpm test:source --project @dshai/github`. For workspace
tooling use `pnpm test:source --project tooling`.

## Before finishing

Use the [validation matrix](docs/testing.md#workspace-checks) for the task and follow the
[definition of done](docs/development.md#definition-of-done). Report what you verified and any gaps.
