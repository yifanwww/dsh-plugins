# Testing plugins

Run commands from a [prepared checkout](development.md). The workspace delegates to scripts
defined in each plugin's manifest. All six packages build and typecheck, including the
TypeScript host-only Skill creator; five also build browser bundles. All six run Node tests.

## Workspace checks

| Command             | What it checks                                                                                                                                                      | Limits and side effects                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format`       | Applies [Prettier](../.prettierrc.json) across the workspace.                                                                                                       | Writes files. Review the diff, then rerun to confirm it is stable. [Ignored paths](../.prettierignore) include generated runtime files. |
| `pnpm check`        | Runs `check:build` before `check:plugin`.                                                                                                                           | Stops if generated runtime code is stale. Rebuild only the affected package and review the change.                                      |
| `pnpm check:build`  | Rebuilds each participating client in memory and each TypeScript Host in a temporary directory, then compares the exact output.                                     | Does not write runtime files or load the module in dsh.                                                                                 |
| `pnpm check:plugin` | [Inspects](../scripts/check-plugins.mjs) package layouts, exports, ranges, patches, client IDs, icons, locales, detail images, runtime file coverage and JS syntax. | Errors fail the command. Warnings such as TODO translations still need review. It does not execute a Loader row.                        |
| `pnpm typecheck`    | Runs `tsc --noEmit` in participating packages.                                                                                                                      | Checks local TypeScript declarations and pinned DSH type packages where used. Does not confirm runtime availability.                    |
| `pnpm test`         | Runs each package's `node --test` script.                                                                                                                           | Uses local fixtures and stand-ins. Does not launch dsh.                                                                                 |

**For Markdown changes**, check relative links, heading fragments, images and package indexes,
including template paths after substitution. Verify copied commands against manifests and tags.
The plugin validator checks declared detail documents but has no general Markdown link check.
For a bundled skill body or Plugin Manager detail page, also check its runtime use.

The [pre-commit hook](../.husky/pre-commit) runs [lint-staged](../.lintstagedrc.json) to format
matching staged files. [Regular Jobs](../.github/workflows/regular.yml) runs on pushes except
when all paths match its exclusions for Markdown, root docs and `LICENSE`. On Ubuntu with Node 26,
one job builds then typechecks. Separate jobs run checks and tests on fresh checkouts, so a CI
build cannot hide stale committed output from the check job. CI does not run the hook or the
Git History browser demo as validation steps.

## Focused tests

Place Node tests in `plugins/<slug>/test/*.test.mjs`, following the existing `node:test` and
`node:assert/strict` examples. The package scripts use Node's default discovery. Rebuild first
when testing a compiled client. This example runs the GitHub suite and then just its host tests.

```sh
pnpm --filter @dshai/github build
pnpm --filter @dshai/github test
node --test plugins/github/test/host.test.mjs
```

- **Host routes.** Supply a temporary storage directory and remove it in cleanup. Restore changed
  environment variables. Capture registered handlers and fake the subprocess service to assert
  arguments, failures and response bodies without using real sign-ins or repositories.
  See [GitHub host tests](../plugins/github/test/host.test.mjs).
- **Browser contracts.** Load the generated script with a test module loader. Drive the observable
  event and assert effects, including disposal. [Composer focus](../plugins/composer-focus/test/client.test.mjs)
  checks whether focus was requested. Only a live editor can show where Chromium inserts text.
- **State and rendering.** Use deterministic inputs for [graph geometry](../plugins/git-history/test/graph-layout.test.mjs).
  [Static React rendering](../plugins/git-history/test/panel-memory.test.mjs) checks the first
  paint before effects. Use the [Chromium preview](../plugins/git-history/docs/history.md#browser-preview)
  for measured layout and automatic pagination.
- **Skill content.** [Provider tests](../plugins/skill-creator/test/skill.test.mjs) check the
  candidate, catalog limit and loaded body. They cannot predict whether a model selects it.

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
