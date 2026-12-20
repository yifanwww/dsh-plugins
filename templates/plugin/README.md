# {{TITLE}}

{{DESCRIPTION}}

## Install

<!-- The Git source works once this plugin is on the default branch. -->

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/{{SLUG}}"
```

On Desktop, paste the source inside the quotes into **Plugins → Add plugin**.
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

Follow the [workspace setup](../../docs/development.md) and edit `src/client.tsx`.
Run these commands from the repository root.

```sh
pnpm --filter {{PACKAGE_NAME}} build
pnpm --filter {{PACKAGE_NAME}} typecheck
```

## Changelog

[{{TITLE}} release history](CHANGELOG.md)
