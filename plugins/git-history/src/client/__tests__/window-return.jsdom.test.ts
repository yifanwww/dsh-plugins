/**
 * Unit tests for the return-to-window trigger that refreshes Git History when
 * the user comes back from a terminal or another application.
 */
import { afterEach, expect, test, vi } from 'vitest';
import { onWindowReturn } from '../window-return.js';

interface PageOptions {
  visibility?: string;
  focused?: boolean;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function installPage({ visibility = 'visible', focused = true }: PageOptions = {}) {
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), {
    visibilityState: visibility,
    focused,
    hasFocus() {
      return this.focused;
    },
  });
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', document);
  return { window, document };
}

test('focus and visibility changes on the active page trigger a return refresh until disposal', () => {
  const { window, document } = installPage();
  let returns = 0;
  const stop = onWindowReturn(() => {
    returns += 1;
  });
  window.dispatchEvent(new Event('focus'));
  expect(returns, 'window focus refreshes the visible page').toBe(1);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(returns, 'becoming visible refreshes the focused page').toBe(2);
  stop();
  window.dispatchEvent(new Event('focus'));
  document.dispatchEvent(new Event('visibilitychange'));
  expect(returns, 'disposal removes both listeners').toBe(2);
});

test('hidden or unfocused pages do not refresh on window events', () => {
  const { window, document } = installPage({ visibility: 'hidden', focused: false });
  let returns = 0;
  const stop = onWindowReturn(() => {
    returns += 1;
  });
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('blur'));
  document.dispatchEvent(new Event('visibilitychange'));
  expect(returns, 'leaving or arriving hidden does not refresh').toBe(0);
  document.visibilityState = 'visible';
  document.focused = true;
  document.dispatchEvent(new Event('visibilitychange'));
  expect(returns, 'returning to a visible, focused page refreshes').toBe(1);
  document.focused = false;
  window.dispatchEvent(new Event('focus'));
  expect(returns, 'focus without document focus is ignored').toBe(1);
  stop();
});

test('the helper is a no-op without a browser window or document', () => {
  vi.stubGlobal('window', undefined);
  vi.stubGlobal('document', undefined);
  const stop = onWindowReturn(() => {
    throw new Error('there is no page to return to');
  });
  expect(typeof stop).toBe('function');
  stop();
});
