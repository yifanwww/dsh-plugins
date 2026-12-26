// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import type { ConversationMatch } from '../conversation.js';
import { pickInitialMatchIndex, revealMatch } from '../scroll.js';
import { domRect, installRangeRects } from './fixtures.js';

let restoreRects: (() => void) | undefined;

afterEach(() => {
  restoreRects?.();
  restoreRects = undefined;
  vi.restoreAllMocks();
});

function makeMatch(text: string, index: number): ConversationMatch {
  const node = document.createTextNode(text);
  const range = document.createRange();
  range.selectNodeContents(node);
  return { range, index, ownerKey: String(index), ownerOffset: 0, blockIndex: index, ordinal: 0 };
}

test('starts at the first visible match instead of the first match overall', () => {
  document.body.innerHTML = '<div id="scroller"></div>';
  const scroller = document.getElementById('scroller');
  if (scroller === null) throw new Error('test fixture did not create the scroller');
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  restoreRects = installRangeRects(function (range) {
    return range.toString() === 'visible' ? domRect(10, 220, 40, 20) : domRect(10, 20, 40, 20);
  });
  const matches = [makeMatch('above', 0), makeMatch('visible', 1), makeMatch('below', 2)];
  expect(pickInitialMatchIndex(matches, scroller, null)).toBe(1);
});

test('uses the first match below the viewport, then wraps to the top', () => {
  document.body.innerHTML = '<div id="scroller"></div>';
  const scroller = document.getElementById('scroller');
  if (scroller === null) throw new Error('test fixture did not create the scroller');
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  restoreRects = installRangeRects((range) =>
    range.toString() === 'below' ? domRect(10, 800, 40, 20) : domRect(10, 20, 40, 20),
  );
  const matches = [makeMatch('above', 0), makeMatch('below', 1)];
  expect(pickInitialMatchIndex(matches, scroller, null)).toBe(1);
  expect(pickInitialMatchIndex([matches[0]!], scroller, null)).toBe(0);
});

test('starts after the selection boundary, then wraps at the end', () => {
  document.body.innerHTML = '<p id="text">one two one two one</p>';
  const paragraph = document.getElementById('text');
  const text = paragraph?.firstChild;
  if (!(text instanceof Text)) throw new Error('test fixture did not create the text node');
  const matches = [0, 8, 16].map((offset, index): ConversationMatch => {
    const range = document.createRange();
    range.setStart(text, offset);
    range.setEnd(text, offset + 3);
    return { range, index, ownerKey: 'm1', ownerOffset: offset, blockIndex: 0, ordinal: index };
  });
  const cursor = document.createRange();
  cursor.setStart(text, 9);
  cursor.collapse(true);
  expect(pickInitialMatchIndex(matches, document.body, null, cursor)).toBe(2);

  cursor.setStart(text, 19);
  cursor.collapse(true);
  expect(pickInitialMatchIndex(matches, document.body, null, cursor)).toBe(0);

  cursor.setStart(text, 0);
  cursor.collapse(true);
  expect(pickInitialMatchIndex(matches, document.body, null, cursor)).toBe(0);
});

test('scrolls just enough to reveal a match and stops above the composer', () => {
  document.body.innerHTML = '<div id="scroller"></div><div id="composer"></div>';
  const scroller = document.getElementById('scroller');
  const composer = document.getElementById('composer');
  if (scroller === null || composer === null) throw new Error('test fixture did not create layout nodes');
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  vi.spyOn(composer, 'getBoundingClientRect').mockReturnValue(domRect(0, 420, 600, 80));
  scroller.scrollTop = 400;
  restoreRects = installRangeRects(() => domRect(10, 450, 40, 20));
  const matches = [makeMatch('alpha', 0)];
  revealMatch(matches[0]!, scroller, composer);
  // The composer top is 420; the bar's 16px inset makes the bottom edge 404.
  expect(scroller.scrollTop).toBe(466);

  vi.restoreAllMocks();
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  vi.spyOn(composer, 'getBoundingClientRect').mockReturnValue(domRect(0, 420, 600, 80));
  scroller.scrollTop = 400;
  restoreRects();
  restoreRects = installRangeRects(() => domRect(10, 110, 40, 20));
  revealMatch(matches[0]!, scroller, composer);
  expect(scroller.scrollTop).toBe(394);
});

test('scrolls a nested process scroller before the conversation scrollport', () => {
  document.body.innerHTML = '<div id="scroller"><div id="inner"><p id="text">alpha</p></div></div>';
  const scroller = document.getElementById('scroller');
  const inner = document.getElementById('inner');
  const text = document.getElementById('text');
  if (scroller === null || inner === null || text === null) throw new Error('test fixture did not create nodes');
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(domRect(0, 100, 600, 400));
  vi.spyOn(inner, 'getBoundingClientRect').mockReturnValue(domRect(20, 150, 500, 200));
  Object.defineProperty(inner, 'scrollHeight', { configurable: true, value: 600 });
  Object.defineProperty(inner, 'clientHeight', { configurable: true, value: 200 });
  inner.style.overflowY = 'auto';
  const range = document.createRange();
  range.selectNodeContents(text);
  const match: ConversationMatch = {
    range,
    index: 0,
    ownerKey: 'm1',
    ownerOffset: 0,
    blockIndex: 0,
    ordinal: 0,
  };
  restoreRects = installRangeRects(() => domRect(30, 400, 40, 20));
  revealMatch(match, scroller, null);
  // The nested box ends at 350, so its 16px inset leaves 334 as the lower edge.
  expect(inner.scrollTop).toBe(86);
  expect(scroller.scrollTop).toBe(0);
});
