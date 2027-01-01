import { expect, test } from 'vitest';
import { emptyGitHubViewMemory, normalizeGitHubViewMemory } from '../view-memory.js';

test('normalizeGitHubViewMemory keeps a selected repository or welcome page', () => {
  expect(emptyGitHubViewMemory()).toStrictEqual({ repository: null, home: true });
  expect(normalizeGitHubViewMemory(emptyGitHubViewMemory())).toStrictEqual(emptyGitHubViewMemory());
  expect(normalizeGitHubViewMemory({ repository: 'octo/demo', home: false })).toStrictEqual({
    repository: 'octo/demo',
    home: false,
  });
  expect(normalizeGitHubViewMemory({ repository: 'octo/demo', home: true })).toStrictEqual({
    repository: 'octo/demo',
    home: true,
  });
  expect(normalizeGitHubViewMemory({ repository: null, home: false })).toStrictEqual({
    repository: null,
    home: true,
  });
});

test('normalizeGitHubViewMemory rejects malformed views', () => {
  expect(normalizeGitHubViewMemory(null)).toBe(null);
  expect(normalizeGitHubViewMemory({})).toBe(null);
  expect(normalizeGitHubViewMemory({ repository: 'octo/demo' })).toBe(null);
  expect(normalizeGitHubViewMemory({ repository: '', home: false })).toBe(null);
  expect(normalizeGitHubViewMemory({ repository: 42, home: false })).toBe(null);
  expect(normalizeGitHubViewMemory({ repository: 'octo/demo', home: 'no' })).toBe(null);
});
