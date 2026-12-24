/**
 * Unit tests for the browser half's view memory: what the GitHub panel last
 * showed, kept in page memory across panel mounts.
 */
import { expect, test } from 'vitest';
import {
  forgetRepository,
  opensOnWelcomePage,
  rememberRepository,
  rememberWelcomePage,
  viewMemory,
} from '../src/view-memory.ts';

test('the view memory keeps the welcome page and the chosen repository across mounts', () => {
  expect(opensOnWelcomePage(), 'a fresh module starts on the welcome page').toBe(true);
  expect(viewMemory.repository).toBe(null);

  rememberRepository('octocat/hello-world');
  expect(viewMemory.repository).toBe('octocat/hello-world');
  expect(opensOnWelcomePage(), 'an opened repository is shown on the next mount').toBe(false);

  rememberWelcomePage();
  expect(viewMemory.repository, 'switching back keeps the repository remembered').toBe('octocat/hello-world');
  expect(opensOnWelcomePage(), 'the welcome page stays open on the next mount').toBe(true);

  rememberRepository('octocat/hello-world');
  expect(opensOnWelcomePage(), 'choosing a repository leaves the welcome page again').toBe(false);

  forgetRepository();
  expect(viewMemory.repository).toBe(null);
  expect(opensOnWelcomePage(), 'a removed repository returns to the welcome page').toBe(true);
});
