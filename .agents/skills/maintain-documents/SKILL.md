---
name: maintain-documents
description: >-
  Apply dsh-plugins conventions when writing or reviewing the plugin catalog, plugin guides,
  READMEs, Plugin Manager artwork, templates, release markers and changelogs.
---

# Maintaining dsh-plugins documentation

Keep one `AGENTS.md` and one `ARCHITECTURE.md` at the repository root.

## Where a fact belongs

| Location                                                | Purpose                                                                                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Root README](../../../README.md)                       | Help users choose and install a plugin. Give developers a short working example.                                                                                               |
| [Agent map](../../../AGENTS.md)                         | Keep essential constraints, commands and task-based links discoverable in roughly 100 lines.                                                                                   |
| [Architecture](../../../ARCHITECTURE.md)                | Explain runtime boundaries, package loading, communication and state ownership.                                                                                                |
| [Lifecycle](../../../docs/lifecycle.md)                 | Explain development and support decisions. Track each slug in [plugin-lifecycle.json](../../../plugin-lifecycle.json), independently of grades and pending releases.           |
| [Shared guides](../../../docs/)                         | Cover workspace development, testing, conventions and reliability. Keep historical dsh evidence in [references](../../../docs/references/).                                    |
| [Proposals](../../../docs/proposals/)                   | Keep pre-package plugin proposals here, one guide per slug, with the MVP boundaries, verified dsh contracts and open questions.                                                |
| [Helper packages](../../../packages/)                   | Explain the shared contract and what consumers still own in the package README. See [Host helpers](../../../packages/host/README.md).                                          |
| [Quality](../../../docs/quality.md)                     | Assess current evidence by plugin and shared layer. Follow the [reassessment routine](../../../docs/quality.md#reassessment) when confidence changes.                          |
| [Technical debt](../../../docs/tech-debt.md)            | Record a confirmed gap, its effect and the evidence needed to close it.                                                                                                        |
| `plugins/<slug>/README.md`                              | Help users and developers install, try, configure, troubleshoot and work on one plugin.                                                                                        |
| `plugins/<slug>/assets/DETAIL*.md`                      | Show users what the plugin does and how to try it in the English and Chinese Plugin Manager overviews.                                                                         |
| `plugins/<slug>/docs/`                                  | Keep implementation details, integration contracts and specialized verification with the owning plugin. See the [card guide](../../../plugins/settings-plugins/docs/cards.md). |
| `plugins/<slug>/assets/`                                | Store plugin assets displayed or read at runtime. Follow the [metadata rules](../../../docs/conventions.md#plugin-manager-metadata).                                           |
| `plugins/<slug>/CHANGELOG.md`                           | Record user-visible changes when preparing a release, according to the [release conventions](../../../docs/conventions.md#releases).                                           |
| [pending-releases.json](../../../pending-releases.json) | Record plugin slugs waiting for a release in the shared list. Remove each slug when releasing, according to the [release conventions](../../../docs/conventions.md#releases).  |
| [Template](../../../templates/plugin/)                  | Keep the generated README and changelog usable after `pnpm new` substitutes the Markdown tokens.                                                                               |

## Documenting a design

Start in the guide that owns the behavior, even before code exists. Record the goal, the
constraints and why each decision matters. Mark proposals and open questions clearly. Say
what observation would settle a question. When tests or feedback change the answer, revise
the same guide and any summaries that depend on it. If the implementation falls short of a
requirement, keep the requirement and describe the gap.

For example, follow the [agent map](../../../AGENTS.md#shared-documents) through
[workspace selection](../../../ARCHITECTURE.md#following-a-workspace-selection) to
[Git History pagination](../../../plugins/git-history/docs/history.md#when-refs-move-between-pages).
If proposing a way to detect moving refs, put the trade-off and the comparison that would
settle it there. If a trial catches branch changes but misses tag changes, record that limit.
Update the architecture summary if the Host and page would need a new contract. Mark that
connection as proposed until both sides support it.

## Diagrams and evidence

- Use Mermaid when a relationship is easier to follow visually, as in the
  [bundle loading flow](../../../ARCHITECTURE.md). Use a table for ownership and lifetimes.
  Label planned paths explicitly and update the diagram when the surrounding claims change.
- Link current behavior to a source entry point or focused test. For dsh behavior, identify
  the version and distinguish a documented contract from a local observation, as in the
  [dsh reference](../../../docs/references/plugin-development-notes.md).
- Describe what each check establishes. A mock can demonstrate response ordering. A live
  interaction is needed to establish what users see in dsh. Keep proposed checks out of the
  runnable command list and put reproducible unresolved gaps in the debt guide.

## Writing and maintenance

- Lead READMEs with a human-readable title and the outcome. Keep agent routing, repeated build
  explanations, dedicated formatting sections and publishing instructions out of them. Keep
  them concise user guides, not design documents: summarize usage and practical limits and
  link to plugin `docs/` for full behavior contracts, algorithms, fallbacks and verification
  history.
- Keep Plugin Manager overviews short. Introduce the main outcome, starting action and
  important first-use limits; do not mirror the README or enumerate every feature, command or
  implementation detail.
- Use the plugin README headings **Install**, **What it does**, **Usage**, **Limitations**,
  **Development** and **Changelog**. Write private and public plugin READMEs alike. Follow
  the [starter](../../../templates/plugin/README.md#install) for CLI and Desktop installation
  and removal using the npm package name. Keep checkout instructions under **Development**.
- Update the guide that owns a fact and link to it from other pages. Verify claims against
  source, configuration and tests. Distinguish checks run locally from those enforced by CI.
- When changing UI icons or plugin artwork, follow the
  [icon rules](../../../docs/conventions.md#icons): try DSH's built-in client glyphs first and
  create custom glyphs or Plugin Manager artwork only when needed.
- When a topic's decisions and failure modes make its parent hard to use, move the detail
  into a guide and leave a summary and link in the parent. Use `docs/<topic>.md` for shared guidance or
  `plugins/<slug>/docs/<topic>.md` for one plugin. Use lowercase hyphenated filenames,
  relative links and a “See also” section for neighboring guides. Add a task-based pointer
  to the matching **File** and **When to Read** table in the [agent map](../../../AGENTS.md).
  Keep short implementation notes with the source and omit design or execution-plan trees.
- Update the root map, catalog, template and incoming links as applicable when adding, moving
  or removing docs. Check that the generated README works from `plugins/<slug>/`.
- Follow [lifecycle transitions](../../../docs/lifecycle.md#stages-and-transitions) when changing
  publication readiness or support. Keep private plugins in the agent map and out of the root
  catalog. Label deprecated plugins and link migration guidance.
- Keep changelogs release-only. When a user-visible change means a plugin needs a release, add
  its slug to `pending-releases.json`; do not record change notes in the list. Update
  `CHANGELOG.md` only when preparing a release, following the
  [release conventions](../../../docs/conventions.md#releases). Inspect the history since the
  last version and summarize the net user-visible result in a dated version section. For a first
  release, describe the plugin's current user-facing capabilities. Leave published entries
  unchanged, check that each bullet tells users what changes for them and includes any required
  upgrade steps, and remove the slug in the release commit. For `0.x` versions, bump minor only
  for breaking changes and patch otherwise. Ask the developer to review the new version and
  changelog before tagging or pushing. Use the words users see in the interface, not CSS or
  design-system vocabulary, and omit implementation details they cannot observe.
- Follow the [workspace checks](../../../docs/testing.md#workspace-checks) for Markdown changes.
