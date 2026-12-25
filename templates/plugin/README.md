# {{TITLE}}

{{DESCRIPTION}}

## Install

Follow the [workspace setup](../../docs/development.md) and build the plugin from the workspace root.

```sh
pnpm --filter {{PACKAGE_NAME}} build
```

In **Plugins → Add plugin**, enter the absolute path to `plugins/{{SLUG}}` to
[link your checkout](../../docs/development.md#link-a-checkout). To uninstall, use **Plugins**.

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

Edit `src/client/index.tsx`. Rebuild with the command above, then run these checks from
the workspace root.

```sh
pnpm --filter {{PACKAGE_NAME}} lint
pnpm --filter {{PACKAGE_NAME}} typecheck
pnpm --filter {{PACKAGE_NAME}} test
```

## Changelog

[{{TITLE}} release history](CHANGELOG.md)
