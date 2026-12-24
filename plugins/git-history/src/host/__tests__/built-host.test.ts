import { expect, test } from 'vitest';
import * as host from '../../../lib/host/index.js';
import * as git from '../../../lib/host/git.js';
import * as settings from '../../../lib/host/settings.js';

test('built Host entry and helper modules keep their published exports', () => {
  expect(host.name).toBe('git-history');
  expect(host.inject).toEqual(['connection']);
  expect(typeof host.apply).toBe('function');
  expect(typeof host.createRoutes).toBe('function');
  expect(typeof git.readRepository).toBe('function');
  expect(settings.DEFAULT_SETTINGS).toEqual({ initialLoadSize: 300, loadMoreSize: 300 });
  expect('default' in host).toBe(false);
});
