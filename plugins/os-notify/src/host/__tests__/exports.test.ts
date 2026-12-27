import { expect, test } from 'vitest';
import * as host from '../index.js';

test('Host entry keeps its Loader exports and shared settings surface', () => {
  expect(host.ROUTE).toBe('/api/dsh-plugin-os-notify/config');
  expect(host.FOCUS_ROUTE).toBe('/api/dsh-plugin-os-notify/focus-window');
  expect(typeof host.apply).toBe('function');
  expect(typeof host.normalizeConfig).toBe('function');
  expect('default' in host).toBe(false);
});
