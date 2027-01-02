# Plugin conventions

## Package layout

Keep one package per plugin. [The scaffold](../scripts/new-plugin.mjs) uses one slug across the
package. Start with a lowercase letter, then use lowercase letters, digits and single hyphens
between words.

| Location                  | Convention                                                  | Example                                                            |
| ------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| Workspace directory       | `plugins/<slug>`                                            | `plugins/composer-focus`                                           |
| Package name              | [Configured scope](../dsh-plugins.config.json) plus slug    | `@dshai/composer-focus`                                            |
| `cordis.patch.yml`        | Unique row `id` equal to slug, `name` equal to package name | [Composer focus patch](../plugins/composer-focus/cordis.patch.yml) |
| Host export `.`           | ESM entry under `lib/` with `apply`; TypeScript is bundled  | `./lib/host/index.js`                                              |
| Browser export `./client` | Generated classic script, module ID equal to package name   | `./lib/client.js`                                                  |
| Plugin assets             | Files displayed or read at runtime live under `assets/`     | `assets/DETAIL.md`                                                 |

The package scope applies to the package name and browser module ID. Row IDs, locale namespaces
and CSS classes use the plugin's own stable identifiers.

Plugin assets live under `assets/`: Plugin Manager detail documents (`meta.detail`) and their
images, bundled skill bodies and other files a plugin displays or reads at runtime. Reference
them with package-relative paths and include `assets` in `files`. `docs/` holds developer
documentation. The exported icon (`icon.svg`) stays at the package root.

