/**
 * Unit tests for the browser half's commit display formatting.
 *
 * Dates are formatted in the local time zone, so fixed local Date values keep
 * the clock assertions independent of the machine's zone.
 */
import { expect, test } from 'vitest';
import { formatCommitDate, formatCommitDateWithTimeZone, formatDateTime, shortCommitHash } from '../format.js';

test('commit dates use a 24-hour clock', () => {
  const afternoon = new Date(2026, 8, 21, 15, 4, 0);
  const afternoonText = formatCommitDate(afternoon.getTime() / 1000);
  expect(afternoonText).toMatch(/15:04/);
  expect(afternoonText).not.toMatch(/(?:AM|PM|上午|下午)/i);

  const midnight = new Date(2026, 8, 21, 0, 5, 0);
  const midnightText = formatCommitDate(midnight.getTime() / 1000);
  expect(midnightText, 'midnight is written 00:05, not 12:05 or 24:05').toMatch(/00:05/);
});

test('commit dates accept ISO strings and empty values stay empty', () => {
  expect(formatDateTime('2026-09-21T15:04:00')).toMatch(/15:04/);
  expect(formatCommitDate(undefined)).toBe('');
  expect(formatDateTime('not a date')).toBe('');
});

test('expanded commit dates include the local time zone', () => {
  const afternoon = new Date(2026, 8, 21, 15, 4, 0);
  const dateText = formatCommitDateWithTimeZone(afternoon.getTime() / 1000);
  const timeZoneName =
    new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
      .formatToParts(afternoon)
      .find((part) => part.type === 'timeZoneName')?.value ?? '';

  expect(timeZoneName).not.toBe('');
  expect(dateText).toMatch(/15:04/);
  expect(dateText).toContain(timeZoneName);
  expect(formatCommitDate(afternoon.getTime() / 1000)).not.toContain(timeZoneName);
  expect(formatCommitDateWithTimeZone(undefined)).toBe('');
});

test('short commit hashes always use the first eight hex digits', () => {
  expect(shortCommitHash('0123456789abcdef0123456789abcdef01234567')).toBe('01234567');
  expect(shortCommitHash('abc')).toBe('abc');
});
