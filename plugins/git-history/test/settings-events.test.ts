/**
 * Unit tests for the settings-change announcement that keeps an open Git
 * History view in step with the Settings card.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { announceSettings, onSettingsChanged } from '../src/settings-events.ts';
import type { Settings } from '../src/types.ts';

const testGlobals = globalThis as unknown as { window?: Window };

test('saved settings are announced to subscribers and stop after disposal', () => {
  const originalWindow = testGlobals.window;
  try {
    testGlobals.window = new EventTarget() as unknown as Window;
    const heard: Settings[] = [];
    const stop = onSettingsChanged((settings) => heard.push(settings));
    announceSettings({ initialLoadSize: 300, loadMoreSize: 100 });
    assert.deepEqual(heard, [{ initialLoadSize: 300, loadMoreSize: 100 }]);
    stop();
    announceSettings({ initialLoadSize: 300, loadMoreSize: 300 });
    assert.equal(heard.length, 1);
  } finally {
    if (originalWindow === undefined) delete testGlobals.window;
    else testGlobals.window = originalWindow;
  }
});