The starter sets `"private": true` to block npm publication. Keep the flag until the
[first release commit](#releases). Keep every plugin package in the
[agent map](../AGENTS.md#plugin-documents). List published files in `files`,
including `lib/`, locales, icon, README, changelog and any needed `assets/` and notices.
Local links expose the whole directory, so a successful linked run can hide an omission. Keep
tests, developer notes and browser sources out of runtime dependencies.

A host-only plugin omits `dsh.client`, `./client`, the client scripts and the browser config.
[Skill creator](../plugins/skill-creator/package.json) is the host-only example: its Host source
lives in `src/host/`, [build-host.mjs](../scripts/build-host.mjs) bundles it into `lib/host/index.js`, `tsconfig.host.json`
type-checks the Host source and tests with no emit, `tsconfig.vitest.json` checks its Vitest config,
and `tsconfig.json` references both type-check projects for editor TypeScript services. It includes
its skill asset instead. A plugin whose behavior is entirely in the browser keeps a minimal Host
source such as [Composer focus](../plugins/composer-focus/src/host/index.ts).

Runtime source lives under `src/host/` for the Host, `src/client/` for the browser, and
`src/shared/` for code both halves need. [build-host.mjs](../scripts/build-host.mjs) bundles
`src/host/index.ts` and all its local imports into `lib/host/index.js`. The output stays at that
path, so Host code can resolve resources relative to `import.meta.dirname`, as Skill creator does.
The browser build bundles `src/client/` and the browser's `src/shared/` imports into one
`lib/client.js`.

## Host route paths

Browser-callable Host routes use `/api/dshai/<slug>/<resource>` on the Host. Their browser
constants use the same path without the leading slash so requests follow the page's base URL.
Anonymous static plugin assets use `/plugin-assets/dshai/<slug>/<file>`. Route paths are separate
from package names, storage namespaces and other stable plugin identifiers.

## Storage namespaces

Plugin settings live in `$DSH_HOME/storages/@dshai-<slug>/config.json`. The scoped namespace is one
directory name under `storages`, not a nested package-scope directory.

## Runtime imports

Keep the [Host and browser](../ARCHITECTURE.md#who-owns-state) independent. Use a Host route
for requests from the browser. Move portable code and types needed by both sides into
`src/shared/`. Shared code must not import either side.

The [shared ESLint config](../eslint.base.config.mjs) exports layers for the source surfaces a package
can contain: Host, browser client, shared and test-only. Each package's `eslint.config.mjs`
composes the layers that match its layout: dual-face plugins use host, client and shared;
[Skill creator](../plugins/skill-creator/eslint.config.mjs) omits the client layer; host helper
packages use the host layer for all source under `src/`;
[settings](../packages/settings/eslint.config.mjs) and
[icons](../packages/icons/eslint.config.mjs) use the client layer for their flat browser source;
[test-support](../packages/test-support/eslint.config.mjs) uses the test layer; and the starter
applies the dual-face layers.

The host, client and shared layers check relative imports and re-exports in production TypeScript,
including type imports and literal dynamic imports, and skip `__tests__/`. Host code may import
shared code but not client code; client code may import shared code but not host code; shared
code may import neither side. The client and shared layers also reject Node-only globals,
`NodeJS` types and static or literal dynamic imports of Node built-ins. The test layer applies
to tests and test-only helpers, adds Node and Vitest globals, and does not apply the production
boundary rules. Node types remain visible to the compiler, so an inferred type such as the return
type of `setTimeout` can still differ from the browser's. Review computed paths and package
dependencies separately.

## TypeScript configuration

[tsconfig.base.json](../tsconfig.base.json) holds the strict compiler policy shared by every
plugin. It enables `strict`, `isolatedModules`, `verbatimModuleSyntax`, `noEmitOnError`,
`noImplicitOverride`, `noImplicitReturns` and `noFallthroughCasesInSwitch`. It deliberately sets
no `lib`, `types`, module resolution or emit options: each Host or browser config supplies only
its own environment and output policy. Every compiler config inherits the base policy.

Every plugin has a no-emit `tsconfig.host.json` for `src/host/`, `src/shared/` and their source
tests. Browser plugins also have a no-emit `tsconfig.client.json` for `src/client/`, shared source
and client tests. Both are the single type-check projects for their environments and also supply
the TypeScript settings esbuild supports to [build-host.mjs](../scripts/build-host.mjs) and
[build-client.mjs](../scripts/build-client.mjs): host bundles read `tsconfig.host.json`; browser
bundles read `tsconfig.client.json`. Output settings (ESM/Node, the browser wrapper, externals)
stay in the build scripts, and plugins do not have separate `*.build.json` TypeScript configs.
The Host type-check project still includes imported private package source from `packages/*`.
Each plugin's `tsconfig.vitest.json` type-checks its test-runner file, `vitest.config.ts`.
It extends the root [tsconfig.vitest.json](../tsconfig.vitest.json), so plugin Vitest files share
the root config's compiler options. Tests under `src/` import the source modules directly.
The plugin's `tsconfig.json` solution file contains only references to its type-check projects so
editors load the sources and tests. Skill creator, the host-only example, has the
`tsconfig.host.json` and `tsconfig.vitest.json` projects, with no client project; the starter uses
the dual-face layout and includes `vitest.config.ts` and
`src/host/__tests__/metadata.test.ts`, checked by its `tsconfig.vitest.json` and Host type-check
project.

The client type-check config includes Node types and `erasableSyntaxOnly` alongside the DOM
libraries and `react-jsx`. It is the single client `tsc` project: it includes browser source and
its colocated tests together, so the Node types needed by tests are visible there. esbuild reads
its compiler options but does not type-check. The Host type-check config is a direct extension of
the base with NodeNext module resolution and the same options. Relative imports between TypeScript
modules use `.js` specifiers, which TypeScript, Vite and esbuild resolve to `.ts`/`.tsx` source; no
project enables `allowImportingTsExtensions`. Each plugin owns an
`eslint.config.mjs` that imports the root [shared ESLint config](../eslint.base.config.mjs); its `lint`
script runs `eslint .`, and the root `lint` script runs the lint scripts in plugins and shared packages.
ESLint's TypeScript parser needs the TypeScript 6 compiler API. The root `package.json`
installs it as `typescript` through the official compatibility package. Scripts use the
TypeScript 7 `tsc` installed as `@typescript/native`. Vitest transforms the tests, while
`tsc` type-checks them.

Each plugin owns a complete `defineProject` file for tests, `vitest.config.ts`, so
test environment and other project settings stay local to the package. The root
[vitest.config.ts](../vitest.config.ts) registers those configs as projects.
Coverage belongs to the root config and is run in CI with
`pnpm run test --coverage`. Each plugin's `tsconfig.vitest.json` includes its Vitest config,
and the plugin's `typecheck` script checks that project. The root
[tsconfig.vitest.json](../tsconfig.vitest.json) includes the root Vitest config and runs as part of
`pnpm typecheck`; each shared package checks its own source with its `typecheck` script.

## Browser build

[build-client.mjs](../scripts/build-client.mjs) bundles `src/client/index.tsx` into `lib/client.js`.
Keep the starter's `build`, `clean`, `lint`, `test` and `typecheck` scripts and its
TypeScript and ESLint configuration.
Host and shared code are built into the same ignored `lib/` directory. Do not commit generated runtime files:
run `pnpm build` before `pnpm check`, linking a checkout, or packing locally. The release workflow
builds all packages before publishing. Never replace the entire directory in a build step.

Each plugin's `clean` script is `rimraf coverage lib`; the root `pnpm clean` removes the root
`coverage/` report and then runs those scripts recursively. Run it only as an explicit cleanup step,
and rebuild before `pnpm check` or linking.

The browser build also writes the linked external `lib/client.js.map`. It is a regular, non-indexed
Source Map v3 with package-relative `sources` and embedded `sourcesContent`; DSH reads that adjacent
file and wraps it in its own indexed combo map. The shared builder supplies the module-loader wrapper
through esbuild's banner and footer so the map accounts for the generated lines and columns. Do not
write inline maps, standalone CSS maps, or Host maps: DSH ignores inline maps, CSS is embedded in
`client.js`, and the Host loader does not enable Node source maps. Generated maps live under ignored
`lib/` and are published by each package's existing `files: ["lib"]` entry.

- Keep module-level initialization free of registrations. Export service names via `inject`
  and register effects in `apply`. Return disposers for subscriptions and event listeners.
- `dsh.client.inject` in the **manifest** orders packages. `inject` in the **module** names
  required services. For optional services use scoped injection, as in the
  [settings card example](../plugins/settings-plugins/docs/cards.md).
- The default external modules are `react`, `react/jsx-runtime`, `react-dom`, `react-dom/client`
  and `@tanstack/react-virtual`. List other runtime module-table requests in
  `dsh.client.external`. Confirm the page supplies each one. For shared UI primitives follow the
  [OS Notifications manifest](../plugins/os-notify/package.json): add
  `@deepseek-ai/dsh-client-ui-primitives` to both `dsh.client.inject` and `dsh.client.external`.
  A package whose source imports it lists it in its own `devDependencies` for its TypeScript
  declarations; the bundle still resolves the page's shared instance at runtime.
- Plain `.css` imports are global. Scope selectors to the plugin or import `.module.css` for
  per-plugin, per-file hashed class names. CSS is embedded in `meta().stylesheets`. Supported
  images and fonts become data URLs because the client loader serves a single script.

## Host bundling

[build-host.mjs](../scripts/build-host.mjs) bundles `src/host/index.ts` into `lib/host/index.js` for
every plugin. It inlines local modules and private workspace helpers while keeping declared
`dependencies`, `peerDependencies` and `@deepseek-ai/*` imports external. It emits no Host source
map. `tsconfig.host.json` is for no-emit type-checking of source, tests and imported workspace
package source, and also supplies esbuild's supported TypeScript transform settings.

## Dependencies

Keep build and shared test tooling such as esbuild, TypeScript, React types, Vitest, jsdom and
Testing Library in the root. Add a browser library bundled into the client to the plugin's
`devDependencies`, as with `lucide-react` in [GitHub](../plugins/github/package.json). Host dependencies that must share dsh's instance belong
in both `peerDependencies` and `devDependencies`. Independently loaded host libraries and stateless
utilities such as `@deepseek-ai/schemastery` belong in `dependencies`.

A package whose source imports `@deepseek-ai/dsh-client-ui-primitives` lists it in its own
`devDependencies`, pinned to the DSH target, for the browser module table's TypeScript declarations.
Its runtime instance still comes from the page, so keep it out of runtime and peer dependencies and
declare the request only in `dsh.client` manifest lists.

Private shared packages live under `packages/*`, set `"private": true`, export TypeScript source,
and are never published. A consumer lists one only in its `devDependencies` with `"workspace:*"`.
[build-client.mjs](../scripts/build-client.mjs) or [build-host.mjs](../scripts/build-host.mjs)
inlines runtime helpers. Test-only helpers such as
[test-support](../packages/test-support/README.md) are imported only by tests and test
configuration and stay out of runtime bundles. Do not put a private shared package in
`dependencies` or `peerDependencies`. Keep these packages stateless. Code that needs shared module
identity or a host-wide singleton is not a bundling candidate: keep it in a DSH service or a
properly declared runtime package. Environment-specific helpers compose the matching ESLint
layer: Host helpers use `host`, browser helpers use `client`, and test-only helpers use `test`.
After checking built-in glyphs through the [icon rules](#icons), the
[icons package](../packages/icons/README.md) owns the remaining shared client glyphs;
package-root `icon.svg` files remain Plugin Manager artwork, not shared runtime assets.
Private helper packages do not carry their own third-party notices. Every published plugin whose
bundle includes third-party-derived helper code keeps the required notice in its package.
Use the [brand-icon notice checklist](../packages/icons/README.md#publishing-a-plugin-that-uses-a-brand-icon)
when a plugin bundles `GitHubMarkIcon` or another third-party icon.

## Icons

Choose client UI glyphs in this order:

1. **DSH built-in.** Check the installed `@deepseek-ai/dsh-client-ui-primitives` package before
   drawing anything. Its README documents the exported glyph families, and its
   `src/client/icons/index.tsx` lists every product glyph for that DSH version. Product glyph names
   end in `Regular` or `Medium`, and `size` controls rendered dimensions. Match the glyph's
   subject, meaning and role in the interface. Import the exported component rather than copying
   its SVG into a local component or the [shared icons package](../packages/icons/README.md).
2. **Existing custom glyph.** When no built-in fits, check the
   [shared icons package](../packages/icons/README.md) before drawing another copy. Keep a
   one-off glyph in its plugin; move it to `packages/icons` once a second plugin needs it.
3. **Custom glyph.** Create original monochrome SVG artwork when the subject or visual role has no
   suitable built-in. The [shared icons contract](../packages/icons/README.md) describes the
   component API.

Third-party icon libraries such as `lucide-react` are part of the custom fallback: check DSH's
built-ins before adding or importing one.

Follow the [browser build dependencies](#browser-build) and [dependency rules](#dependencies) when
importing `@deepseek-ai/dsh-client-ui-primitives`: list it in `dsh.client.inject` and
`dsh.client.external`, pin it in the plugin's `devDependencies`, and extend the
[UI-primitives test stand-in](../packages/test-support/src/ui-primitives.tsx) when a test renders
another built-in icon.

The built-in-first rule is for client UI glyphs. A plugin's package-root `icon.svg` is static,
colored Plugin Manager artwork, not a client component; author it following
[Plugin Manager metadata](#plugin-manager-metadata) and DSH's artwork guidance. Rendered diagrams,
commit graphs and other content remain the owning plugin's artwork.

## Plugin Manager metadata

- Export `./locale/*.json`. Supply translated `meta.title` and `meta.description` in both
  `locale/en.json` and `locale/zh.json`. Page dictionaries registered in the client are separate.
- Give each manifest a lowercase `keywords` list with the shared `dsh`, `dsh-plugin` and
  `deepseek-harness` tags plus feature terms and synonyms, so npm search and the DSH plugin market
  can match queries.
- Use `icon.svg` on a 36 × 36 canvas, exported as `./icon`. Keep it within 256 KiB and
  [preview](development.md#preview-icons) it without text or a background tile.
- Give each plugin a user-facing **Overview**. Set `meta.detail` to `assets/DETAIL.md` in
  [English](../plugins/composer-focus/locale/en.json) and `assets/DETAIL.zh.md` in
  [Chinese](../plugins/composer-focus/locale/zh.json). Without a declared document, Plugin Manager
  can fall back to the README, which also covers installation and development.
- Show what users can do, where to start and what to expect. Mention prerequisites or limits
  that matter on the first try. Keep each document within 1 MiB and include one illustration
  beside it with localized alt text. Both languages can share a text-free SVG. See
  [Composer focus](../plugins/composer-focus/assets/DETAIL.md) and its
  [Chinese overview](../plugins/composer-focus/assets/DETAIL.zh.md).
- In [template Markdown](../templates/plugin/README.md) use `{{SLUG}}`, `{{PACKAGE_NAME}}`,
  `{{TITLE}}` and `{{DESCRIPTION}}`. Use `__NAME__` tokens in code, JSON and YAML. Prettier can
  interpret paired underscores in Markdown as emphasis.

## Releases

Complete the [private development checks](lifecycle.md#private-development) before the first
public release. Include these steps in the `0.1.0` release commit alongside the version bump,
changelog and pending-release update.

- Remove `"private": true` from the plugin manifest.
- Add the plugin to the root README catalog.
- Move its slug from `private-development` to `active-development` in
  [plugin-lifecycle.json](../plugin-lifecycle.json).

Later releases, including maintenance fixes, keep the existing stage.

New packages start at `0.0.0`. Until a release is prepared, leave `version` and `CHANGELOG.md` at
their last released values. Changelogs record released versions only and leave previously released
entries unchanged.

Record plugins that need a release in `pending-releases.json`, a JSON array of plugin slugs. Add a
plugin's slug when a user-visible change makes a release necessary. For example:

```json
["github"]
```

The list is a signal, not a changelog draft. Record each plugin at most once, and do not describe
changes in the list or add to an entry as more changes accumulate. Test-only, formatting-only and
other internal changes need no entry. If later work removes the last user-visible change, remove the
slug without releasing. The list records only that a release is pending; it does not mean the
package is ready to publish, and `"private": true` still blocks publishing.

Prepare a release in a separate commit. Find the newest released version in the plugin's
`CHANGELOG.md`, then use its release tag or the commit that added that section as the baseline in
Git history. Inspect what changed between that baseline and the current tree in the plugin and in
any shared code it bundles. Draft the changelog from the net result: combine related commits, omit
changes that were later removed or replaced, and leave out internal work. History is evidence for
what changed, not a list of bullets to copy. If no user-visible change remains, remove the slug
without releasing.

For a plugin's first release, there is no previous version. Describe the user-facing capabilities
it provides now, using its README, current behavior, source and tests; do not narrate its
construction history.

Use `0.1.0` for a plugin's first release. For a later `0.x` release, bump the minor version only
when the release includes **Breaking Changes**; bump the patch version for **Added**, **Changed**
and **Fixed** changes alone. For example, `0.3.0` becomes `0.4.0` for a breaking change and
`0.3.1` otherwise.

Then bump `version` and add a `## {version} ({date})` section to
`CHANGELOG.md`, grouped under **Breaking Changes**, **Added**, **Changed** or **Fixed**, in that
order. Use **Breaking Changes** for updates that require action or remove support, **Added** for
new capabilities, **Changed** for different existing behavior (including non-breaking removals and
deprecations), and **Fixed** for corrected behavior (including security fixes). Omit empty sections.
Remove the plugin's slug from `pending-releases.json` in the same release commit, leaving `[]` if no
plugins remain.

Before tagging or pushing, ask the developer to review the new version and changelog, and wait for
their confirmation. Tag the release commit using the full package name required by the
[release workflow](../.github/workflows/release.yml), for example `@dshai/composer-focus_v0.3.0`.

Pushing the tag runs the release workflow. GitHub does not create push events when more than three
tags are pushed at once, so push release tags individually or in batches of at most three to
trigger every run; see [GitHub's push event documentation](https://docs.github.com/en/webhooks/webhook-events-and-payloads#push).
Confirm that the workflow completes successfully, then report the tag and run; do not wait for the
new version to appear on npm. The developer verifies the published package on the registry.

Use the [starter's README](../templates/plugin/README.md#install) from the first commit, even
while the plugin is private. Show the npm package name in the CLI and Desktop installation
instructions. Keep [local linking](development.md#link-a-checkout) under **Development**.
At release, verify the README commands against the manifest and check
[dsh compatibility](reliability.md#version-gating).

Write for someone deciding whether to install or update the plugin.

- Lead with what users can do, what works differently or which problem is fixed. Use the
  labels people see in dsh. For a fix, describe when the problem occurred and what happens now.
- Put updates that require action under **Breaking Changes**, say who needs to act, give the exact
  command or menu path, and explain what happens to existing settings when relevant.
- Combine related changes into one outcome. For a first release, describe the features users
  get. Skip intermediate designs, implementation details, refactors, formatting and test-only edits.
- Describe changes with the words users see in the interface, not source or design vocabulary.
  Name the affected control, label, text or visible result; leave out CSS properties, design
  tokens, component names and internal data terms. For a subtle visual change, say where users
  see it and what looks different, and omit implementation details they cannot observe.

For example, “Git History refreshes when you switch back to dsh after a fetch in your terminal”
tells users when they’ll see new commits. “Added a window focus listener” leaves that unclear.
“Remote names beside their local branch are italicized” describes what users see; “paired remote
names use the primary text color” relies on design-system vocabulary users do not share.

See also [architecture](../ARCHITECTURE.md) and [what validation enforces](testing.md#workspace-checks).
