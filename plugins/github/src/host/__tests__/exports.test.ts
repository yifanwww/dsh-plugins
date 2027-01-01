import { expect, test } from 'vitest';
import * as host from '../index.js';
import * as github from '../github.js';

test('Host entry and helper module keep their published exports', () => {
  expect(host.ROUTES).toEqual({
    state: '/api/dsh-plugin-github/state',
    settings: '/api/dsh-plugin-github/settings',
    items: '/api/dsh-plugin-github/items',
    detail: '/api/dsh-plugin-github/detail',
    view: '/api/dsh-plugin-github/view',
  });
  expect(typeof host.apply).toBe('function');
  expect(typeof github.createGitHubClient).toBe('function');
  expect('default' in host).toBe(false);
});
