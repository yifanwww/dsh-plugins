import { expect, test } from 'vitest';
import * as host from '../index.js';

test('Host entry keeps its Loader exports', () => {
  expect(typeof host.apply).toBe('function');
  expect('default' in host).toBe(false);
});
