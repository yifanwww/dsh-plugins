# {{PACKAGE_NAME}}

{{DESCRIPTION}}

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/{{SLUG}}"
```

Remove it with `dsh plugin remove {{PACKAGE_NAME}}`, or from the app's **Plugins** page.

## What it does

<!-- The capability, in one or two sentences. Name the surface and the labels a
user sees. The whole README is the Plugin Manager detail page whenever no
`meta.detail` document is declared. -->

## Usage

<!-- How to trigger it, and what it reads or sends. -->

## Limitations

<!-- What it does not do, and any requirements or costs the user should know. -->

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check                                      # validate plugins and verify lib/client.js
pnpm typecheck                                  # typecheck plugins that define it
pnpm format                                     # write Prettier formatting

pnpm --filter {{PACKAGE_NAME}} build            # rebuild lib/client.js from src/client.tsx
pnpm --filter {{PACKAGE_NAME}} check:build      # fail when lib/client.js is stale
```

`lib/client.js` is generated from `src/client.tsx`; edit the TSX and rebuild rather than editing
the served file by hand. It is tracked so installing from the Git URL needs no build step, and
`.prettierignore` skips it. The root `pnpm check` runs this plugin's `check:build`, and
`pnpm typecheck` runs its TypeScript check, so a source edit without a matching rebuild fails the
check.

The browser half can import CSS from `src/client.tsx`: a plain `.css` import is global, while a
`.module.css` import returns a class map whose names are scoped per plugin and file. The build
embeds the compiled stylesheet in `lib/client.js`, so there is no separate CSS file to commit.
Images and fonts imported from CSS or TSX are inlined as data URLs.

Then install it once per profile: **Plugins > Add plugin** and give the
absolute path of this directory, or let an agent call
`plugin_manager` `install_bundle` with that path.

Browser changes are picked up by the running page once the build rewrites `lib/client.js`. Host
changes need the plugin to restart: restart the app, or configure the profile's `hmr` row (see
the repo's `docs/references/plugin-development-notes.md`).

### Before you ship

- Replace `icon.svg` with an icon that reads at row size (36×36 canvas, no
  text, no background tile).
- Translate `locale/zh.json`; `pnpm check` warns while its text says `TODO`.
- Keep `engines.dsh` in step with the dsh release you test against.
- The package starts at version `0.0.0`; the first release commit bumps it to `0.1.0`.
- Record user-visible changes under `## Unreleased` in `CHANGELOG.md`; leave
  the version bump and `{{SLUG}}_v<version>` tag to the release commit.

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
