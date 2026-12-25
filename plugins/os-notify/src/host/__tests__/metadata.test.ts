import { expect, test } from 'vitest';
import manifest from '../../../package.json' with { type: 'json' };
import { unscopedPackageName } from '@dshai/test-support/plugin-name';
import * as host from '../index.js';

test('Host entry keeps its Loader metadata', () => {
  expect(host.name).toBe(unscopedPackageName(manifest.name));
  expect(host.inject).toEqual(['connection']);
});
