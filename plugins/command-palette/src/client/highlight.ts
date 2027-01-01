/**
 * Turns Host highlight spans and metadata query terms into display segments.
 * The snippet cleanup mirrors the sidebar: whitespace runs collapse and
 * tool-call JSON arguments decode their escapes while stored offsets map onto
 * the displayed text.
 */
import type { SessionSearchField, SessionSearchHighlightSpan } from './types.js';

export interface TextSegment {
  readonly text: string;
  readonly marked: boolean;
}

const JSON_ESCAPES: Readonly<Record<string, string>> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
};

const NON_WORD = /^[^\p{L}\p{N}\p{M}_]*$/u;
const SNIPPET_LEAD_CHARS = 16;
const PHRASE_GAP = 3;

function validRanges(text: string, ranges: readonly SessionSearchHighlightSpan[]): SessionSearchHighlightSpan[] {
  const sorted = ranges
    .filter(({ start, end }) => start >= 0 && end > start && end <= text.length)
    .sort((left, right) => left.start - right.start || right.end - left.end);
  const merged: SessionSearchHighlightSpan[] = [];
  for (const range of sorted) {
    const previous = merged.at(-1);
    if (previous !== undefined && range.start < previous.end) continue;
    merged.push(range);
  }
  return merged;
}

/** Convert non-overlapping ranges into alternating plain and marked text runs. */
export function rangesToSegments(text: string, ranges: readonly SessionSearchHighlightSpan[]): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const { start, end } of validRanges(text, ranges)) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), marked: false });
    segments.push({ text: text.slice(start, end), marked: true });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), marked: false });
  return segments;
}

/**
 * Range of every query term in displayed text, ignoring case. Ranges are not
 * produced when lowercasing changes length because the offsets would drift.
 */
export function queryRanges(text: string, query: string): SessionSearchHighlightSpan[] {
  const lower = text.toLowerCase();
  if (lower.length !== text.length) return [];
  const found: SessionSearchHighlightSpan[] = [];
  for (const term of query.replaceAll('"', ' ').toLowerCase().split(/\s+/u)) {
    if (term === '') continue;
    for (let at = lower.indexOf(term); at !== -1; at = lower.indexOf(term, at + 1)) {
      found.push({ start: at, end: at + term.length });
    }
  }
  found.sort((left, right) => left.start - right.start || right.end - left.end);
  const merged: SessionSearchHighlightSpan[] = [];
  for (const range of found) {
    const previous = merged.at(-1);
    if (previous !== undefined && range.start <= previous.end) {
      merged[merged.length - 1] = {
        start: previous.start,
        end: Math.max(previous.end, range.end),
      };
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

/** Query-term segments for a session title or workspace label. */
export function metadataSegments(text: string, query: string): TextSegment[] {
  return rangesToSegments(text, queryRanges(text, query));
}

/** Displayed text of one JSON escape sequence or whitespace run. */
function displayedUnit(source: string): string {
  if (source.startsWith('\\u')) return String.fromCharCode(Number.parseInt(source.slice(2), 16));
  const escaped = source.length === 2 && source.startsWith('\\') ? JSON_ESCAPES[source[1] as string] : undefined;
  return escaped ?? ' ';
}

interface ReadableText {
  readonly text: string;
  readonly from: readonly number[];
  readonly to: readonly number[];
}

/** Clean an excerpt and map stored UTF-16 offsets onto the displayed text. */
function readable(text: string, field: SessionSearchField): ReadableText {
  const units = field === 'tool-call' ? /(?:\s|\\[nrt])+|\\(?:u[0-9a-fA-F]{4}|["\\/])/gu : /\s+/gu;
  let shown = '';
  const from: number[] = [];
  const to: number[] = [];
  let cursor = 0;
  const copy = (until: number): void => {
    for (; cursor < until; cursor += 1) {
      from.push(shown.length);
      to.push(shown.length);
      shown += text[cursor] as string;
    }
  };
  for (const unit of text.matchAll(units)) {
    copy(unit.index);
    const source = unit[0];
    const start = shown.length;
    shown += displayedUnit(source);
    from.push(start);
    to.push(start);
    for (let index = 1; index < source.length; index += 1) {
      from.push(start);
      to.push(shown.length);
    }
    cursor = unit.index + source.length;
  }
  copy(text.length);
  from.push(shown.length);
  to.push(shown.length);
  return { text: shown, from, to };
}

function leadingMatch(text: string, ranges: readonly SessionSearchHighlightSpan[]): number {
  let best = { start: ranges[0]?.start ?? 0, length: 0 };
  let run = best;
  let previousEnd = Number.NEGATIVE_INFINITY;
  for (const { start, end } of ranges) {
    const joins = start - previousEnd <= PHRASE_GAP && NON_WORD.test(text.slice(previousEnd, start));
    run = joins ? { start: run.start, length: run.length + end - start } : { start, length: end - start };
    if (run.length > best.length) best = run;
    previousEnd = end;
  }
  return best.start;
}

/**
 * Highlight segments for a Host snippet, keeping the longest run of nearby
 * matches visible within the two-line excerpt.
 */
export function snippetSegments(
  snippet: string,
  highlights: readonly SessionSearchHighlightSpan[],
  field: SessionSearchField,
): TextSegment[] {
  const shown = readable(snippet, field);
  const ranges = validRanges(snippet, highlights).flatMap(({ start, end }) => {
    const mapped = {
      start: shown.from[start] as number,
      end: shown.to[end] as number,
    };
    return mapped.end <= mapped.start ? [] : [mapped];
  });
  const first = leadingMatch(shown.text, ranges);
  let cursor = first > SNIPPET_LEAD_CHARS ? first - SNIPPET_LEAD_CHARS : 0;
  const unit = shown.text.charCodeAt(cursor);
  if (cursor > 0 && unit >= 0xdc00 && unit <= 0xdfff) cursor -= 1;
  const segments: TextSegment[] = cursor === 0 ? [] : [{ text: '…', marked: false }];
  for (const range of validRanges(shown.text, ranges)) {
    if (range.end <= cursor) continue;
    if (range.start < cursor) {
      segments.push({ text: shown.text.slice(cursor, range.end), marked: true });
      cursor = range.end;
      continue;
    }
    if (range.start > cursor) segments.push({ text: shown.text.slice(cursor, range.start), marked: false });
    segments.push({ text: shown.text.slice(range.start, range.end), marked: true });
    cursor = range.end;
  }
  if (cursor < shown.text.length) {
    segments.push({ text: shown.text.slice(cursor), marked: false });
  }
  return segments;
}
