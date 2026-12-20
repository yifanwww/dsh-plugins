---
name: maintain-documents
description: >-
  Use when adding, editing, reorganizing, or reviewing documentation in the dsh-plugins repository,
  including shared guides, plugin-local guides, README templates and changelogs.
---

# Maintaining dsh-plugins documentation

Read [the agent map](../../../AGENTS.md) and the relevant source, manifests, scripts and tests
before updating claims. Keep one `AGENTS.md` and one `ARCHITECTURE.md` at the repository root.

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
| `plugins/<slug>/CHANGELOG.md`            | Record user-visible changes according to the [release conventions](../../../docs/conventions.md#releases).                                                                     |
| [Template](../../../templates/plugin/)   | Keep the generated README and changelog usable after `pnpm new` substitutes the Markdown tokens.                                                                               |

## Writing and maintenance

- Lead READMEs with a human-readable title and the outcome. Keep agent routing, repeated build
  explanations, dedicated formatting sections and publishing instructions out of them.
- Use the plugin README headings **Install**, **What it does**, **Usage**, **Limitations**,
  **Development** and **Changelog**. Give a working Git source for users and link to the shared
  workflow for local development. Keep tagged and default-branch examples distinct. Check the
  tag and package path before recommending a pinned command.
- Use relative links. Summarize shared facts once and link to the owner for detail. Point to
  real source entry points and tests. Distinguish observed behavior, review guidance, automated
  checks and older verification records. Add a diagram only when it clarifies a relationship.
- Organize shared docs by concern. Link neighboring guides under “See also”. Keep the existing
  layout without design or execution-plan trees. Use a plugin guide when details are specific
  to one package. Keep short implementation notes with the source if no guide is needed.
- Update the root map, catalog, template and incoming links as applicable when adding, moving
  or removing docs. Check that the generated README works from `plugins/<slug>/`.
- Follow the [workspace checks](../../../docs/testing.md#workspace-checks), including formatting,
  link and index checks. Report what was verified and any gaps.
