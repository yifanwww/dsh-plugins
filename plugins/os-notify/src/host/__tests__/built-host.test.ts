import { expect, test } from 'vitest';
import * as host from '../../../lib/host/index.js';

test('built Host entry keeps its Loader exports and shared settings surface', () => {
  expect(host.name).toBe('os-notify');
  expect(host.inject).toEqual(['connection']);
  expect(host.ROUTE).toBe('/api/dsh-plugin-os-notify/config');
  expect(typeof host.apply).toBe('function');
  expect(typeof host.normalizeConfig).toBe('function');
  expect('default' in host).toBe(false);
});
