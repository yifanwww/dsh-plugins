# Plugin development lifecycle

Check [plugin-lifecycle.json](../plugin-lifecycle.json) before planning work on a plugin. Its stage
describes what the project intends to build or support. Move a slug between lists when that
commitment changes. Explain the decision in the commit and update the plugin's guide when its
scope, support or migration advice changes.

## Stages and transitions

```mermaid
flowchart TD
    proposal[Proposal] -->|Accept| privateDev[Private development]
    privateDev -->|First public release 0.1.0| active[Active development]
    active -->|Scope complete| maintenance[Maintenance]
    maintenance -->|Resume feature work| active
    active --> deprecated[Deprecated]
    maintenance --> deprecated
    deprecated -->|EOL + npm deprecate| deleted[Deleted]
    proposal -->|Reject| deleted
    privateDev -->|Abandon| deleted
```

### Proposal

Add the planned slug to `proposal` before a package exists. Write its proposal in
`docs/proposals/<slug>.md`, recording the user need, alternatives, proposed
[plugin boundary](../ARCHITECTURE.md#choosing-a-plugin-boundary) and what would settle open
questions. Accept the proposal when the scope justifies a plugin and there is a feasible way to
test it. If rejected, remove the slug from `proposal` and record the reason in the commit.

### Private development

[Scaffold the plugin](development.md#start-a-plugin) once work begins. `pnpm new` moves a proposal
to `private-development` or adds a new slug there directly. Carry the design into the plugin's
guide. Keep `"private": true` and the plugin out of the root catalog while implementing, testing
and trying it in dsh. If work stops permanently, follow [deletion](#deleted) and record why.

Stay in private development until users can install the plugin and use its core features.
Before the first release, check the [definition of done](development.md#definition-of-done),
including live behavior. Review known limitations and verify the README, compatibility and
package contents. Move directly to `active-development` in the
[0.1.0 release commit](conventions.md#releases).

### Active development

The first public version, `0.1.0`, can still change as users try it. Use feedback to guide
new features and fixes. Subsequent releases leave the stage unchanged. Move to `maintenance` when the
intended scope is complete, or to `deprecated` when the project plans to retire the plugin.

### Maintenance

Keep the existing behavior working through fixes, dependency updates and dsh compatibility work.
Discuss new feature requests against the agreed scope. Return to `active-development` if the
project resumes feature work. Leave the stage unchanged during quiet periods.
Move to `deprecated` if support is winding down.

### Deprecated

When winding down support for a public plugin, move its slug to `deprecated` in
[plugin-lifecycle.json](../plugin-lifecycle.json) and mark it clearly in the catalog and plugin
README. Explain why the plugin is being retired, how users should migrate and how to handle
saved data. Name a replacement if one exists.

Announce the date or condition that will end support. This milestone is the plugin's end of
life (EOL). Until then, continue providing migration guidance and critical fixes. Wait until
[deletion](#deleted) to deprecate the package on npm.

### Deleted

At EOL, a public plugin moves from Deprecated to Deleted. Run
[`npm deprecate`](https://docs.npmjs.com/cli/v11/commands/npm-deprecate/) on the entire package
as part of deletion. Tell users that support has ended and how to migrate. Leave published
versions available for existing users. Skip this step for rejected proposals and unpublished plugins.

Remove the slug from [plugin-lifecycle.json](../plugin-lifecycle.json) and explain the decision
in the commit. Git preserves the history, and the local registry leaves the slug available for reuse.

When removing a package, delete obsolete catalog and agent links, pending-release entries and
references from other packages and guides. Check the remaining consumers of shared code.
For a public plugin, preserve any migration guidance users still need in this guide. Removing
workspace source does not affect installed copies or user data.

## What the stage controls

The registry tracks five stages, from proposal through deprecation. Keep each current slug in
exactly one list. A `proposal` has no package. A plugin in `private-development` has a private
package. The other three stages have publishable packages listed in the root README.
[Documentation checks](testing.md#workspace-checks) validate this
snapshot. Maintainers decide transitions and verify publication.

- [Quality grades](quality.md) describe confidence in the evidence. A well-tested plugin can stay
  private or in maintenance.
- [Pending releases](../pending-releases.json) track user-visible changes. A private plugin can
  have a pending release, and a maintenance fix can ship without restarting feature development.
- Versions and npm distribution tags describe individual releases. The
  [release workflow](../.github/workflows/release.yml) does not change the lifecycle record.

## See also

[Development](development.md) · [Testing](testing.md) · [Release conventions](conventions.md#releases)
