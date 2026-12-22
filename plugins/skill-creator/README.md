# Skill creator

Turn a workflow into a DeepSeek Harness skill you can reuse across sessions.

## Install

**Tagged release 0.1.1**

```sh
dsh plugin add "github:yifanwww/dsh-plugins#skill-creator_v0.1.1&path:plugins/skill-creator"
```

**Development version**

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/skill-creator"
```

On Desktop, paste the source inside the quotes into **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/skill-creator`.

## What it does

Adds `skill-creator` to the skill catalog for sessions in this profile. It guides the agent
through choosing a project or user location, writing `SKILL.md` and describing when the skill
should trigger.

## Usage

Ask for a skill in a message, or invoke it explicitly.

> /skill-creator Turn our release checklist into a project skill. Use it when someone asks to
> prepare a release, and ask which version to target first.

For an existing skill, try “This skill never triggers when I ask for a release. Rewrite its
description.” Review the draft, then invoke the new skill by name to try it.

## Limitations

- The plugin supplies instructions. Creating files depends on the agent's file tools. Review
  and testing are manual.
- A project or user skill named `skill-creator` takes precedence over the bundled copy.
- Keep trigger descriptions within the 500-character catalog limit. The body loads on demand.

## Development

The Host provider is authored in [TypeScript](src/host/index.ts) and compiled to
[lib/index.js](lib/index.js). It reads [the instructions](assets/skill/skill-creator.md) on each
load. In a [linked checkout](../../docs/development.md#link-a-checkout), edits to the body apply
on the next load. Rebuild and restart the Host after changing the provider. Run the build,
type-check and provider tests from the repository root.

```sh
pnpm --filter @dshai/skill-creator build
pnpm --filter @dshai/skill-creator typecheck
pnpm --filter @dshai/skill-creator test
```

## Changelog

[Skill creator release history](CHANGELOG.md)
