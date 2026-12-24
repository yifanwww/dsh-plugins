# Testing plugins

Run commands from a [prepared checkout](development.md). Run `pnpm build` after installing or
changing source: generated runtime files are not committed. All six packages build and typecheck,
including the TypeScript host-only Skill creator; five also build browser bundles. All six run
Vitest projects registered by the root [vitest.config.ts](../vitest.config.ts); each plugin owns a
complete `vitest.config.ts`.

## Workspace checks

| Command             | What it checks                                                                                                                       | Limits and side effects                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format`       | Applies [Prettier](../.prettierrc.json) across the workspace.                                                                        | Writes files. Review the diff, then rerun to confirm it is stable. [Ignored paths](../.prettierignore) include generated runtime files. |
| `pnpm check`        | Runs `check:plugin`.                                                                                                                 | Requires built runtime files. Run `pnpm build` first.                                                                                   |
| `pnpm check:plugin` | [Inspects](../scripts/check-plugins.mjs) package structure, exports, patches, assets, locales and demo script syntax.                | Errors fail the command; warnings need review. No Loader row runs.                                                                      |
| `pnpm clean`        | Removes root `coverage/` and each plugin's `coverage/` and `lib/` directories.                                                       | Deletes generated outputs only. Rebuild with `pnpm build` before checks, tests or linking.                                              |
| `pnpm typecheck`    | Runs the root [`tsconfig.vitest.json`](../tsconfig.vitest.json) check, then `tsc --noEmit` per package, including its Vitest config. | Covers shared test support, plugin configs, and host, browser, and test code. Does not confirm runtime availability.                    |
| `pnpm test`         | Runs all six Vitest projects in one Vitest process.                                                                                  | Requires built runtime files for artifact-contract tests. Uses local fixtures and stand-ins; does not launch dsh.                       |

**For Markdown changes**, check relative links, heading fragments, images and package indexes,
including template paths after substitution. Verify copied commands against manifests and tags.
The plugin validator checks declared detail documents but has no general Markdown link check.
For a bundled skill body or Plugin Manager detail page, also check its runtime use.

The [pre-commit hook](../.husky/pre-commit) runs [lint-staged](../.lintstagedrc.json) to format
matching staged files. [Regular Jobs](../.github/workflows/regular.yml) runs on pushes except
when all paths match its exclusions for Markdown, root docs and `LICENSE`. On Ubuntu with Node 26,
the build job builds then typechecks. Separate check and test jobs each build from a fresh checkout
before running, because runtime files are not committed. The test job runs the projects through
`pnpm exec vitest run --coverage` and writes the report under `coverage/`; coverage has no local
script and remains report-only, with no threshold. CI does not run the hook or the Git History
browser demo as validation steps.

## Focused tests

Place source-level Vitest tests beside the source they cover, in
`plugins/<slug>/src/client/__tests__/` for browser code,
`plugins/<slug>/src/shared/__tests__/` for shared code and
`plugins/<slug>/src/host/__tests__/` for Host code. Tests inside `src/` import their source
modules directly. Put artifact tests that load generated output, such as `lib/client.js`, in
`plugins/<slug>/test/` instead. Test files use the `.test.ts` or `.test.tsx` suffix. The root
[vitest.config.ts](../vitest.config.ts) registers
`plugins/*/vitest.config.ts` as projects. Each plugin owns a `defineProject` config: its test glob,
Node environment, and any UI-primitives test alias stay local to that package. Project names default
to the package names, so root filtering uses `--project @dshai/github`. Coverage is root-level
because project configs do not support it; the root config aggregates V8 coverage over
`plugins/*/src` excluding `__tests__`, and CI is the only place that runs it. Most tests run in
Node. DOM tests start with
`// @vitest-environment jsdom` and use React Testing Library with real React, components, and jsdom;
[the shared primitives stand-in](../test-support/ui-primitives.tsx) replaces only what dsh supplies
from its runtime module table. Host and client build configs exclude `__tests__`. Each package's
Host type-check project covers `src/host/`, `src/shared/`, their tests and `vitest.config.ts`;
browser plugins add the corresponding client project for `src/client/`, shared source, client
tests and the package's `test/` directory. Both emit nothing, pass the tests
through strict `tsc`, import source through `.js` specifiers, and set `erasableSyntaxOnly`.
Browser plugins also type-check their client build config, which keeps browser source free of the
Node types tests need. A filtered
`pnpm --filter <package> typecheck` therefore checks that plugin's config too. The root
[tsconfig.vitest.json](../tsconfig.vitest.json) checks the root
Vitest config and test-support files as part of `pnpm typecheck`. Vitest transforms the tests, so
TSX needs no extra test runner setup. Use Vitest's `test` and `expect` APIs throughout; tests do
not import `node:assert`. The shared [`expectTruthy` helper](../test-support/assertions.ts) keeps
TypeScript narrowing when a truthy check guards later access. Source-level tests inside `src/`
import sibling source modules directly. Artifact-contract tests in `test/` import generated
`lib/client.js` and therefore require a build.
The workspace has no TypeScript path aliases, so the Vitest configs use Vite's relative resolution
without `vite-tsconfig-paths`. This example runs the GitHub package suite, one file, and the GitHub
project from the root.

```sh
pnpm --filter @dshai/github build
pnpm --filter @dshai/github test
pnpm --filter @dshai/github exec vitest run src/host/__tests__/host.test.ts
pnpm test --project @dshai/github
```

- **Host routes.** Supply a temporary storage directory and remove it in cleanup. Restore changed
  environment variables. Capture registered handlers and fake the subprocess service to assert
  arguments, failures and response bodies without using real sign-ins or repositories. These tests
  import Host source directly ([GitHub host tests](../plugins/github/src/host/__tests__/host.test.ts));
  the small [Host exports test](../plugins/github/src/host/__tests__/exports.test.ts) and its sibling
  [metadata test](../plugins/github/src/host/__tests__/metadata.test.ts) also import source directly.
- **Browser contracts.** Artifact tests in `test/`, such as the
  [GitHub client artifact test](../plugins/github/test/client-artifact.test.ts), load the generated script
  with a test module loader and check the module id, module-table dependencies, and bundled
  stylesheet metadata. Behavior tests under `src/client/__tests__/` import source directly: the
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
