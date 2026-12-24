import { expect, test } from 'vitest';
import { visibleRefCount } from '../src/refs-overflow.ts';

test('visibleRefCount keeps every chip when the full row fits without an indicator', () => {
  expect(visibleRefCount([30, 64, 98], 100, 4, 24)).toBe(3);
  expect(visibleRefCount([30, 64, 100], 100, 4, 24)).toBe(3);
});

test('visibleRefCount reserves the last gap and the overflow indicator width', () => {
  // One chip fits before "+N": 30 + 4 + 24 = 58, while 64 + 4 + 24 = 92 and
  // the third chip is beyond the 100px container.
  expect(visibleRefCount([30, 64, 98, 132], 100, 4, 24)).toBe(2);
  // A wider count indicator can make the second chip stop fitting.
  expect(visibleRefCount([30, 64, 98, 132], 100, 4, 36)).toBe(1);
  expect(visibleRefCount([30, 64], 28, 4, 24)).toBe(0);
});

test('visibleRefCount handles an empty ref list', () => {
  expect(visibleRefCount([], 100, 4, 24)).toBe(0);
});
