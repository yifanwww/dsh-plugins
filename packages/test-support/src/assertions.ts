import { expect } from 'vitest';

/**
 * Assert that a value is truthy without losing TypeScript's assertion narrowing.
 *
 * `expect(value).toBeTruthy()` checks the same condition but its signature does
 * not narrow the value, so tests that keep using the asserted value call this
 * helper instead.
 */
export function expectTruthy(value: unknown, message?: string): asserts value {
  expect(value, message).toBeTruthy();
}
