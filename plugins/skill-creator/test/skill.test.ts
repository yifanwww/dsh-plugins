import assert from 'node:assert/strict';
import { test } from 'vitest';
import type { SkillCandidate, SkillProvider, SkillProviderControl } from '@deepseek-ai/dsh-skill';
import { apply } from '../lib/index.js';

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
  apply(ctx);
  assert.ok(provider);
  return provider;
}

/** The bundled provider returns the complete-array form of the list result. */
async function listedCandidates(provider: SkillProvider): Promise<readonly SkillCandidate[]> {
  const result = await provider.list({});
  assert.ok(Array.isArray(result));
  return result;
}

test('registers one bundled candidate with the catalog description limits', async () => {
  const provider = registeredProvider();
  assert.equal(provider.name, 'skill-creator');

  const candidates = await listedCandidates(provider);
  assert.equal(candidates.length, 1);
  const [candidate] = candidates;
  assert.equal(candidate.name, 'skill-creator');
  assert.equal(candidate.provider, 'skill-creator');
  assert.equal(candidate.source, 'bundled');
  assert.equal(candidate.rank, 600);
  assert.deepEqual(candidate.invocation, { modelInvocable: true, userInvocable: true });
  assert.ok(candidate.description.length <= 500, 'description must fit the catalog cap');
});

test('loads the body from the package assets on each call', async () => {
  const provider = registeredProvider();
  const [candidate] = await listedCandidates(provider);

  const definition = await provider.get(candidate, {});
  assert.ok(definition);
  assert.equal(definition.name, 'skill-creator');
  assert.ok(!definition.content.startsWith('---'), 'the loaded body carries no frontmatter');
  assert.match(definition.content, /^# Creating DSH skills/);
  assert.ok(definition.resourceBase?.kind === 'directory');
  assert.ok(
    definition.resourceBase.path.endsWith('assets\\skill\\') || definition.resourceBase.path.endsWith('assets/skill/'),
  );
});
