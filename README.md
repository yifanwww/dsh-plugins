# dsh-plugins

Plugins for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh).
Install the ones you want in your Web or Desktop profile.

|                                        | Plugin                                                | What you can do                                                     |
| -------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------- |
| ![](plugins/composer-focus/icon.svg)   | [Composer focus](plugins/composer-focus/README.md)    | Start typing in a conversation to return to your draft.             |
| ![](plugins/find/icon.svg)             | [Find](plugins/find/README.md)                        | Find text in the conversation or a supported text file preview.     |
| ![](plugins/git-history/icon.svg)      | [Git History](plugins/git-history/README.md)          | Trace branches, merges and tags across your Git workspaces.         |
| ![](plugins/mermaid/icon.svg)          | [Mermaid diagrams](plugins/mermaid/README.md)         | Render Mermaid graphs inline in chat.                               |
| ![](plugins/os-notify/icon.svg)        | [OS Notifications](plugins/os-notify/README.md)       | Get a desktop alert when a turn ends or a session needs your input. |
| ![](plugins/settings-plugins/icon.svg) | [Plugin settings](plugins/settings-plugins/README.md) | Collect plugin settings cards in **Settings → Plugins**.            |
| ![](plugins/skill-creator/icon.svg)    | [Skill creator](plugins/skill-creator/README.md)      | Turn a workflow into a reusable dsh skill with `/skill-creator`.    |

## Install a plugin

Choose a plugin above for its install command, requirements and changelog. This example installs
**Composer focus** from the npm registry in a CLI-managed profile.

```sh
dsh plugin add @dshai/composer-focus
```

On **Desktop**, open **Plugins → Add plugin** and enter `@dshai/composer-focus`.
The Desktop app manages its own `desktop` profile. For another CLI profile, add `--profile <name>`
to the command.

Generated runtime files are not committed to Git, so installing a plugin from a GitHub source link
is not supported. Install published packages from npm.

Open a conversation, click a message and type a letter. It should appear in your draft.
To remove the plugin, use **Plugins** or run `dsh plugin remove @dshai/composer-focus`.

The workspace targets [dsh 0.4.0-rc.1](dsh-plugins.config.json). Each plugin declares its supported
versions in `engines.dsh`.

## Develop a plugin

Use Node.js 26 (the CI version) and the [pinned pnpm version](package.json). From a checkout, try
the starter with a badge below the composer.

```sh
pnpm install
pnpm build
pnpm new composer-badge --title "Composer badge" --description "Show a badge below the chat composer."
pnpm check:plugin
```

Link the new plugin's README from the [agent map](AGENTS.md#plugin-documents), then run
`pnpm check` to validate the plugins and documentation. The starter sets `"private": true`
and `pnpm new` records the plugin in [private development](docs/lifecycle.md#private-development).
The [first release commit](docs/conventions.md#releases) moves it into active development.

To try it locally, give **Plugins → Add plugin** the absolute path to `plugins/composer-badge`.
This links the checkout. Edit `src/client/index.tsx` inside the plugin and run
`pnpm --filter @dshai/composer-badge build` to refresh the badge.

Use `pnpm clean` to remove generated build and coverage outputs. Run `pnpm build` to regenerate them.
Run `pnpm test` while editing; it runs the workspace tests without a build. Use
`pnpm --filter <package> test` to run one package.

Private helper packages shared by multiple plugins live under `packages/` and are not published or
installed separately. Runtime helpers are bundled into each consuming plugin's generated output;
test-only helpers are imported directly by tests and test configuration.

See the [development guide](docs/development.md) for the full workflow,
[architecture](ARCHITECTURE.md) for how plugins run and [testing guide](docs/testing.md) for
checks to run before submitting changes.

## License

[MIT](LICENSE). [Git History](plugins/git-history/THIRD_PARTY_NOTICES.md) and
[GitHub](plugins/github/THIRD_PARTY_NOTICES.md) include third-party artwork.
