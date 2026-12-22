/**
 * Unit tests for the browser half's auto load-more scroll-end detection.
 *
 * The hook's IntersectionObserver triggers a geometry check; these pin that
 * check so a marker just below the viewport does not load early and one that
 * touches or enters the viewport does.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAtScrollEnd } from '../src/auto-load-more.ts';

const viewport = { top: 100, bottom: 500 };

test('the end marker is reached once it enters the scroll viewport', () => {
  assert.equal(isAtScrollEnd(viewport, { top: 501, bottom: 513 }), false, 'a marker below the viewport is not reached');
  assert.equal(isAtScrollEnd(viewport, { top: 500, bottom: 512 }), true, 'touching the bottom edge counts as reached');
  assert.equal(isAtScrollEnd(viewport, { top: 450, bottom: 462 }), true, 'a marker inside the viewport is reached');
  assert.equal(isAtScrollEnd(viewport, { top: 100, bottom: 112 }), true, 'a marker at the top edge is still reached');
  assert.equal(isAtScrollEnd(viewport, { top: 50, bottom: 99 }), false, 'a marker above the viewport is not reached');
  assert.equal(isAtScrollEnd(viewport, { top: 50, bottom: 100 }), true, 'touching the top edge counts as reached');
});
