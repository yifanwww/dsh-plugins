# Technical debt

Track confirmed gaps that need follow-up across changes. Start with the user-visible settings
issue below. The packaging gaps affect future changes to independently installed plugins.

## Notification settings after a save

The [notification store](../plugins/os-notify/src/client/settings.ts) checks `saving` when a
load starts. It accepts the response even if a later save has already finished. The card and
the observer can therefore disagree with the saved file.

This ordering reproduced the problem with an in-memory Fetch stand-in.

1. Load settings with sound on. Start a second GET and hold its response.
2. Turn sound off and let the POST confirm the change. Both the store and the simulated
   Host now report `sound: false`.
3. Return the older GET with `sound: true`. The store switches sound back on. The simulated
   Host still reports `false`, and the next successful load restores that value.

**Done when** a read started before a save cannot replace its result or report an obsolete
error. Exercise both reply orders with controlled promises. Preserve rollback on a failed
save and allow a later focus reload to pick up another window's edits. See
[preference lifecycle](../plugins/os-notify/docs/notifications.md#preference-lifecycle).

## Private helpers in runtime code

The [dependency rules](conventions.md#dependencies) keep private helpers out of installed
dependencies and test helpers out of runtime bundles. Current manifests follow the rule.
Two mistakes can still pass the relevant checks.

- [Plugin validation](../scripts/check-plugins.mjs) does not check helper privacy or dependency
  placement. The [Host builder](../scripts/build-host.mjs) leaves declared runtime and peer
  dependencies external. A private helper placed there may resolve in the workspace and be
  missing after installation.
- [ESLint](../eslint.config.mjs) accepts a production import of
  `@dshai/test-support/plugin-name` in plugin Host and client source and in the settings helper.
  An ordinary import could ship test code. Tests and Vitest configuration legitimately use it.

**Proposed checks.** Extend plugin validation to match helper names from `packages/*` against
consumer manifests. Require private helpers and `workspace:*` development dependencies.
Check production imports and re-exports of the test package and its subpaths, including
literal dynamic imports. Keep test files and test configuration eligible to import them.

**Done when** representative invalid manifests and production imports fail with the affected
path and a repair, while a valid runtime helper and a test-only import pass. Review indirect
imports and whether code needs shared identity separately.

## Skill body in the published package

[Skill creator](../plugins/skill-creator/src/host/index.ts) loads a Markdown file on demand.
The [manifest](../plugins/skill-creator/package.json) includes `assets` today. The
[provider test](../plugins/skill-creator/src/host/__tests__/skill.test.ts) reads the checkout,
and [plugin validation](../scripts/check-plugins.mjs) checks the file list against runtime
entries, patches, locales, icons and detail assets. Neither catches removal of the skill body
from the publish list. A linked install can still work in that case.

**Done when** release validation catches a package missing
`assets/skill/skill-creator.md` and accepts the current package. Until then, check the body
in the package contents during [release preparation](testing.md#workspace-checks).

## Maintaining this list

Keep evidence, impact and a way to verify closure together. Put open design choices in the
owning guide. When a gap closes, remove its entry, repair incoming links and revisit the
affected [quality assessment](quality.md). If another tracker owns the work, link to it
instead of maintaining two descriptions.
