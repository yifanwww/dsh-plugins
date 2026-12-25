# Testing plugins

Run commands from a [prepared checkout](development.md). The starter is outside the pnpm
workspace and both Vitest project lists. Its scripts and tests join the workspace once
`pnpm new` copies it into `plugins/<slug>/`.

## Workspace checks

Use every applicable row. The full sequence below relies on the artifact suite to build
the plugins before `pnpm check` needs them.

| Task                  | Verification                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Read-only review      | Compare docs, source and configuration. Report evidence without rewriting files.                                    |
| Prose only            | Check formatting, run `pnpm check:docs` and verify changed examples. No profile changes.                            |
| Plugin or tooling     | Run the full sequence. Verify changed plugin behavior in dsh.                                                       |
| Shared runtime code   | Run the full sequence and verify each affected consumer.                                                            |
| UI or bundle behavior | Include the [live check](#live-check). Verify `application: "applied"`, the active row and the changed interaction. |
| Release preparation   | Also verify metadata, changelog and package contents against the [release conventions](conventions.md#releases).    |

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm check
```

Check formatting with `pnpm exec prettier --check <changed-files>`. When using `pnpm format`,
review the diff and confirm a second pass makes no further edits.

| Command              | What it checks                                                                                                                                                | Limits and side effects                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm format`        | Applies [Prettier](../.prettierrc.json) across the workspace.                                                                                                 | Writes files. Review the diff, then rerun to confirm it is stable. [Ignored paths](../.prettierignore) include generated runtime files.    |
| `pnpm check:docs`    | [Checks](../scripts/check-docs.mjs) local Markdown links, images, heading fragments, plugin indexes, pending note names, root script examples and dsh ranges. | Uses Git to include tracked and new non-ignored Markdown. Skips remote URLs and filtered package commands.                                 |
| `pnpm check`         | Runs `check:plugin`, then `check:docs` if plugin validation passes.                                                                                           | Requires built runtime files. Run `pnpm build` first.                                                                                      |
| `pnpm check:plugin`  | [Inspects](../scripts/check-plugins.mjs) package structure, exports, patches, assets, locales and demo script syntax.                                         | Errors fail the command; warnings need review. No Loader row runs.                                                                         |
| `pnpm clean`         | Removes root `coverage/` and each plugin's `coverage/` and `lib/` directories.                                                                                | Deletes generated outputs only. Rebuild with `pnpm build` before plugin validation, linking or packing.                                    |
| `pnpm typecheck`     | Runs the root [`tsconfig.vitest.json`](../tsconfig.vitest.json) check, then each package's type-check projects, including its `tsconfig.vitest.json`.         | Covers shared test support, plugin configs, and host, browser, and test code. Does not confirm runtime availability.                       |
| `pnpm lint`          | Runs each plugin's and shared package's `lint` script, excluding the starter.                                                                                 | Needs no build. Rejects Node built-ins in client/shared code outside `__tests__`; it is a lint boundary, not a type-environment guarantee. |
| `pnpm test:source`   | Runs every plugin and shared-package source-level Vitest project in one Vitest process.                                                                       | Needs no build. Uses local fixtures and stand-ins; does not launch dsh.                                                                    |
| `pnpm test:artifact` | Builds all packages, then runs the artifact-contract projects in one Vitest process.                                                                          | Uses generated client and Host artifacts; does not launch dsh.                                                                             |
| `pnpm test`          | Runs `test:source`, then `test:artifact` (which builds first).                                                                                                | Covers both suites. Pass filters or coverage to the specific script, not this composed command.                                            |

For Markdown changes, also verify template paths after substitution and copied commands against
package manifests and tags. Check bundled skill bodies and Plugin Manager detail pages in dsh.

The [pre-commit hook](../.husky/pre-commit) runs [lint-staged](../.lintstagedrc.json) to format
matching staged files. [Regular Jobs](../.github/workflows/regular.yml) runs on pushes except
when all paths match its exclusions for Markdown, root docs and `LICENSE`. On Ubuntu with Node 26,
the build job runs `build`, `check` and `typecheck` in order. The lint job runs `pnpm run lint`.
The test job runs `pnpm run test:source --coverage` and writes the report to `coverage/`,
then runs `pnpm run test:artifact`. Coverage has no threshold. The pre-commit hook and Git History
browser demo run locally only.

## Focused tests

Place source-level Vitest tests beside the source they cover, in
`plugins/<slug>/src/client/__tests__/` for browser code,
`plugins/<slug>/src/shared/__tests__/` for shared code and
`plugins/<slug>/src/host/__tests__/` for Host code, and `packages/<name>/src/__tests__/` for
private shared-package code. Tests inside `src/` import their source modules directly. Put artifact
tests that load generated output, such as `lib/client.js` or `lib/host/index.js`, in
`plugins/<slug>/test/` instead. Test files use the `.test.ts` or `.test.tsx` suffix. The root
[vitest.source.config.ts](../vitest.source.config.ts) registers
`plugins/*/vitest.source.config.ts` and `packages/*/vitest.source.config.ts` as projects, and the root
[vitest.artifact.config.ts](../vitest.artifact.config.ts) registers browser plugins'
`plugins/*/vitest.artifact.config.ts`. Each plugin and shared package owns a complete source
`defineProject` config, and each browser plugin owns a matching artifact config: its test glob, Node environment, and any
UI-primitives test alias stay local to that package. Project names default to the package names, so
root filtering uses `--project @dshai/github` on the chosen script. Coverage is root-level because
project configs do not support it; the root source config aggregates V8 coverage over
`plugins/*/src` and `packages/*/src` excluding `__tests__`, and CI runs it with
`pnpm run test:source --coverage`. Most
tests run in Node. DOM tests start with
`// @vitest-environment jsdom` and use React Testing Library with real React, components, and jsdom;
[the shared primitives stand-in](../test-support/ui-primitives.tsx) replaces only what dsh supplies
from its runtime module table. The Host type-check project covers `src/host/`, `src/shared/` and
their source tests; browser plugins
add the corresponding client project for `src/client/`, shared source and client tests. Every
plugin also has a `tsconfig.vitest.json` project covering its Vitest configs; browser plugins
include their `test/` artifact tests there too. These type-check projects emit nothing, pass the
tests through strict `tsc`, import source through `.js` specifiers, and set `erasableSyntaxOnly`.
`packages/host-http` follows the same editor solution-file pattern: its `tsconfig.json`
references `tsconfig.host.json` for source and tests and `tsconfig.vitest.json` for its Vitest
config; the `typecheck` script invokes those projects directly.
`tsconfig.client.json` is the single browser type-check project: it includes client source and
client tests together, so the Node types those tests need are present for both.
[build-client.mjs](../scripts/build-client.mjs) also reads that config for the TypeScript options
esbuild supports, but esbuild does not type-check. Each plugin's
`eslint.config.mjs` imports the root [shared ESLint config](../eslint.config.mjs), and its `lint`
script runs ESLint over the package. Browser production code under `src/client/` and `src/shared/`
is rejected for Node built-in imports, Node-only globals and dynamic Node imports outside
`__tests__`. A filtered `pnpm --filter <package> lint` therefore checks that plugin on its own,
and `pnpm lint` runs plugins and shared packages. A filtered
`pnpm --filter <package> typecheck` likewise checks that plugin's configs. Each plugin's
`tsconfig.vitest.json` extends the root [tsconfig.vitest.json](../tsconfig.vitest.json); the root
project checks the root Vitest configs and test-support files as part of `pnpm typecheck`. Vitest
transforms the tests, so TSX needs no extra test runner setup.
Use Vitest's `test` and `expect` APIs throughout; tests do not import `node:assert`. The shared
[`expectTruthy` helper](../test-support/assertions.ts) keeps TypeScript narrowing when a truthy
check guards later access. Source-level tests inside `src/` import sibling source modules directly.
Artifact-contract tests in `test/` import generated `lib/client.js` or `lib/host/index.js` and therefore require a build;
`pnpm run test:artifact` builds first. The workspace has no TypeScript path aliases, so the Vitest
configs use Vite's relative resolution without `vite-tsconfig-paths`. This example runs the GitHub
source and artifact suites, one file, and the GitHub source and artifact projects from the root.

```sh
pnpm --filter @dshai/github test:source
pnpm --filter @dshai/github test:artifact
pnpm --filter @dshai/github exec vitest run --config vitest.source.config.ts src/host/__tests__/host.test.ts
pnpm test:source --project @dshai/github
pnpm test:artifact --project @dshai/github
```

Pass `--project` or `--coverage` to `test:source` or `test:artifact`, not to the composed `test`
script: pnpm appends those arguments to the final command only.

- **Host routes.** Supply a temporary storage directory and remove it in cleanup, or replace
  `node:fs/promises` with an in-memory mock when real filesystem behavior is not under test
  ([OS Notifications host tests](../plugins/os-notify/src/host/__tests__/host.test.ts)). Restore
  changed environment variables. Capture registered handlers and fake the subprocess service to
  assert arguments, failures and response bodies without using real sign-ins or repositories. These
  tests import Host source directly ([GitHub host tests](../plugins/github/src/host/__tests__/host.test.ts));
  the small [Host exports test](../plugins/github/src/host/__tests__/exports.test.ts) and its sibling
  [metadata test](../plugins/github/src/host/__tests__/metadata.test.ts) also import source directly.
- **Browser contracts.** Artifact tests in `test/`, such as the
  [GitHub client artifact test](../plugins/github/test/client-artifact.test.ts), load the generated script
  with a test module loader and check the module id, module-table dependencies, and bundled
  stylesheet metadata. Keep these assertions to that loader contract: the bundle loads and registers,
  its module-table requests match, and `meta()` exposes non-empty `client.css` text. Exercise routes,
  icons and CSS declarations in source-level or browser tests instead of searching generated
  JavaScript or stylesheet text. Behavior tests under `src/client/__tests__/` import source directly: the
  [Composer focus keydown tests](../plugins/composer-focus/src/client/__tests__/client-behavior.test.ts)
  drive the listener against stubbed Client services, and its
  [jsdom test](../plugins/composer-focus/src/client/__tests__/focus-dom.test.ts) dispatches real DOM
  keyboard events. Only a live editor can show where Chromium inserts text.
- **State and rendering.** Use deterministic inputs for
  [graph geometry](../plugins/git-history/src/client/__tests__/graph-layout.test.ts).
  [Static React rendering](../plugins/git-history/src/client/__tests__/panel-memory.test.ts) checks the first
  paint before effects. Real React/jsdom tests drive the
  [OS Notifications card](../plugins/os-notify/src/client/__tests__/settings-card.test.tsx),
  [Git History settings](../plugins/git-history/src/client/__tests__/settings-card.test.tsx),
  [GitHub repositories](../plugins/github/src/client/__tests__/repositories-home.test.tsx), and
  [Plugins page](../plugins/settings-plugins/src/client/__tests__/page.test.tsx). Use the
  [Chromium preview](../plugins/git-history/docs/history.md#browser-preview) for measured layout and
  automatic pagination.
- **Skill content.** [Provider tests](../plugins/skill-creator/src/host/__tests__/skill.test.ts) check
  the candidate, catalog limit and loaded body. They cannot predict whether a model selects it.

## Live check

1. [Verify the linked bundle](development.md#link-a-checkout). When available, use
   `cordis_inspect` to inspect the relevant service or `Slots.listSubTree` for a connected page.
   A registered slot alone cannot establish that the component renders.
2. Follow the plugin README's main interaction. Check the visible result and one affected
   control or recovery path. For example, expand a commit and confirm the graph follows the
   taller row, or trigger a test notification and check the operating system actually displays it.
3. For visual changes capture the affected surface and check both themes. After a fix repeat
   the changed path. Avoid changing unrelated settings or waiting through cases covered by fixtures.
4. Report the dsh version and distinguish installation, registration, rendering and feature
   behavior. Record unavailable checks explicitly.

See also [development](development.md#definition-of-done) and [troubleshooting](reliability.md).
