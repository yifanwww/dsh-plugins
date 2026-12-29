# Developing a plugin

Use Node.js 26 and the pnpm version in [package.json](../package.json). Run `pnpm install` in
the checkout and `pnpm build` to generate the ignored runtime files in each plugin's `lib/`
directory. The root `prepare` script sets up Git hooks with Husky. Keep workspace commands outside
the dsh profile.

Run `pnpm clean` to remove the root coverage report and each plugin's `coverage/` and generated
`lib/` directories. It leaves dependencies, demo outputs and icon previews intact; run
`pnpm build` again before plugin validation, linking or packing.

## Start a plugin

Use the [lifecycle guide](lifecycle.md) to evaluate a proposal and decide when to begin work.
For an existing plugin, check [its stage](../plugin-lifecycle.json) before expanding its scope.

```sh
pnpm new composer-badge --title "Composer badge" --description "Show a badge below the chat composer."
```

[The generator](../scripts/new-plugin.mjs) copies the [starter](../templates/plugin/), fills in
the manifest, patch, locale and README, records the slug in `private-development` and builds
the initial Host and client. It accepts a new or proposed slug and refuses an existing directory.
The starter renders a badge in `conversation.composer.dock`.

1. Pick the [runtime boundary](../ARCHITECTURE.md#choosing-a-plugin-boundary) and look up the
   [dsh contract](references/plugin-development-notes.md#finding-dsh-apis) for the service
   or slot. Keep the Loader row. Use `config` on the row only with an exported `Config` schema.
2. Implement the Host in TypeScript under `src/host/`, as
   [Skill creator](../plugins/skill-creator/src/host/index.ts) does; `pnpm build` bundles it into
   `lib/host/index.js`. The starter uses the same TypeScript layout. For UI work edit
   `src/client/index.tsx` and its imports; put code used by both halves under `src/shared/`. For a
   host-only plugin follow the
   [host-only layout](conventions.md#package-layout).
3. Use [DSH built-in UI icons](conventions.md#icons) where they fit; replace the Plugin Manager
   `icon.svg` artwork, locale stubs and [Overview text and illustration](conventions.md#plugin-manager-metadata).
   Finish the README and add the plugin to the
   [agent map](../AGENTS.md#plugin-documents). Keep `"private": true` until the
   [first release commit](conventions.md#releases). The starter already has a
   `vitest.config.ts`, its `test` script, and a
   `src/host/__tests__/metadata.test.ts` that checks the Host name against the package name; it is
   discovered by the [root Vitest config](../vitest.config.ts) after scaffolding. Add focused
   Vitest tests under `src/host/__tests__/`, `src/client/__tests__/` or
   `src/shared/__tests__/` for the behavior you introduce. Tests import the source directly and
   need no build; use the [live check](testing.md#live-check) for generated bundles. The starter's
   `tsconfig.vitest.json` already includes the standard Vitest config, and its source type-check
   projects include any tests under those source folders.
4. Use `pnpm test` while editing, then run the
   [workspace checks](testing.md#workspace-checks) before finishing. Do not commit the generated
   files under `lib/`; the release workflow builds them for npm.

When a second plugin needs the same implementation, extract a private, stateless package under
`packages/*` following the [dependency conventions](conventions.md#dependencies). List it in each
consumer's `devDependencies` as `workspace:*`; the host and client bundlers inline runtime helpers.
Test-only helpers stay out of runtime bundles. [test-support](../packages/test-support/README.md)
holds the shared Vitest assertions, package-name parsing and UI-primitives stand-in. Never publish
a shared package or declare it in runtime `dependencies`.

```sh
pnpm --filter @dshai/composer-badge build
```

## Preview icons

`pnpm icon-preview` writes `out/icon-preview/icon-preview.png`. Pass slugs or paths to compare
candidates, for example `pnpm icon-preview composer-focus plugins/github/icon.svg`. Check margins
and contrast on both backgrounds at card size (36 px), row size (30 px) and enlarged (72 px).
This previews the Plugin Manager artwork only; client UI glyphs start with
[DSH built-in icons](conventions.md#icons).

## Link a checkout

For a live plugin check, use **Plugins → Add plugin** with the absolute path of the plugin
directory, or use the dsh tool with the equivalent arguments.

```text
plugin_manager action=install_bundle target=<absolute path to plugins/<slug>>
plugin_manager action=list_bundles
```

Look for `application: "applied"` and confirm the inventory has `availability: "profile"`,
`source: "link:..."` pointing to this checkout, `enabled: true`, the translated description and
`entryId: "include:<slug>"`. Build the package before linking: a Git checkout contains no runtime
files, and installing directly from GitHub is not supported. If the name is already present,
[check its source](reliability.md#installation-and-activation)
before changing anything. Follow the [live check](testing.md#live-check) for the changed feature.

## Reload

| Changed file in a linked package | How the running app sees it                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/client/` or imported CSS    | Run the package build. Client HMR watches the exported `lib/client.js` and can swap the new artifact.                          |
| Host or shared TypeScript        | Run the package build, then restart the app or trigger profile recomposition. Automatic watching requires an `hmr` watch root. |
| `package.json`                   | Restart the Loader row so dsh rereads the manifest.                                                                            |
| `cordis.patch.yml`               | dsh reads the bundle patch at install and recomposition.                                                                       |

Runtime helpers under `packages/*` are bundled into each consuming plugin. After changing one,
rebuild every affected plugin (or run the root `pnpm build`) before reloading; rebuilding only the
shared package generates nothing. Test-only helpers are loaded from source: rerun the affected
tests without rebuilding the plugins.

Use **Plugins** or `plugin_manager` (`set_bundle`) to change enabled state. Never edit the
profile files or dsh installation. Re-enabling a bundle can change its precedence.

## Remove a development link

Use **Plugins** or `plugin_manager` with `remove_bundle` for the intended test package. Confirm
the bundle is gone from the inventory. On Windows a [junction can remain](references/plugin-development-notes.md#2-removing-a-plugin).
Never recursively delete it. Report unexpected residue separately from the bundle's enabled state.

## Definition of done

- Run the [checks for your change](testing.md#workspace-checks). Review warnings and the final diff.
- For runtime or bundle changes, [verify the linked bundle](testing.md#live-check) and affected behavior.
  Check both locales, the icon and any declared detail page. For user-visible changes, follow
  the [release conventions](conventions.md#releases) for the pending-release list and changelogs.
- Report affected paths, commands run, live observations and remaining gaps. If dsh tools or
  the Plugins page are unavailable, identify the checks you could not run.

See also [conventions](conventions.md), [testing](testing.md) and [reliability](reliability.md).
