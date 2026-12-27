# Plugin and workspace quality

The highest priority is [notification settings after a save](tech-debt.md#notification-settings-after-a-save).
An old response can change which preferences the observer uses. Before a release, review
[private dependencies](tech-debt.md#private-helpers-in-runtime-code) and
[skill content](tech-debt.md#skill-body-in-the-published-package), which current checks
cover only in part.

## How to read the grades

The rows below cover the assessed plugins and workspace layers. Mermaid has yet to be assessed.
Grades are independent of [development stage](lifecycle.md#what-the-stage-controls).
This assessment draws on source, fixtures, local checks and the reproductions in
[technical debt](tech-debt.md). Live dsh behavior, OS delivery and published package contents
were outside this review. Grades reflect confidence in each area's behavior. For release
readiness, follow the [release conventions](conventions.md#releases).

| Grade      | Meaning                                                                        |
| ---------- | ------------------------------------------------------------------------------ |
| A          | The evidence covers the area's responsibilities with no significant known gap. |
| B          | The main paths are supported, with a specific limitation or verification gap.  |
| C          | A known failure or missing evidence materially affects an expected outcome.    |
| D          | Repeated or systemic failures undermine the area.                              |
| Unassessed | There is too little evidence to judge the area.                                |

## Plugin behavior

| Area             | Grade | Evidence and next check                                                                                                                                                                                                                                                                                                                  | Assessed   |
| ---------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| OS Notifications | C     | [Transition tests](../plugins/os-notify/src/client/__tests__/client-behavior.test.ts) cover focus filtering. Resolve the [stale read](tech-debt.md#notification-settings-after-a-save) before relying on saved toggles across focus changes.                                                                                             | 2026-12-26 |
| Find             | B     | [Client tests](../plugins/find/src/client/__tests__/) cover conversation and text-file-preview matching, target selection, navigation, highlights, refresh and shortcuts. Live check confirmed conversation highlighting, counting, wrapping, no-match and Escape; file previews have no live check yet, and performance and IME remain. | 2026-12-26 |
| Git History      | B     | [Graph fixtures](../plugins/git-history/src/client/__tests__/graph-layout.test.ts) exercise merges and partial pages. Compare loaded hashes after a [same-count history change](../plugins/git-history/docs/history.md#when-refs-move-between-pages).                                                                                    | 2026-12-26 |
| GitHub           | B     | [CLI fixtures](../plugins/github/src/host/__tests__/github.test.ts) cover partial results and fatal failures. Check [late replies](../plugins/github/docs/requests.md#rendering-and-stale-responses) after switching repositories.                                                                                                       | 2026-12-26 |
| Composer focus   | B     | [DOM tests](../plugins/composer-focus/src/client/__tests__/focus-dom.test.ts) confirm focus and an uncancelled key. Verify first-character insertion and IME composition in the live editor.                                                                                                                                             | 2026-12-26 |
| Plugin settings  | B     | [Provider tests](../plugins/settings-plugins/src/client/__tests__/client-behavior.test.ts) cover withdrawal and reclaim. No bundled plugin contributes a card; check contributors against [the card lifecycle](../plugins/settings-plugins/docs/cards.md#lifetime-and-diagnosis) when adding one.                                        | 2026-12-27 |
| Skill creator    | B     | [Provider tests](../plugins/skill-creator/src/host/__tests__/skill.test.ts) cover catalog metadata and body loading. Verify [packaged content](tech-debt.md#skill-body-in-the-published-package) before release.                                                                                                                         | 2026-12-26 |

## Shared layers

| Area                             | Grade | Evidence and next check                                                                                                                                                                                                                                                          | Assessed   |
| -------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Host request and storage helpers | A     | [Route tests](../packages/host-http/src/__tests__/index.test.ts) cover parsing, errors and concurrency. [Storage tests](../packages/host-storage/src/__tests__/index.test.ts) cover fallback and failed rename cleanup. Plugin schemas and request ordering belong to consumers. | 2026-12-26 |
| Shared settings UI               | A     | [Component tests](../packages/settings/src/__tests__/) cover accessible labels, retry and preserving mounted controls when folded. The page provider owns registration.                                                                                                          | 2026-12-26 |
| Shared icons                     | A     | [Icon tests](../packages/icons/src/__tests__/icons.test.tsx) cover the decorative SVG contract, `currentColor` usage and prop forwarding; consumer tests and builds exercise the bundled copies.                                                                                 | 2026-12-27 |
| Bundle loading and distribution  | B     | [Plugin validation](../scripts/check-plugins.mjs) checks entries and patch rows. Review [helper declarations](tech-debt.md#private-helpers-in-runtime-code) and check actual contents before publishing.                                                                         | 2026-12-26 |
| Test support and tooling         | B     | [Workspace checks](testing.md#workspace-checks) separate source tests, lint, builds and live checks. Production imports of [test helpers](tech-debt.md#private-helpers-in-runtime-code) can still pass lint.                                                                     | 2026-12-26 |

## Reassessment

Revisit an area when its responsibilities change, a failure changes confidence or new evidence
closes a gap. Update that row's date, grade, evidence and next check together. Keep unrelated
dates intact. A routine passing run needs no entry. Keep detailed run output in CI and track
unresolved work in [technical debt](tech-debt.md).
