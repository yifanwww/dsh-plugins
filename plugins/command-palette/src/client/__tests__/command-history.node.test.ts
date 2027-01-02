import { describe, expect, test, vi } from 'vitest';
import {
  CommandHistory,
  RECENT_COMMANDS_LIMIT,
  RECENT_COMMANDS_STORAGE_KEY,
  type RecentCommandsStorage,
} from '../command-history.js';

function createStorage(initial: string | null = null): {
  readonly storage: RecentCommandsStorage;
  readonly writes: string[];
  value(): string | null;
  failRead(): void;
  failWrite(): void;
} {
  let value = initial;
  let readFailure = false;
  let writeFailure = false;
  const writes: string[] = [];
  return {
    storage: {
      getItem: (key) => {
        if (readFailure) throw new Error('storage unavailable');
        return key === RECENT_COMMANDS_STORAGE_KEY ? value : null;
      },
      setItem: (key, next) => {
        if (writeFailure) throw new Error('quota exceeded');
        if (key === RECENT_COMMANDS_STORAGE_KEY) {
          value = next;
          writes.push(next);
        }
      },
    },
    writes,
    value: () => value,
    failRead: () => {
      readFailure = true;
    },
    failWrite: () => {
      writeFailure = true;
    },
  };
}

describe('command history', () => {
  test('loads a deduplicated, bounded list and ignores malformed storage', () => {
    const entries = Array.from({ length: 60 }, (_, index) => `command-${index}`);
    const initial = JSON.stringify(['first', '', 7, null, 'second', 'first', ...entries]);
    const loaded = new CommandHistory(createStorage(initial).storage);
    expect(loaded.getSnapshot()).toHaveLength(RECENT_COMMANDS_LIMIT);
    expect(loaded.getSnapshot().slice(0, 4)).toEqual(['first', 'second', 'command-0', 'command-1']);
    expect(new Set(loaded.getSnapshot()).size).toBe(RECENT_COMMANDS_LIMIT);

    for (const raw of ['not json', '{}', 'null', '{"ids":["a"]}', '"a"']) {
      expect(new CommandHistory(createStorage(raw).storage).getSnapshot()).toEqual([]);
    }

    const failing = createStorage();
    failing.failRead();
    expect(new CommandHistory(failing.storage).getSnapshot()).toEqual([]);
  });

  test('records newest first, moves repeats to the front, removes entries, and caps history', () => {
    const memory = createStorage();
    const history = new CommandHistory(memory.storage);
    const listener = vi.fn();
    const unsubscribe = history.subscribe(listener);

    history.record('alpha');
    history.record('beta');
    history.record('alpha');
    expect(history.getSnapshot()).toEqual(['alpha', 'beta']);
    expect(listener).toHaveBeenCalledTimes(3);
    expect(memory.writes).toHaveLength(3);
    expect(JSON.parse(memory.value() ?? 'null')).toEqual(['alpha', 'beta']);

    history.record('alpha');
    expect(listener).toHaveBeenCalledTimes(3);
    expect(memory.writes).toHaveLength(3);

    history.remove('missing');
    history.remove('alpha');
    expect(history.getSnapshot()).toEqual(['beta']);
    expect(listener).toHaveBeenCalledTimes(4);
    expect(JSON.parse(memory.value() ?? 'null')).toEqual(['beta']);

    for (let index = 0; index < RECENT_COMMANDS_LIMIT + 5; index += 1) history.record(`command-${index}`);
    expect(history.getSnapshot()).toHaveLength(RECENT_COMMANDS_LIMIT);
    expect(history.getSnapshot()[0]).toBe(`command-${RECENT_COMMANDS_LIMIT + 4}`);
    expect(history.getSnapshot().at(-1)).toBe('command-5');
    expect(JSON.parse(memory.value() ?? 'null')).toEqual(history.getSnapshot());

    unsubscribe();
    history.remove('command-54');
    expect(listener).toHaveBeenCalledTimes(RECENT_COMMANDS_LIMIT + 9);
  });

  test('keeps working in page memory when storage writes fail or storage is absent', () => {
    const memory = createStorage();
    const history = new CommandHistory(memory.storage);
    memory.failWrite();
    const listener = vi.fn();
    history.subscribe(listener);

    expect(() => {
      history.record('alpha');
    }).not.toThrow();
    expect(history.getSnapshot()).toEqual(['alpha']);
    expect(listener).toHaveBeenCalledTimes(1);
    history.record('beta');
    history.remove('alpha');
    expect(history.getSnapshot()).toEqual(['beta']);

    const memoryOnly = new CommandHistory(null);
    memoryOnly.record('gamma');
    expect(memoryOnly.getSnapshot()).toEqual(['gamma']);
    memoryOnly.remove('gamma');
    expect(memoryOnly.getSnapshot()).toEqual([]);
  });
});
