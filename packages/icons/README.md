# Shared custom plugin icons

Private, source-only browser icons for glyphs that DSH's built-in UI primitives do not cover.
Follow the [icon conventions](../../docs/conventions.md#icons): try the installed
`@deepseek-ai/dsh-client-ui-primitives` exports first, use this package only for the remaining
shared glyphs, and keep one-off artwork local until a second plugin needs it. The package is not
published: each consuming plugin lists it in `devDependencies` with `workspace:*`, and
[`scripts/build-client.mjs`](../../scripts/build-client.mjs) bundles the used icons into that
plugin's `lib/client.js`.

The icons are small, decorative, monochrome SVG components that inherit `currentColor` and
`size` (16 px by default), with an optional `className` for surrounding layout. Every component
sets `aria-hidden="true"` and `focusable="false"`; the consuming control or slot supplies the
accessible name.

| Group   | Components                         |
| ------- | ---------------------------------- |
| Brands  | `GitHubMarkIcon`, `GitHistoryIcon` |
| Items   | `IssueIcon`, `PullRequestIcon`     |
| Diagram | `MinusIcon`, `PlusIcon`            |

```tsx
import { GitHubMarkIcon } from '@dshai/icons';

<GitHubMarkIcon size={16} />;
```

Keep [Plugin Manager artwork](../../docs/conventions.md#plugin-manager-metadata) local as each
plugin's root `icon.svg`: it is colored package metadata, not a client component. Rendered Mermaid
diagrams and Git History commit graphs also stay with their owning plugins because they are
content, not icons.

`GitHubMarkIcon` uses the GitHub Octicons mark. A private package does not ship its own
third-party notice; every published plugin that bundles this icon must carry the Octicons notice.

## Publishing a plugin that uses a brand icon

Only `GitHubMarkIcon` currently comes from third-party artwork (GitHub Octicons, MIT).
`GitHistoryIcon`, `IssueIcon` and `PullRequestIcon` are original drawings for this workspace.

Before publishing a plugin that bundles `GitHubMarkIcon`, check its attribution.

1. Create or extend the plugin's `THIRD_PARTY_NOTICES.md` with the GitHub Octicons attribution,
   source link, modification note and full MIT license. Reuse the Octicons section from
   [GitHub's notices](../../plugins/github/THIRD_PARTY_NOTICES.md), keeping any other notices the
   plugin needs.
2. Add `THIRD_PARTY_NOTICES.md` to the plugin's `package.json` `files` array so npm publishes it.
   A linked checkout can read files outside that list, so verify the notice is in the packed
   tarball before release.
3. Link the notice from the plugin README under **Development**, as
   [GitHub's README](../../plugins/github/README.md#development) does. When the plugin joins the
   public catalog, mention its third-party artwork in the root README's **License** section.
4. If another third-party brand icon is added to this package, record its provenance in the icon
   source comment and extend this checklist with its required notice.
