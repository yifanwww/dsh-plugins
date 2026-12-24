import { expect, test } from 'vitest';
import * as host from '../../../lib/host/index.js';

test('built Host entry keeps its Loader exports', () => {
  expect(host.name).toBe('settings-plugins');
  expect(typeof host.apply).toBe('function');
  expect('default' in host).toBe(false);
});
