/**
 * Browser-local most-recently-used command history. Only command ids are
 * stored; the overlay reorders commands that are currently registered and
 * matching, so unavailable commands simply return when their source returns.
 */
import type { ObservableSnapshot } from './types.js';

/** Versioned origin-scoped key; the stored value is a newest-first string array. */
export const RECENT_COMMANDS_STORAGE_KEY = 'dsh.command-palette.recent-commands.v1';

/** Mirrors VS Code's default `workbench.commandPalette.history` capacity. */
export const RECENT_COMMANDS_LIMIT = 50;

export interface RecentCommandsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): RecentCommandsStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readStoredIds(storage: RecentCommandsStorage | null): readonly string[] {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(RECENT_COMMANDS_STORAGE_KEY) ?? null;
  } catch {
    return [];
  }
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const ids: string[] = [];
  for (const entry of parsed) {
    if (typeof entry !== 'string' || entry === '' || ids.includes(entry)) continue;
    ids.push(entry);
    if (ids.length >= RECENT_COMMANDS_LIMIT) break;
  }
  return ids;
}

/**
 * Ordered recent command ids, newest first. Every change publishes a new
 * snapshot and is written to storage when available. Read, parse and write
 * failures leave the in-memory history usable.
 */
export class CommandHistory implements ObservableSnapshot<readonly string[]> {
  private readonly storage: RecentCommandsStorage | null;
  private readonly listeners = new Set<() => void>();
  private ids: readonly string[];

  constructor(storage: RecentCommandsStorage | null = browserStorage()) {
    this.storage = storage;
    this.ids = readStoredIds(storage);
  }

  readonly getSnapshot = (): readonly string[] => this.ids;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly record = (commandId: string): void => {
    if (commandId === '' || this.ids[0] === commandId) return;
    const next = [commandId, ...this.ids.filter((id) => id !== commandId)].slice(0, RECENT_COMMANDS_LIMIT);
    this.commit(next);
  };

  readonly remove = (commandId: string): void => {
    if (!this.ids.includes(commandId)) return;
    this.commit(this.ids.filter((id) => id !== commandId));
  };

  private commit(next: readonly string[]): void {
    this.ids = next;
    try {
      this.storage?.setItem(RECENT_COMMANDS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota or access failures keep the history in page memory.
    }
    for (const listener of [...this.listeners]) listener();
  }
}
