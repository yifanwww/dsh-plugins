import assert from 'node:assert/strict';
import { test } from 'node:test';
import { visibleRefCount } from '../src/refs-overflow.ts';

test('visibleRefCount keeps every chip when the full row fits without an indicator', () => {
  assert.equal(visibleRefCount([30, 64, 98], 100, 4, 24), 3);
  assert.equal(visibleRefCount([30, 64, 100], 100, 4, 24), 3);
});

test('visibleRefCount reserves the last gap and the overflow indicator width', () => {
  // One chip fits before "+N": 30 + 4 + 24 = 58, while 64 + 4 + 24 = 92 and
  // the third chip is beyond the 100px container.
  assert.equal(visibleRefCount([30, 64, 98, 132], 100, 4, 24), 2);
  // A wider count indicator can make the second chip stop fitting.
  assert.equal(visibleRefCount([30, 64, 98, 132], 100, 4, 36), 1);
  assert.equal(visibleRefCount([30, 64], 28, 4, 24), 0);
});

test('visibleRefCount handles an empty ref list', () => {
  assert.equal(visibleRefCount([], 100, 4, 24), 0);
});
