/**
 * VS Code-style command text matching. A contiguous whole-query substring wins
 * first; otherwise the query matches left-to-right from separator-delimited
 * word starts, continuing contiguously inside a word and never reusing a
 * character. Returned ranges are offsets into the original displayed text.
 */
import { foldText } from './session-search.js';
import type { SessionSearchHighlightSpan } from './types.js';

const WORD_SEPARATORS = new Set('()[]{}<>`\'"-/;:,.?!');

function isWordSeparator(char: string | undefined): boolean {
  if (char === undefined || char === '') return false;
  return WORD_SEPARATORS.has(char) || /\s/u.test(char);
}

function charactersMatch(left: string, right: string): boolean {
  return left === right || (isWordSeparator(left) && isWordSeparator(right));
}

function nextWord(text: string, start: number): number {
  for (let index = start; index < text.length; index += 1) {
    if (isWordSeparator(text[index]) || (index > 0 && isWordSeparator(text[index - 1]))) {
      return index;
    }
  }
  return text.length;
}

function joinRange(
  head: SessionSearchHighlightSpan,
  tail: readonly SessionSearchHighlightSpan[],
): SessionSearchHighlightSpan[] {
  if (tail.length === 0) return [head];
  const first = tail[0] as SessionSearchHighlightSpan;
  if (head.end === first.start) {
    return [{ start: head.start, end: first.end }, ...tail.slice(1)];
  }
  return [head, ...tail];
}

function matchWords(word: string, target: string): SessionSearchHighlightSpan[] | null {
  const memo = new Map<number, SessionSearchHighlightSpan[] | null>();
  const clone = (ranges: SessionSearchHighlightSpan[] | null): SessionSearchHighlightSpan[] | null =>
    ranges === null ? null : ranges.map((range) => ({ ...range }));

  const visit = (wordIndex: number, targetIndex: number): SessionSearchHighlightSpan[] | null => {
    if (wordIndex === word.length) return [];
    if (targetIndex === target.length) return null;
    const patternChar = word[wordIndex] as string;
    const targetChar = target[targetIndex] as string;
    if (!charactersMatch(patternChar, targetChar)) return null;

    const key = wordIndex * (target.length + 1) + targetIndex;
    const cached = memo.get(key);
    if (cached !== undefined) return clone(cached);

    let nextTargetIndex = targetIndex + 1;
    let result = visit(wordIndex + 1, nextTargetIndex);
    while (!result && (nextTargetIndex = nextWord(target, nextTargetIndex)) < target.length) {
      result = visit(wordIndex + 1, nextTargetIndex);
      nextTargetIndex += 1;
    }
    if (!result) {
      memo.set(key, null);
      return null;
    }

    const computed =
      patternChar === targetChar ? joinRange({ start: targetIndex, end: targetIndex + 1 }, result) : result;
    memo.set(key, clone(computed));
    return computed;
  };

  let result: SessionSearchHighlightSpan[] | null = null;
  let targetIndex = 0;
  while (targetIndex < target.length) {
    result = visit(0, targetIndex);
    if (result !== null) break;
    targetIndex = nextWord(target, targetIndex + 1);
  }
  return result;
}

interface FoldedText {
  readonly text: string;
  readonly starts: readonly number[];
  readonly ends: readonly number[];
}

function foldWithMap(value: string): FoldedText {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  for (const char of value) {
    const nextOffset = offset + char.length;
    const folded = foldText(char);
    if (folded === '') {
      if (starts.length > 0) {
        const lastStart = starts[starts.length - 1] as number;
        for (let index = starts.length - 1; index >= 0 && starts[index] === lastStart; index -= 1) {
          ends[index] = nextOffset;
        }
      }
    } else {
      text += folded;
      for (let index = 0; index < folded.length; index += 1) {
        starts.push(offset);
        ends.push(nextOffset);
      }
    }
    offset = nextOffset;
  }
  return { text, starts, ends };
}

function mergeRanges(text: string, ranges: readonly SessionSearchHighlightSpan[]): SessionSearchHighlightSpan[] {
  const merged: SessionSearchHighlightSpan[] = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (previous !== undefined && range.start <= previous.end) {
      merged[merged.length - 1] = { start: previous.start, end: Math.max(previous.end, range.end) };
    } else {
      merged.push(range);
    }
  }
  const trimmed: SessionSearchHighlightSpan[] = [];
  for (const range of merged) {
    let start = range.start;
    let end = range.end;
    while (start < end && isWordSeparator(text[start])) start += 1;
    while (end > start && isWordSeparator(text[end - 1])) end -= 1;
    let partStart = start;
    for (let index = start; index < end; index += 1) {
      if (/\s/u.test(text[index] as string)) {
        if (index > partStart) trimmed.push({ start: partStart, end: index });
        partStart = index + 1;
      }
    }
    if (end > partStart) trimmed.push({ start: partStart, end });
  }
  return trimmed;
}

function mapRanges(
  folded: FoldedText,
  ranges: readonly SessionSearchHighlightSpan[],
  original: string,
): SessionSearchHighlightSpan[] {
  const mapped: SessionSearchHighlightSpan[] = [];
  for (const range of ranges) {
    const start = folded.starts[range.start];
    const end = folded.ends[range.end - 1];
    if (start === undefined || end === undefined || end <= start) continue;
    mapped.push({ start, end });
  }
  return mergeRanges(original, mapped);
}

/** Match one query against displayed command text and return highlighted ranges. */
export function matchCommandText(text: string, query: string): readonly SessionSearchHighlightSpan[] | undefined {
  const foldedQuery = foldText(query).replace(/\s+/gu, ' ').trim();
  if (foldedQuery === '') return [];
  const folded = foldWithMap(text);
  const contiguous = folded.text.indexOf(foldedQuery);
  if (contiguous !== -1) {
    return mapRanges(folded, [{ start: contiguous, end: contiguous + foldedQuery.length }], text);
  }
  const ranges = matchWords(foldedQuery, folded.text);
  return ranges === null ? undefined : mapRanges(folded, ranges, text);
}
