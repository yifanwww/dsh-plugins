import { expect, test } from 'vitest';
import * as host from '../../../lib/host/index.js';

test('built Host entry keeps its Loader exports', () => {
  expect(host.name).toBe('composer-focus');
  expect(typeof host.apply).toBe('function');
  expect('default' in host).toBe(false);
});
