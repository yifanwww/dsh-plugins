import { expect, test } from 'vitest';
import manifest from '../../../package.json' with { type: 'json' };
import { unscopedPackageName } from '../../../../../test-support/plugin-name.js';
import * as host from '../index.js';

test('Host entry keeps its Loader metadata', () => {
  expect(host.name).toBe(unscopedPackageName(manifest.name));
  expect(host.inject).toEqual(['connection']);
});
