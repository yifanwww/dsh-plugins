import { expect, test } from 'vitest';
import * as host from '../../../lib/host/index.js';
import * as github from '../../../lib/host/github.js';

test('built Host entry and helper module keep their published exports', () => {
  expect(host.name).toBe('github');
  expect(host.inject).toEqual(['connection']);
  expect(host.ROUTES).toEqual({
    state: '/api/dsh-plugin-github/state',
    settings: '/api/dsh-plugin-github/settings',
    items: '/api/dsh-plugin-github/items',
    detail: '/api/dsh-plugin-github/detail',
  });
  expect(typeof host.apply).toBe('function');
  expect(typeof github.createGitHubClient).toBe('function');
  expect('default' in host).toBe(false);
});
