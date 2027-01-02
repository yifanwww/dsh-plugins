import { afterEach, describe, expect, test } from 'vitest';
import { CommandHistory, RECENT_COMMANDS_STORAGE_KEY } from '../command-history.js';

afterEach(() => {
  localStorage.removeItem(RECENT_COMMANDS_STORAGE_KEY);
});

describe('browser command history storage', () => {
  test('reads and writes the versioned origin-scoped localStorage key', () => {
    localStorage.setItem(RECENT_COMMANDS_STORAGE_KEY, JSON.stringify(['goto:panel:plugins']));
    const history = new CommandHistory();
    expect(history.getSnapshot()).toEqual(['goto:panel:plugins']);

    history.record('goto:settings');
    expect(JSON.parse(localStorage.getItem(RECENT_COMMANDS_STORAGE_KEY) ?? 'null')).toEqual([
      'goto:settings',
      'goto:panel:plugins',
    ]);
    expect(new CommandHistory().getSnapshot()).toEqual(['goto:settings', 'goto:panel:plugins']);

    history.remove('goto:settings');
    expect(new CommandHistory().getSnapshot()).toEqual(['goto:panel:plugins']);
  });
});
