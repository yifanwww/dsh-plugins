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

Leave both enabled by default. Change a flag only when the user explicitly asks to restrict a
surface, and preserve an existing skill's choices during unrelated edits.

Any other key is ignored. In particular DSH does not enforce `allowed-tools` or act on
`compatibility`, so do not design a workflow that depends on them.

Write the description as **what it does plus when to use it**, with the phrasings a user would
actually type. Front-load it and keep it under 500 characters, because that is where the session
catalog truncates; a trigger sentence that arrives late never reaches the model. Add a boundary
only where a nearby request would otherwise look like a match; avoid catch-alls that attract
unrelated work.

## Writing the body

- Use the imperative and explain why a step matters. A capable model follows reasoning better than
  a wall of MUSTs.
- Assume a smart model: include only the non-obvious, DSH-specific knowledge. Do not explain what
  Markdown or a terminal is.
- Match specificity to risk. For open-ended work, state the outcome and decision criteria.
  Prescribe a fixed sequence or exact parameters only where deviation would break the result.
- Preserve the user's scope. A skill should not broaden the task, change unrelated configuration,
  or turn one example or preference into a universal rule.
- Keep it under roughly 500 lines. When conditional detail makes the body long, move it into
  `references/`. The loaded result gives the model the skill's base directory, so relative paths
  like `references/schema.md` and `scripts/run.py` resolve.
- Reference files one level deep from `SKILL.md`; avoid chains of references.
- Do not restate the description in the body, and do not add `README.md`, `CHANGELOG.md`, or other
  meta documents — the folder should contain only what the agent needs.
- Name the DSH tools the workflow should use (`present`, `subagent`, `load_workspace_dependencies`,
  the shell), so the model follows the intended path instead of improvising.

## Supporting files

Add resources when they improve the skill; a short, self-contained skill needs none.

- Put repeated or fragile logic in `scripts/`. Run a new or changed script before shipping it.
  Make failures and routine output clear and short, and avoid dumping large traces into context.
  When test runs keep producing the same helper, move it here.
- Put detailed guidance needed only in some modes in `references/`. Link each file from `SKILL.md`
  and explain when to read it. For a long reference, add a contents list or search terms.
- Put templates, images, and starter files that belong in the result in `assets/`, not in the
  model's instructions.

## Before writing

Extract what you can from the conversation first. Ask only what would change the skill:

1. What should the skill enable, and what does a good result look like?
2. What would a user say to trigger it — and what looks similar but should not?
3. Does it need scripts, references, or assets, or are instructions enough?

If the workflow is already clear, propose a concrete draft and ask the user to refine it. Show the
draft. When the user revises, fix the instruction that led to the problem rather than special-casing
that example.

## Testing it

Loading a skill once checks that it and its resources resolve; it does not show that it works. Check
the description against two or three realistic requests that should trigger it and one near miss
that should not. If the boundary is hard to tell, adjust the description.

For a non-trivial or risky skill, use the `subagent` tool when available. Give a fresh subagent a
realistic task, the skill path, and only the inputs the task needs; do not reveal the intended answer
or a suspected fix. Use a temporary workspace and inspect the results yourself instead of trusting
its summary. Compare with a baseline only when you need to know whether the skill helps. Revise
from observed failures rather than speculation, and skip this for simple skills.

## Checklist

- [ ] Folder name and `name` agree, both kebab-case.
- [ ] Description says when to use it, in the user's words, within 500 characters, and has an accurate
      trigger boundary.
- [ ] Body is imperative, specific to DSH, and free of restated description.
- [ ] Every referenced file exists, one level deep; the skill carries no unneeded resources or
      unfinished placeholders.
- [ ] Loaded once with `/name` or an explicit load request; a non-trivial skill had a fresh-subagent
      trial when warranted.

## Shipping it in a plugin

A project or user folder is enough for personal use. To distribute a skill, a host plugin registers
a provider with `ctx.skills.registerProvider(...)` whose candidate carries `rank` and `resourceBase`,
and whose `get()` returns the body — `@deepseek-ai/dsh-skill-badge` is the smallest working example.
Point `resourceBase` at the directory holding the skill's resources so relative paths resolve.
