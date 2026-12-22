/**
 * Unit tests for the browser half's commit display formatting.
 *
 * Dates are formatted in the local time zone, so fixed local Date values keep
 * the clock assertions independent of the machine's zone.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCommitDate, formatDateTime, shortCommitHash } from '../src/format.ts';

test('commit dates use a 24-hour clock', () => {
  const afternoon = new Date(2026, 8, 21, 15, 4, 0);
  const afternoonText = formatCommitDate(afternoon.getTime() / 1000);
  assert.match(afternoonText, /15:04/);
  assert.doesNotMatch(afternoonText, /(?:AM|PM|上午|下午)/i);

  const midnight = new Date(2026, 8, 21, 0, 5, 0);
  const midnightText = formatCommitDate(midnight.getTime() / 1000);
  assert.match(midnightText, /00:05/, 'midnight is written 00:05, not 12:05 or 24:05');
});

test('commit dates accept ISO strings and empty values stay empty', () => {
  assert.match(formatDateTime('2026-09-21T15:04:00'), /15:04/);
  assert.equal(formatCommitDate(undefined), '');
  assert.equal(formatDateTime('not a date'), '');
});

test('short commit hashes always use the first eight hex digits', () => {
  assert.equal(shortCommitHash('0123456789abcdef0123456789abcdef01234567'), '01234567');
  assert.equal(shortCommitHash('abc'), 'abc');
});
