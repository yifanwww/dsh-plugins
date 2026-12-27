import { readFileSync } from 'node:fs';

export const lifecycleFile = new URL('../plugin-lifecycle.json', import.meta.url);
export const slugPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const stages = ['proposal', 'private-development', 'release-ready', 'active-development', 'maintenance', 'deprecated'];

/** Validate before either checking the workspace or rewriting the registry during scaffolding. */
export function readLifecycle() {
  const registry = JSON.parse(readFileSync(lifecycleFile, 'utf8'));
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
    throw new Error('expected an object with one list per recorded stage');
  }
  for (const stage of Object.keys(registry)) {
    if (!stages.includes(stage)) throw new Error(`unknown stage "${stage}"`);
  }
  const seen = new Set();
  for (const stage of stages) {
    if (!Array.isArray(registry[stage])) throw new Error(`expected a list of slugs for "${stage}"`);
    for (const slug of registry[stage]) {
      if (typeof slug !== 'string' || !slugPattern.test(slug)) throw new Error(`invalid slug in "${stage}"`);
      if (seen.has(slug)) throw new Error(`duplicate plugin slug "${slug}"`);
      seen.add(slug);
    }
  }
  return registry;
}
