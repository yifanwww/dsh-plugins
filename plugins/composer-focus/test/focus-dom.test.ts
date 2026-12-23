// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { apply } from '../src/client';

const stops: Array<() => void> = [];

function start(focus: () => void): void {
  const ctx: Parameters<typeof apply>[0] = {
    effect(callback) {
      const dispose = callback();
      if (typeof dispose === 'function') stops.push(dispose);
    },
    conversation: {
      input: {
        for: () => ({ focus }),
      },
    },
    uiSession: {
      adapter: {
        current: {
          getSnapshot: () => ({ key: 'session', ctx: {} }),
        },
      },
    },
    get: () => undefined,
  };
  apply(ctx);
}

afterEach(() => {
  for (const stop of stops.splice(0).reverse()) stop();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

test('focuses from a real DOM keydown and leaves the key default unhandled', () => {
  const focus = vi.fn();
  start(focus);
  document.body.innerHTML = '<button id="toolbar">Toolbar</button>';
  const toolbar = document.getElementById('toolbar');
  if (toolbar === null) throw new Error('test setup must create the toolbar');
  const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
  toolbar.dispatchEvent(event);

  expect(focus).toHaveBeenCalledTimes(1);
  expect(event.defaultPrevented).toBe(false);
});

test('leaves a real input element to the page and removes its listener on disposal', () => {
  const focus = vi.fn();
  start(focus);
  document.body.innerHTML = '<input id="other" /><button id="toolbar">Toolbar</button>';
  const input = document.getElementById('other');
  const toolbar = document.getElementById('toolbar');
  if (input === null || toolbar === null) throw new Error('test setup must create both elements');

  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
  expect(focus).not.toHaveBeenCalled();

  for (const stop of stops.splice(0).reverse()) stop();
  toolbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }));
  expect(focus).not.toHaveBeenCalled();
});
