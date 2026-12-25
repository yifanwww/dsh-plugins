---
name: maintain-documents
description: >-
  Apply dsh-plugins conventions when writing or reviewing the plugin catalog, plugin guides,
  READMEs, Plugin Manager artwork, templates and changelogs.
---

# Maintaining dsh-plugins documentation

Use [repo-harness](../repo-harness/SKILL.md) for general documentation guidance.
Keep one `AGENTS.md` and one `ARCHITECTURE.md` at the repository root.

## Where a fact belongs

| Location                                 | Purpose                                                                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Root README](../../../README.md)        | Help users choose and install a plugin. Give developers a short working example.                                                                                               |
| [Agent map](../../../AGENTS.md)          | Keep essential constraints, commands and task-based links discoverable in roughly 100 lines.                                                                                   |
| [Architecture](../../../ARCHITECTURE.md) | Explain runtime boundaries, package loading, communication and state ownership.                                                                                                |
| [Shared guides](../../../docs/)          | Cover workspace development, testing, conventions and reliability. Keep historical dsh evidence in [references](../../../docs/references/).                                    |
| `plugins/<slug>/README.md`               | Help a user install, try, configure and troubleshoot one plugin. This can appear in Plugin Manager.                                                                            |
| `plugins/<slug>/docs/`                   | Keep implementation details, integration contracts and specialized verification with the owning plugin. See the [card guide](../../../plugins/settings-plugins/docs/cards.md). |
| `plugins/<slug>/docs/DETAIL*.md`         | Supply Plugin Manager artwork when declared by the locale. Follow the [metadata rules](../../../docs/conventions.md#plugin-manager-metadata).                                  |
| `plugins/<slug>/CHANGELOG.md`            | Record user-visible changes when preparing a release, according to the [release conventions](../../../docs/conventions.md#releases).                                           |
| `pending-releases/<slug>.md`             | Queue and draft user-visible changes for a future release, according to the [release conventions](../../../docs/conventions.md#releases). Delete the note when releasing.      |
| [Template](../../../templates/plugin/)   | Keep the generated README and changelog usable after `pnpm new` substitutes the Markdown tokens.                                                                               |

## Writing and maintenance

- Lead READMEs with a human-readable title and the outcome. Keep agent routing, repeated build
  explanations, dedicated formatting sections and publishing instructions out of them.
- Use the plugin README headings **Install**, **What it does**, **Usage**, **Limitations**,
  **Development** and **Changelog**. Give a working Git source for users and link to the shared
  workflow for local development. Keep tagged and default-branch examples distinct. Check the
  tag and package path before recommending a pinned command.
- Use relative links. Link neighboring guides under “See also”. Keep the existing
  layout without design or execution-plan trees. Use a plugin guide when details are specific
  to one package. Keep short implementation notes with the source if no guide is needed.
- Update the root map, catalog, template and incoming links as applicable when adding, moving
  or removing docs. Check that the generated README works from `plugins/<slug>/`.
- Record user-visible changes for a future release in `pending-releases/<slug>.md`, following the
  [release conventions](../../../docs/conventions.md#releases). Update the changelog only when
  preparing a new release. Changelogs record only released versions. Summarize user-visible
  changes since the last release in a dated version section, leave published entries unchanged,
  and check that each bullet tells users what changes for them and includes any required upgrade
  steps. Delete the pending note in the release commit.
- Follow the [workspace checks](../../../docs/testing.md#workspace-checks) for Markdown changes.
