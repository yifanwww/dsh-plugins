/**
 * Host half of @dshai/skill-creator.
 *
 * Registers one bundled skill with the profile's skill registry, so every
 * session lists `skill-creator` in its catalog and loads the instructions on
 * demand through the `skill` tool or `/skill-creator`. The body is read from
 * `assets/skill/skill-creator.md` on each load, so editing that file changes
 * later loads without restarting the app.
 */
import { readFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';

import type { Context } from '@deepseek-ai/cordis';
import type { SkillCandidate, SkillProvider, SkillResourceBase } from '@deepseek-ai/dsh-skill';

const PROVIDER_NAME = 'skill-creator';
const SKILL_NAME = 'skill-creator';
// Bundled candidates rank below the project and user filesystem roots, so a
// same-name skill on disk intentionally wins over this one.
const BUNDLED_SKILL_RANK = 600;

const SKILL_DIR = resolve(import.meta.dirname, '../../assets/skill');
const SKILL_FILE = join(SKILL_DIR, 'skill-creator.md');
const RESOURCE_BASE: SkillResourceBase = {
  kind: 'directory',
  path: `${SKILL_DIR}${sep}`,
};

// Mirrors the skill catalog entry; keep it under 500 characters because the
// session catalog caps rendered descriptions there.
const DESCRIPTION =
  'Use when the user wants to create or revise a DeepSeek Harness skill — a SKILL.md folder that teaches an agent a task — including requests like "make a skill for X", "turn this workflow into a skill", or "this skill never triggers". Covers where skills live, the frontmatter DSH actually reads, and how to write a body that loads well.';

const CANDIDATE: SkillCandidate = {
  name: SKILL_NAME,
  description: DESCRIPTION,
  invocation: { modelInvocable: true, userInvocable: true },
  provider: PROVIDER_NAME,
  source: 'bundled',
  resourceBase: RESOURCE_BASE,
  rank: BUNDLED_SKILL_RANK,
  locator: SKILL_FILE,
};

const provider: SkillProvider = {
  name: PROVIDER_NAME,
  list: () => Promise.resolve([CANDIDATE]),
  async get() {
    return {
      name: CANDIDATE.name,
      description: CANDIDATE.description,
      invocation: CANDIDATE.invocation,
      provider: CANDIDATE.provider,
      source: CANDIDATE.source,
      resourceBase: CANDIDATE.resourceBase,
      content: await readFile(SKILL_FILE, 'utf8'),
    };
  },
};

export const name = 'skill-creator';
export const inject = ['skills'];

export function apply(ctx: Context): void {
  ctx.skills.registerProvider(() => provider);
}
