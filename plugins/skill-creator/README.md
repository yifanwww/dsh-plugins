# dsh-plugin-skill-creator

Teach the agent to write DeepSeek Harness skills in every session.

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/skill-creator"
```

Remove it with `dsh plugin remove dsh-plugin-skill-creator`, or from the app's **Plugins** page.

## What it does

Registers one bundled skill, `skill-creator`, with the skill registry. It appears in the session
catalog of every session in this profile and loads on demand — no files in `.agents/skills` needed.

The skill covers where a DSH skill lives, the frontmatter keys the registry actually reads, and how
to write a body that survives the catalog's description cap. It is instructions only: it asks what
the skill should do and when it should trigger, writes the draft, and stops there. There is no
validator and no eval loop.

## Usage

- Ask for a skill: "make a skill for our release checklist", "turn this workflow into a skill", or
  "this skill never triggers — rewrite the description". The agent loads the skill by its
  description.
- Force it with `/skill-creator` in a message.
- Load it directly with the `skill` tool, by name.

The instructions ship with the package and are re-read on each load, so editing
`assets/skill/skill-creator.md` changes later loads without reinstalling. A host restart is not
required for the body, but `lib/index.js` changes do need one.

## Limitations

- **Instructions only.** It ships no scripts and cannot create a skill folder for you; it teaches
  the workflow that the agent then performs with its file tools.
- **Rank 600.** A project or user skill with the same name wins, which is intentional — the bundled
  copy is a fallback, not an override.
- **Catalog metadata only.** The session shows the name and a capped description; the body loads
  when selected, and a loaded body stays in the conversation until compaction.
- **No validation, no evaluation.** The checklist is manual by design.

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check    # validate manifests, patches, locales, icons, syntax
pnpm format   # rewrite with prettier; the pre-commit hook also formats staged files
pnpm test     # host-half unit tests
```

Then install it once per profile: **Plugins > Add plugin** and give the absolute path of this
directory, or let an agent call `plugin_manager` `install_bundle` with that path.

Host changes need the plugin to restart: restart the app, or configure the profile's `hmr` row (see
the repo's `docs/references/plugin-development-notes.md`). The skill body alone does not.

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
