/**
 * Unit tests for the browser half's auto load-more scroll-end detection.
 *
 * The hook's IntersectionObserver triggers a geometry check; these pin that
 * check so a marker just below the viewport does not load early and one that
 * touches or enters the viewport does.
 */
import { expect, test } from 'vitest';
import { isAtScrollEnd } from '../src/auto-load-more.ts';

const viewport = { top: 100, bottom: 500 };

test('the end marker is reached once it enters the scroll viewport', () => {
  expect(isAtScrollEnd(viewport, { top: 501, bottom: 513 }), 'a marker below the viewport is not reached').toBe(false);
  expect(isAtScrollEnd(viewport, { top: 500, bottom: 512 }), 'touching the bottom edge counts as reached').toBe(true);
  expect(isAtScrollEnd(viewport, { top: 450, bottom: 462 }), 'a marker inside the viewport is reached').toBe(true);
  expect(isAtScrollEnd(viewport, { top: 100, bottom: 112 }), 'a marker at the top edge is still reached').toBe(true);
  expect(isAtScrollEnd(viewport, { top: 50, bottom: 99 }), 'a marker above the viewport is not reached').toBe(false);
  expect(isAtScrollEnd(viewport, { top: 50, bottom: 100 }), 'touching the top edge counts as reached').toBe(true);
});
