/**
 * Unit tests for the settings-change announcement that keeps an open Git
 * History view in step with the Settings card.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { announceSettings, onSettingsChanged } from '../src/settings-events.ts';

test('saved settings are announced to subscribers and stop after disposal', () => {
  const originalWindow = globalThis.window;
  try {
    globalThis.window = new EventTarget();
    const heard = [];
    const stop = onSettingsChanged((settings) => heard.push(settings));
    announceSettings({ initialLoadSize: 300, loadMoreSize: 100 });
    assert.deepEqual(heard, [{ initialLoadSize: 300, loadMoreSize: 100 }]);
    stop();
    announceSettings({ initialLoadSize: 300, loadMoreSize: 300 });
    assert.equal(heard.length, 1);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
