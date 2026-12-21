/**
 * Unit tests for the return-to-window trigger that refreshes Git History when
 * the user comes back from a terminal or another application.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onWindowReturn } from '../src/window-return.ts';

function installPage(t, { visibility = 'visible', focused = true } = {}) {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), {
    visibilityState: visibility,
    focused,
    hasFocus() {
      return this.focused;
    },
  });
  globalThis.window = window;
  globalThis.document = document;
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  });
  return { window, document };
}

test('focus and visibility changes on the active page trigger a return refresh until disposal', (t) => {
  const { window, document } = installPage(t);
  let returns = 0;
  const stop = onWindowReturn(() => {
    returns += 1;
  });
  window.dispatchEvent(new Event('focus'));
  assert.equal(returns, 1, 'window focus refreshes the visible page');
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(returns, 2, 'becoming visible refreshes the focused page');
  stop();
  window.dispatchEvent(new Event('focus'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(returns, 2, 'disposal removes both listeners');
});

test('hidden or unfocused pages do not refresh on window events', (t) => {
  const { window, document } = installPage(t, { visibility: 'hidden', focused: false });
  let returns = 0;
  const stop = onWindowReturn(() => {
    returns += 1;
  });
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('blur'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(returns, 0, 'leaving or arriving hidden does not refresh');
  document.visibilityState = 'visible';
  document.focused = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(returns, 1, 'returning to a visible, focused page refreshes');
  document.focused = false;
  window.dispatchEvent(new Event('focus'));
  assert.equal(returns, 1, 'focus without document focus is ignored');
  stop();
});

test('the helper is a no-op without a browser window or document', (t) => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  delete globalThis.window;
  delete globalThis.document;
  t.after(() => {
    if (originalWindow !== undefined) globalThis.window = originalWindow;
    if (originalDocument !== undefined) globalThis.document = originalDocument;
  });
  const stop = onWindowReturn(() => assert.fail('there is no page to return to'));
  assert.equal(typeof stop, 'function');
  stop();
});
