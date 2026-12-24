import { expect, test } from 'vitest';
import * as host from '../index.js';
import * as git from '../git.js';
import * as settings from '../settings.js';

test('Host entry and helper modules keep their published exports', () => {
  expect(typeof host.apply).toBe('function');
  expect(typeof host.createRoutes).toBe('function');
  expect(typeof git.readRepository).toBe('function');
  expect(settings.DEFAULT_SETTINGS).toEqual({ initialLoadSize: 300, loadMoreSize: 300 });
  expect('default' in host).toBe(false);
});
