/**
 * Unit tests for the browser half's view memory: what the GitHub panel last
 * showed, kept in page memory across panel mounts.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  forgetRepository,
  opensOnWelcomePage,
  rememberRepository,
  rememberWelcomePage,
  viewMemory,
} from '../src/view-memory.ts';

test('the view memory keeps the welcome page and the chosen repository across mounts', () => {
  assert.equal(opensOnWelcomePage(), true, 'a fresh module starts on the welcome page');
  assert.equal(viewMemory.repository, null);

  rememberRepository('octocat/hello-world');
  assert.equal(viewMemory.repository, 'octocat/hello-world');
  assert.equal(opensOnWelcomePage(), false, 'an opened repository is shown on the next mount');

  rememberWelcomePage();
  assert.equal(viewMemory.repository, 'octocat/hello-world', 'switching back keeps the repository remembered');
  assert.equal(opensOnWelcomePage(), true, 'the welcome page stays open on the next mount');

  rememberRepository('octocat/hello-world');
  assert.equal(opensOnWelcomePage(), false, 'choosing a repository leaves the welcome page again');

  forgetRepository();
  assert.equal(viewMemory.repository, null);
  assert.equal(opensOnWelcomePage(), true, 'a removed repository returns to the welcome page');
});
