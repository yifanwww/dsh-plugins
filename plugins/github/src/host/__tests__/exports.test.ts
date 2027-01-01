import { expect, test } from 'vitest';
import * as host from '../index.js';
import * as github from '../github.js';

test('Host entry and helper module keep their published exports', () => {
  expect(host.ROUTES).toEqual({
    state: '/api/dshai/github/state',
    settings: '/api/dshai/github/settings',
    items: '/api/dshai/github/items',
    detail: '/api/dshai/github/detail',
    view: '/api/dshai/github/view',
  });
  expect(typeof host.apply).toBe('function');
  expect(typeof github.createGitHubClient).toBe('function');
  expect('default' in host).toBe(false);
});
