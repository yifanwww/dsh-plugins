# {{TITLE}}

{{DESCRIPTION}}

## Install

Install from the npm registry in a CLI-managed profile.

```sh
dsh plugin add {{PACKAGE_NAME}}
```

On Desktop, enter `{{PACKAGE_NAME}}` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove {{PACKAGE_NAME}}`.

## What it does

<!-- Replace the starter behavior below with the feature and its visible result. -->

Adds a **{{TITLE}}** badge below the chat composer.

## Usage

<!-- Give one concrete example, including setup and any data the plugin reads or sends. -->

Open a conversation and look below the message input for the badge.

## Limitations

<!-- Describe prerequisites, limits and recovery steps for the implemented feature. -->

The badge appears only while the conversation composer is mounted.

## Development

Edit `src/client/index.tsx`. Run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter {{PACKAGE_NAME}} build
pnpm --filter {{PACKAGE_NAME}} lint
pnpm --filter {{PACKAGE_NAME}} typecheck
pnpm --filter {{PACKAGE_NAME}} test
```

After building, [link your checkout](../../docs/development.md#link-a-checkout) at
`plugins/{{SLUG}}` to try local changes.

## Changelog

[{{TITLE}} release history](CHANGELOG.md)
