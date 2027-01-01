import { describe, expect, test } from 'vitest';
import { metadataSegments, queryRanges, rangesToSegments, snippetSegments } from '../highlight.js';

describe('metadata highlighting', () => {
  test('marks every case-insensitive query term and merges overlapping ranges', () => {
    expect(queryRanges('Alpha project alpha', 'ALPHA')).toEqual([
      { start: 0, end: 5 },
      { start: 14, end: 19 },
    ]);
    expect(metadataSegments('Alpha project', 'alpha')).toEqual([
      { text: 'Alpha', marked: true },
      { text: ' project', marked: false },
    ]);
    expect(
      rangesToSegments('abcdef', [
        { start: 1, end: 4 },
        { start: 3, end: 2 },
        { start: 4, end: 9 },
      ]),
    ).toEqual([
      { text: 'a', marked: false },
      { text: 'bcd', marked: true },
      { text: 'ef', marked: false },
    ]);
  });
});

describe('Host snippet highlighting', () => {
  test('collapses whitespace while keeping stored offsets aligned', () => {
    const segments = snippetSegments('before   Alpha\n\tproject after', [{ start: 9, end: 14 }], 'response');
    expect(segments.map((segment) => segment.text).join('')).toBe('before Alpha project after');
    expect(segments.filter((segment) => segment.marked).map((segment) => segment.text)).toEqual(['Alpha']);
  });

  test('decodes tool-call JSON escapes before mapping highlights', () => {
    const snippet = '{"text":"line\\nAlpha \\u0042eta"}';
    const alphaStart = snippet.indexOf('Alpha');
    const segments = snippetSegments(snippet, [{ start: alphaStart, end: alphaStart + 15 }], 'tool-call');
    expect(segments.map((segment) => segment.text).join('')).toBe('{"text":"line Alpha Beta"}');
    expect(segments.filter((segment) => segment.marked).map((segment) => segment.text)).toEqual(['Alpha Beta']);
  });

  test('keeps a leading match visible inside a long excerpt', () => {
    const prefix = 'word '.repeat(20);
    const snippet = `${prefix}needle and more`;
    const start = snippet.indexOf('needle');
    const segments = snippetSegments(snippet, [{ start, end: start + 6 }], 'response');
    const text = segments.map((segment) => segment.text).join('');
    expect(text.startsWith('…')).toBe(true);
    expect(text).toContain('needle');
    expect(segments.find((segment) => segment.marked)?.text).toBe('needle');
  });
});
