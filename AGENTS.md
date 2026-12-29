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
- **Check the plugin's stage.** Read [plugin-lifecycle.json](plugin-lifecycle.json) before planning
  work. Follow the [lifecycle guide](docs/lifecycle.md) when scope or support changes.
- **Never edit generated runtime files.** Change runtime code under `src/` and regenerate `lib/`
  with `pnpm build`. Build before plugin validation, linking or packing. Never clean as a build step.
- **Keep plugin assets in `assets/`.** Put files a plugin displays or reads at runtime,
  including Plugin Manager detail documents, their images and bundled skill bodies, under
  `plugins/<slug>/assets/`; keep developer notes in `docs/`. Follow the
  [package layout](docs/conventions.md#package-layout).
- **Try DSH's built-in icons first.** For client UI, check
  `@deepseek-ai/dsh-client-ui-primitives` for a matching glyph before drawing or sharing a custom
  icon. Create custom artwork only when no built-in fits, following
  [icon conventions](docs/conventions.md#icons). Plugin Manager `icon.svg` remains package artwork.
- **Keep changelogs release-only.** Record plugin slugs that need a release in
  `pending-releases.json`. Leave package versions and `CHANGELOG.md` unchanged until release
  preparation, which derives the dated changelog section from the changes since the last release
  and removes the slug. For `0.x` versions, bump minor only for breaking changes and patch
  otherwise. Before tagging or pushing a release, get the developer's approval of the new version
  and changelog. Follow the [release conventions](docs/conventions.md#releases). List only
  publishable plugins in the root README catalog; keep private plugins in this agent map.
- **Keep guidance current.** Follow the [architecture map](ARCHITECTURE.md#choosing-a-plugin-boundary)
  to the owning guide. Record [intent, decisions and open questions](.agents/skills/maintain-documents/SKILL.md#documenting-a-design)
  there, even before implementation. Revisit proposals as evidence arrives. Update the guide
  and its pointers when design, behavior, commands or boundaries change. Verify current claims
  against the code and flag unmet requirements.
- **Learn from recurring mistakes.** Trace why the guidance or checks missed a repeated mistake
  or lasting correction. Make the smallest fix in scope, preferably a reliable check for an
  objective rule. Keep one-off requests local and flag uncertain policy changes for a decision.

## Source map

| Path                                                           | Responsibility                                                                                                                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [plugins/](plugins/)                                           | One `@dshai/<slug>` package per directory, with its own manifest, patch, code, tests and user docs.                                |
| [packages/](packages/)                                         | Private, source-only helpers shared by plugins; runtime helpers are bundled, test helpers are test-only, and neither is published. |
| [plugin-lifecycle.json](plugin-lifecycle.json)                 | Current proposals and plugin packages grouped by development stage. Remove the slug on deletion.                                   |
| [pending-releases.json](pending-releases.json)                 | Plugin slugs waiting for a release; remove each slug when releasing.                                                               |
| [templates/plugin/](templates/plugin/)                         | Starter copied by [new-plugin.mjs](scripts/new-plugin.mjs). Use brace placeholders such as `{{TITLE}}` in Markdown.                |
| [scripts/](scripts/)                                           | Scaffolding, Host and browser builds, plugin validation, the ESLint layer check and icon preview.                                  |
| [dsh-plugins.config.json](dsh-plugins.config.json)             | Development target and package scope.                                                                                              |
| [eslint.base.config.mjs](eslint.base.config.mjs)               | Shared ESLint layers composed by plugins and private helper packages.                                                              |
| [tsconfig.base.json](tsconfig.base.json)                       | Shared strict TypeScript compiler options inherited by plugin configs.                                                             |
| [.github/workflows/regular.yml](.github/workflows/regular.yml) | Build, plugin checks, lint and tests on [matching branch pushes](docs/testing.md#hooks-and-ci), including bundled Markdown.        |
| [.github/workflows/docs.yml](.github/workflows/docs.yml)       | Documentation checks on every branch push.                                                                                         |

## Shared documents

| File                                                               | When to Read                                                                                         |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [README](README.md)                                                | Finding a plugin, its install command or the development prerequisites.                              |
| [Architecture](ARCHITECTURE.md)                                    | Designing a feature, finding its owner or changing runtime boundaries and persistence.               |
| [Lifecycle](docs/lifecycle.md)                                     | Proposing a plugin, assessing release readiness, changing support or retiring a plugin.              |
| [Development](docs/development.md)                                 | Creating, linking, reloading or removing a plugin, or checking the definition of done.               |
| [Testing](docs/testing.md)                                         | Choosing checks, adding fixtures, verifying a UI change or reporting gaps in evidence.               |
| [Conventions](docs/conventions.md)                                 | Naming files and rows, choosing icons, bundling dependencies, editing metadata or cutting a release. |
| [Reliability](docs/reliability.md)                                 | Upgrading dsh, debugging activation, or handling unavailable services and failed requests.           |
| [Quality](docs/quality.md)                                         | Comparing plugin and infrastructure risks or reassessing an area after a material change.            |
| [Technical debt](docs/tech-debt.md)                                | Recording a verified gap, finding evidence for a fix or closing an item.                             |
| [dsh reference](docs/references/plugin-development-notes.md)       | Checking dsh API names, patch precedence, module loading or historical install observations.         |
| [Plugin documentation](.agents/skills/maintain-documents/SKILL.md) | Applying dsh conventions to the plugin catalog, guides, READMEs, artwork, templates and changelogs.  |

## Plugin documents

Read the plugin README for user-visible behavior. Keep implementation details with the plugin.
Only the root has `AGENTS.md` and `ARCHITECTURE.md`.

| File                                                                                                           | When to Read                                                                                              |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [Command palette](plugins/command-palette/README.md) · [Design](plugins/command-palette/docs/design.md)        | Planning the palette's shortcut, view navigation, commands or session search.                             |
| [Composer focus](plugins/composer-focus/README.md)                                                             | Changing keyboard routing, IME behavior or [detail artwork](plugins/composer-focus/assets/DETAIL.md).     |
| [Find](plugins/find/README.md) · [Find design](plugins/find/docs/find-in-page.md)                              | Changing conversation or file Find, matching, highlights, shortcut handling or proposed reading surfaces. |
| [Git History](plugins/git-history/README.md) · [History and preview](plugins/git-history/docs/history.md)      | Changing Git reads, pagination, view memory, graph layout or demo fixtures.                               |
| [GitHub](plugins/github/README.md) · [Requests](plugins/github/docs/requests.md)                               | Changing repository access, CLI errors, item filtering or rendered content.                               |
| [Mermaid](plugins/mermaid/README.md)                                                                           | Changing Mermaid fence rendering, its runtime route or theme handling.                                    |
| [OS Notifications](plugins/os-notify/README.md) · [Notifications](plugins/os-notify/docs/notifications.md)     | Changing session transitions, permissions, preference storage or migration.                               |
| [Plugin settings](plugins/settings-plugins/README.md) · [Cards](plugins/settings-plugins/docs/cards.md)        | Adding a settings card or changing the page's lifetime.                                                   |
| [Skill creator](plugins/skill-creator/README.md) · [Skill body](plugins/skill-creator/assets/skill-creator.md) | Changing catalog registration, invocation or the instructions delivered to dsh.                           |

## Commands

Run these commands from the workspace root. `Safe` means agents may run a command without additional approval
when relevant to the task. See [workspace checks](docs/testing.md#workspace-checks) for coverage
and [focused tests](docs/testing.md#focused-tests) for package filters.

| Command                                         | Purpose                                                | Prerequisites and effects                              | Agent access |
| ----------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ | ------------ |
| `pnpm new <slug> --title "…" --description "…"` | Scaffold a plugin                                      | Creates, registers and builds a private plugin         | Safe         |
| `pnpm build`                                    | Bundle runtime code                                    | Writes generated `lib/` files                          | Safe         |
| `pnpm clean`                                    | Remove generated output                                | Deletes coverage reports and plugin `lib/` directories | Safe         |
| `pnpm check`                                    | Run plugin and documentation checks                    | Requires a build                                       | Safe         |
| `pnpm check:plugin`                             | Validate plugin bundles                                | Requires a build                                       | Safe         |
| `pnpm check:docs`                               | Check local links, indexes, commands and compatibility | Reads the checkout without building                    | Safe         |
| `pnpm icon-preview [<slug> ...]`                | Compare icons                                          | Writes under `out/`                                    | Safe         |
| `pnpm format`                                   | Apply Prettier                                         | Rewrites files across the workspace                    | Safe         |
| `pnpm lint`                                     | Lint plugins and shared packages                       | No build required                                      | Safe         |
| `pnpm typecheck`                                | Check tooling, plugins and shared packages             | Needs no build. Emits no files.                        | Safe         |
| `pnpm test`                                     | Run all tests                                          | No build required                                      | Safe         |
| `pnpm test --project <project>`                 | Run one package's tests                                | No build required                                      | Safe         |

Filter by package name, as in `pnpm test --project @dshai/github`.

## Before finishing

Use the [validation matrix](docs/testing.md#workspace-checks) for the task and follow the
[definition of done](docs/development.md#definition-of-done). Report what you verified and any gaps.
