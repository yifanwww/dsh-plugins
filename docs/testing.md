# Testing plugins

Run commands from a [prepared checkout](development.md). The starter is outside the pnpm
workspace and the Vitest project list. Its scripts and tests join the workspace once `pnpm new`
copies it into `plugins/<slug>/`.

## Workspace checks

Use every applicable row. Run the full sequence in order. `pnpm build` comes first because
`pnpm check` validates generated runtime files; `pnpm test` and `pnpm typecheck` read source and
need no build.

| Task                  | Verification                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Read-only review      | Compare docs, source and configuration. Report evidence without rewriting files.                                                     |
| Prose only            | Check formatting, run `pnpm check:docs` and verify changed examples. No profile changes.                                             |
| Bundled Markdown      | Treat skill bodies and Plugin Manager detail pages as runtime assets. Run the full sequence and the live check.                      |
| Plugin or tooling     | Run the full sequence. Verify changed plugin behavior in dsh.                                                                        |
| Shared runtime code   | Run the full sequence and verify each affected consumer.                                                                             |
| UI or bundle behavior | Include the [live check](#live-check). Verify `application: "applied"`, the active row and the changed interaction.                  |
| Release preparation   | Also verify metadata, the history-derived changelog and package contents against the [release conventions](conventions.md#releases). |

```sh
pnpm build
pnpm lint
pnpm test
pnpm typecheck
pnpm check
```

Check formatting with `pnpm exec prettier --check <changed-files>`. When using `pnpm format`,
review the diff and confirm a second pass makes no further edits.

| Command             | What it checks                                                                                                                                                                        | Limits and side effects                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format`       | Applies [Prettier](../.prettierrc.json) across the workspace.                                                                                                                         | Writes files. Review the diff, then rerun to confirm it is stable. [Ignored paths](../.prettierignore) include generated runtime files.             |
| `pnpm check:docs`   | [Checks](../scripts/check-docs.mjs) local Markdown links, images, headings, plugin indexes, lifecycle stages, package privacy, pending releases, root script examples and dsh ranges. | Uses Git to include tracked and new non-ignored Markdown. Skips remote URLs and filtered package commands.                                          |
| `pnpm check`        | Runs `check:plugin`, then `check:docs` if plugin validation passes.                                                                                                                   | Requires built runtime files. Run `pnpm build` first.                                                                                               |
| `pnpm check:plugin` | [Inspects](../scripts/check-plugins.mjs) package structure, exports, patches, assets, locales, browser test environment suffixes and demo script syntax.                              | Errors fail the command; warnings need review. No Loader row runs.                                                                                  |
| `pnpm clean`        | Removes root `coverage/` and each plugin's `coverage/` and `lib/` directories.                                                                                                        | Deletes generated outputs only. Rebuild with `pnpm build` before plugin validation, linking or packing.                                             |
| `pnpm typecheck`    | Checks [root tooling](../tsconfig.vitest.json), then each plugin and shared package's type-check projects.                                                                            | Needs no build. Emits no files and cannot confirm runtime availability.                                                                             |
| `pnpm lint`         | Runs the effective-config check, then each plugin's and shared package's `lint` script, excluding the starter.                                                                        | Needs no build. Checks that each source kind gets its ESLint layer, [runtime imports](conventions.md#runtime-imports) and browser use of Node APIs. |
| `pnpm test`         | Runs the plugin and shared-package tests in one Vitest process.                                                                                                                       | Needs no build. Accepts filters or coverage. Uses local fixtures and stand-ins. Does not launch dsh.                                                |

For Markdown changes, also verify template paths after substitution and copied commands against
package manifests and tags. The link checker can find a missing target, but a working link
can still lead to an outdated claim. Compare command descriptions with the scripts and workflows.

### Checks that need manual review

- Compare the [lifecycle stage](lifecycle.md#what-the-stage-controls) with the intended scope.
  The checker catches missing or duplicate slugs, unknown stages and package mismatches. It
  cannot verify the decision to change support or whether a first publication succeeded.
- Check [helper dependencies](conventions.md#dependencies) in the changed manifests and follow
  production imports into shared packages. Lint covers the [runtime import rules](conventions.md#runtime-imports).
  It leaves [test helper imports](tech-debt.md#private-helpers-in-runtime-code) to review.
- Compare the published file list with assets read at runtime. A source test can read a file
  that the installed plugin lacks, as the [skill body example](tech-debt.md#skill-body-in-the-published-package)
  illustrates.

### Hooks and CI

The [pre-commit hook](../.husky/pre-commit) runs [lint-staged](../.lintstagedrc.json) to format
matching staged files. The hook and Git History browser demo run locally only.

Two workflows cover branch pushes on Ubuntu with Node 26.

- [Documentation](../.github/workflows/docs.yml) runs `pnpm check:docs` on every branch push,
  including code-only changes. It needs no build.
- [Regular Jobs](../.github/workflows/regular.yml) runs for changes outside Markdown, root `docs/`
  and `LICENSE`. Plugin assets (`plugins/*/assets/**`) also trigger it, so edits to the
  [bundled skill](../plugins/skill-creator/assets/skill-creator.md) or
  [detail artwork](../plugins/composer-focus/assets/DETAIL.md) run the build, lint and test jobs.
  The build job runs `build`, `check:plugin` and `typecheck` in order. The lint job runs `pnpm run lint`.
  The test job runs `pnpm run test --coverage` and writes the report to `coverage/` with
  no threshold.

## Focused tests

Place Vitest tests beside the source they cover, in
`plugins/<slug>/src/client/__tests__/` for browser code,
`plugins/<slug>/src/shared/__tests__/` for shared code and
`plugins/<slug>/src/host/__tests__/` for Host code, and `packages/<name>/src/__tests__/` for
private shared-package code. Tests inside `src/` import their source modules directly. Test files
use the `.test.ts` or `.test.tsx` suffix. Browser tests under `src/client/__tests__/` also
declare their environment in the filename: `.jsdom.test.ts` or `.jsdom.test.tsx` for DOM tests,
and `.node.test.ts` for DOM-free tests that run under Node. The root
[vitest.config.ts](../vitest.config.ts) registers `plugins/*/vitest.config.ts` and
`packages/*/vitest.config.ts` as projects. Each plugin and shared package with tests owns a complete
`defineProject` config: its test glob, test environment, and any UI-primitives test alias stay local
to that package. Browser plugins split that config by environment: a `jsdom` subproject runs
`src/client/**/__tests__/**/*.jsdom.test.{ts,tsx}` under jsdom, and a `node` subproject runs
`src/{host,shared}/**/__tests__/**/*.test.ts` together with
`src/client/**/__tests__/**/*.node.test.ts` under Node. `pnpm check:plugin` rejects browser
test files without one of those environment suffixes. Root filtering uses the package name and
selects both subprojects, as in `pnpm test --project @dshai/github`. Host-only plugins and shared
packages keep a single Node project; the settings package sets `environment: 'jsdom'` for its whole
project. Every project sets `pool: 'threads'` to avoid spawning a child process per test file; a
project that needs process-level APIs or a non-thread-safe native addon should use `pool: 'forks'`.
Coverage is root-level because project configs do not support it; the root config aggregates V8
coverage over `plugins/*/src` and `packages/*/src` excluding `__tests__`, and CI runs it with
`pnpm run test --coverage`. DOM tests use React Testing Library with real React, components, and jsdom;
[the shared primitives stand-in](../packages/test-support/src/ui-primitives.tsx) replaces only what dsh supplies
from its runtime module table; its exports take their prop types from the installed DSH package.
The Host type-check project covers `src/host/`, `src/shared/` and
their tests; browser plugins
add the corresponding client project for `src/client/`, shared source and client tests. Every
plugin also has a `tsconfig.vitest.json` project covering its Vitest config. These type-check
projects emit nothing, pass the tests through strict `tsc`, import source through `.js` specifiers,
and set `erasableSyntaxOnly`.
`packages/host` follows the same editor solution-file pattern: its `tsconfig.json` references
`tsconfig.host.json` for source and tests and
`tsconfig.vitest.json` for its Vitest config; the `typecheck` script invokes those projects
directly. `packages/settings` has a browser `tsconfig.client.json` for its TSX source and
jsdom tests, plus a `tsconfig.vitest.json` for its Vitest config; its `typecheck` script invokes
both. `packages/test-support` has one
`tsconfig.json` extending the root Vitest project for its test helpers.
`tsconfig.client.json` is the single browser type-check project: it includes client source and
client tests together, so the Node types those tests need are present for both.
[build-client.mjs](../scripts/build-client.mjs) also reads that config for the TypeScript options
esbuild supports, but esbuild does not type-check. Each plugin's `eslint.config.mjs` composes the
host, client, shared and test layers from the root [shared ESLint config](../eslint.base.config.mjs)
for the source layout it owns; host-only plugins omit the client layer. Its `lint` script runs
ESLint over the package. The root `pnpm lint` first runs
[the layer check](../scripts/check-eslint-config.mjs), which reads each package's effective
configuration and fails when a probe file lacks its expected boundary rules, then lints every
package. See [runtime imports](conventions.md#runtime-imports) for the enforced boundaries and
their limits. Use `pnpm --filter <package> lint` to lint one plugin or
`pnpm --filter <package> typecheck` to check its TypeScript projects. Each plugin's
`tsconfig.vitest.json` extends the root [tsconfig.vitest.json](../tsconfig.vitest.json); the root
project checks the root Vitest config as part of `pnpm typecheck`;
shared packages are checked by their own `typecheck` scripts. Vitest transforms the tests, so TSX
needs no extra test runner setup.
Use Vitest's `test` and `expect` APIs throughout; tests do not import `node:assert`. The shared
[`expectTruthy` helper](../packages/test-support/src/assertions.ts) keeps TypeScript narrowing when a truthy
check guards later access. The workspace has no TypeScript path aliases, so the Vitest configs use
Vite's relative resolution without `vite-tsconfig-paths`. These commands run the GitHub suite, one
test file, and the GitHub project from the root.

```sh
pnpm --filter @dshai/github test
pnpm --filter @dshai/github exec vitest run src/host/__tests__/host.test.ts
pnpm test --project @dshai/github
```

Pass `--project` or `--coverage` to `pnpm test`; pnpm forwards those arguments to Vitest.

- **Overlapping requests.** Control completion order with deferred replies. Start the older
  read, complete the newer operation, then resolve or reject the first read. Assert the
  visible result and error state after each step. The
  [notification settings example](tech-debt.md#notification-settings-after-a-save) shows why
  waiting for a fixed delay can miss a failure.
- **Host routes.** Prefer mocking filesystem access with an in-memory stand-in, as in the
  [OS Notifications host tests](../plugins/os-notify/src/host/__tests__/host.test.ts). If mocking
  is not enough, ask the developer before using a temporary storage directory, and remove it in
  cleanup. Restore changed environment variables. Capture registered handlers and fake the
  subprocess service to assert arguments, failures and response bodies without using real
  sign-ins or repositories. These tests import Host source directly
  ([GitHub host tests](../plugins/github/src/host/__tests__/host.test.ts));
  the small [Host exports test](../plugins/github/src/host/__tests__/exports.test.ts) and its sibling
  [metadata test](../plugins/github/src/host/__tests__/metadata.test.ts) also import source directly.
- **Browser behavior.** Behavior tests under `src/client/__tests__/` import source directly: the
  [Composer focus keydown tests](../plugins/composer-focus/src/client/__tests__/client-behavior.node.test.ts)
  drive the listener against stubbed Client services, and its
  [jsdom test](../plugins/composer-focus/src/client/__tests__/focus-dom.jsdom.test.ts) dispatches real DOM
  keyboard events. Only a live editor can show where Chromium inserts text. Verify generated
  bundles through the [live check](#live-check) rather than searching generated JavaScript or
  stylesheet text in tests.
- **State and rendering.** Use deterministic inputs for
  [graph geometry](../plugins/git-history/src/client/__tests__/graph-layout.node.test.ts).
  Client components render through React Testing Library in jsdom, including the
  [Git History panel memory](../plugins/git-history/src/client/__tests__/panel-memory.jsdom.test.tsx) and
  [commit detail](../plugins/git-history/src/client/__tests__/commit-detail.jsdom.test.tsx) tests, so future
  effects and interactions stay in the same environment. Real React/jsdom tests drive the
  [OS Notifications settings form](../plugins/os-notify/src/client/__tests__/settings-form.jsdom.test.tsx),
  [Git History settings form](../plugins/git-history/src/client/__tests__/settings-form.jsdom.test.tsx),
  [GitHub repositories](../plugins/github/src/client/__tests__/repositories-home.jsdom.test.tsx), and
  [Plugins page](../plugins/settings-plugins/src/client/__tests__/page.jsdom.test.tsx). Use the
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
