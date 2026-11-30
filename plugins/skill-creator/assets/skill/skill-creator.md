# Creating DSH skills

A skill is a folder with a `SKILL.md`: frontmatter for routing, Markdown for instructions. DSH lists
its `name` and `description` in the session catalog, and loads the body only when the model calls
the `skill` tool or the user writes `/name`. Nothing else is automatic, so the description has to do
the triggering.

## Where it lives

| Scope   | Path                                                 |
| ------- | ---------------------------------------------------- |
| project | `<repo>/.agents/skills/<name>/SKILL.md`              |
| user    | `<dshHome>/skills/<name>/SKILL.md` (`~/.dsh/skills`) |

A flat `<name>.md` at the top of a root also works. Discovery is one level deep: nested
`**/SKILL.md` files are deliberately not found, so do not bury a skill in a subfolder.

## Frontmatter

`name` and `description` are required. `name` is kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) and should
match the folder name. Optional keys:

- `whenToUse` — an extra routing hint for human-facing surfaces. The model catalog and the loaded
  wrapper do not render it, so never put trigger information only here.
- `metadata` — free-form map; DSH parses it but renders none of it.
- `disable-model-invocation: true` — keep the skill out of the model catalog and `skill` tool.
- `user-invocable: false` — keep it out of `/name` commands. Both default to allowing their surface.

Any other key is ignored. In particular DSH does not enforce `allowed-tools` or act on
`compatibility`, so do not design a workflow that depends on them.

Write the description as **what it does plus when to use it**, with the phrasings a user would
actually type. Front-load it and keep it under 500 characters, because that is where the session
catalog truncates; a trigger sentence that arrives late never reaches the model.

## Writing the body

- Use the imperative and explain why a step matters. A capable model follows reasoning better than
  a wall of MUSTs.
- Assume a smart model: include only the non-obvious, DSH-specific knowledge. Do not explain what
  Markdown or a terminal is.
- Keep it under roughly 500 lines. When it grows, move detail into `references/` and say when to read
  each file. The loaded result gives the model the skill's base directory, so relative paths like
  `references/schema.md` and `scripts/run.py` resolve.
- Reference files one level deep from `SKILL.md`; avoid chains of references.
- Do not restate the description in the body, and do not add `README.md`, `CHANGELOG.md`, or other
  meta documents — the folder should contain only what the agent needs.
- Name the DSH tools the workflow should use (`present`, `subagent`, `load_workspace_dependencies`,
  the shell), so the model follows the intended path instead of improvising.

## Before writing

Ask, or extract from the conversation if the workflow is already there:

1. What should the skill enable, and what does a good result look like?
2. What would a user say to trigger it — and what looks similar but should not?
3. Does it need scripts, references, or assets, or are instructions enough?

Then write the draft and show it. When the user revises, prefer generalizing the instruction over
patching one example.

## Checklist

- [ ] Folder name and `name` agree, both kebab-case.
- [ ] Description says when to use it, in the user's words, within 500 characters.
- [ ] Body is imperative, specific to DSH, and free of restated description.
- [ ] Every referenced file exists, one level deep.
- [ ] Tried once: `/name` in a message, or ask the model to load it.

## Shipping it in a plugin

A project or user folder is enough for personal use. To distribute a skill, a host plugin registers
a provider with `ctx.skills.registerProvider(...)` whose candidate carries `rank` and `resourceBase`,
and whose `get()` returns the body — `@deepseek-ai/dsh-skill-badge` is the smallest working example.
