import { expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';
import type { Context } from '@deepseek-ai/cordis';
import type { SkillCandidate, SkillProvider, SkillProviderControl } from '@deepseek-ai/dsh-skill';
import { apply } from '../index.js';

/** Run `apply` against a minimal registry stand-in and return the provider. */
function registeredProvider(): SkillProvider {
  let provider: SkillProvider | undefined;
  const ctx = {
    skills: {
      registerProvider(factory: (control: SkillProviderControl) => SkillProvider) {
        provider = factory({ signal: new AbortController().signal, invalidate() {} });
        return () => {};
      },
    },
  };
  apply(ctx as unknown as Context);
  expectTruthy(provider);
  return provider;
}

/** The bundled provider returns the complete-array form of the list result. */
async function listedCandidates(provider: SkillProvider): Promise<readonly SkillCandidate[]> {
  const result = await provider.list({});
  expectTruthy(Array.isArray(result));
  return result;
}

test('registers one bundled candidate with the catalog description limits', async () => {
  const provider = registeredProvider();
  expect(provider.name).toBe('skill-creator');

  const candidates = await listedCandidates(provider);
  expect(candidates.length).toBe(1);
  const [candidate] = candidates;
  expect(candidate.name).toBe('skill-creator');
  expect(candidate.provider).toBe('skill-creator');
  expect(candidate.source).toBe('bundled');
  expect(candidate.rank).toBe(600);
  expect(candidate.invocation).toStrictEqual({ modelInvocable: true, userInvocable: true });
  expectTruthy(candidate.description.length <= 500, 'description must fit the catalog cap');
});

test('loads the body from the package assets on each call', async () => {
  const provider = registeredProvider();
  const [candidate] = await listedCandidates(provider);

  const definition = await provider.get(candidate, {});
  expectTruthy(definition);
  expect(definition.name).toBe('skill-creator');
  expectTruthy(!definition.content.startsWith('---'), 'the loaded body carries no frontmatter');
  expect(definition.content).toMatch(/^# Creating DSH skills/);
  expectTruthy(definition.resourceBase?.kind === 'directory');
  expectTruthy(
    definition.resourceBase.path.endsWith('assets\\skill\\') || definition.resourceBase.path.endsWith('assets/skill/'),
  );
});
