import type { PaletteCommand, PaletteCommandBase, PaletteFollowUp } from '../command-registry.js';
import type { LocaleChoiceSource, ThemeChoiceSource } from '../preference-picker.js';
import type {
  ObservableSnapshot,
  SessionListState,
  SessionSearchClient,
  SessionSearchFrame,
  SessionSearchStreamRequest,
  SessionSummary,
  ShortcutCatalogEntry,
  WorkspaceSnapshot,
  WorkspaceView,
} from '../types.js';

type QueueEntry =
  | { readonly kind: 'frame'; readonly frame: SessionSearchFrame }
  | { readonly kind: 'done' }
  | { readonly kind: 'error'; readonly error: unknown };

interface Waiter {
  resolve(value: IteratorResult<SessionSearchFrame>): void;
  reject(reason?: unknown): void;
}

export interface SearchCall {
  readonly request: SessionSearchStreamRequest;
  readonly signal: AbortSignal;
  push(frame: SessionSearchFrame): void;
  end(): void;
  fail(error: unknown): void;
}

/**
 * Manually driven async stream client. The stream ignores AbortSignal on
 * purpose so stale-frame tests can deliver frames after a query is superseded.
 */
export function createSearchHarness(): {
  readonly client: SessionSearchClient;
  readonly calls: readonly SearchCall[];
} {
  const calls: SearchCall[] = [];
  const client: SessionSearchClient = {
    searchStream(request, signal) {
      const queue: QueueEntry[] = [];
      let waiter: Waiter | undefined;
      const settle = (entry: QueueEntry): void => {
        const pending = waiter;
        if (pending === undefined) {
          queue.push(entry);
          return;
        }
        waiter = undefined;
        if (entry.kind === 'error') pending.reject(entry.error);
        else if (entry.kind === 'done') pending.resolve({ done: true, value: undefined });
        else pending.resolve({ done: false, value: entry.frame });
      };
      calls.push({
        request,
        signal,
        push: (frame) => {
          settle({ kind: 'frame', frame });
        },
        end: () => {
          settle({ kind: 'done' });
        },
        fail: (error) => {
          settle({ kind: 'error', error });
        },
      });
      return {
        [Symbol.asyncIterator]() {
          return {
            next(): Promise<IteratorResult<SessionSearchFrame>> {
              const entry = queue.shift();
              if (entry !== undefined) {
                if (entry.kind === 'error') return Promise.reject(entry.error);
                if (entry.kind === 'done') return Promise.resolve({ done: true, value: undefined });
                return Promise.resolve({ done: false, value: entry.frame });
              }
              return new Promise<IteratorResult<SessionSearchFrame>>((resolve, reject) => {
                waiter = { resolve, reject };
              });
            },
            return(): Promise<IteratorResult<SessionSearchFrame>> {
              return Promise.resolve({ done: true, value: undefined });
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

/** Client that yields one scripted frame list per call. */
export function scriptedSearchClient(scripts: readonly (readonly SessionSearchFrame[])[] = []): {
  readonly client: SessionSearchClient;
  readonly calls: Array<{
    readonly request: SessionSearchStreamRequest;
    readonly signal: AbortSignal;
  }>;
} {
  const calls: Array<{ readonly request: SessionSearchStreamRequest; readonly signal: AbortSignal }> = [];
  const client: SessionSearchClient = {
    searchStream(request, signal) {
      const index = calls.length;
      calls.push({ request, signal });
      const frames = scripts[index] ?? [];
      return (async function* () {
        for (const frame of frames) yield frame;
      })();
    },
  };
  return { client, calls };
}

export function makeSessionList(
  rows: readonly (Partial<SessionSummary> & Pick<SessionSummary, 'id'>)[],
): SessionListState {
  const byId: Record<string, SessionSummary> = {};
  const ids: string[] = [];
  for (const row of rows) {
    const summary: SessionSummary = {
      id: row.id,
      title: row.title ?? row.id,
      blank: row.blank ?? false,
      updatedAt: row.updatedAt ?? 0,
      ...(row.cwd === undefined ? {} : { cwd: row.cwd }),
      ...(row.origin === undefined ? {} : { origin: row.origin }),
    };
    ids.push(summary.id);
    byId[summary.id] = summary;
  }
  return { ids, byId };
}

export function makeWorkspaceSnapshot(
  workspaces: readonly (Partial<WorkspaceView> & Pick<WorkspaceView, 'workspaceId'>)[] = [],
  archivedSessionIds: readonly string[] = [],
): WorkspaceSnapshot {
  return {
    items: workspaces.map((workspace) => ({
      workspaceId: workspace.workspaceId,
      path: workspace.path ?? `C:\\work\\${workspace.workspaceId}`,
      title: workspace.title ?? workspace.workspaceId,
      sessionIds: workspace.sessionIds ?? [],
    })),
    archivedSessionIds,
  };
}

export type CommandOverrides = Partial<PaletteCommandBase> &
  Pick<PaletteCommandBase, 'id' | 'title'> & {
    readonly followUp?: PaletteFollowUp;
    readonly run?: () => void;
  };

export function makeCommand(overrides: CommandOverrides): PaletteCommand {
  const common: PaletteCommandBase = {
    id: overrides.id,
    title: overrides.title,
    target: overrides.target ?? overrides.title,
    keywords: overrides.keywords ?? [],
    kind: overrides.kind ?? 'navigate',
    current: overrides.current ?? false,
    canRun: overrides.canRun ?? (() => true),
    ...(overrides.shortcutId === undefined ? {} : { shortcutId: overrides.shortcutId }),
  };
  if (overrides.followUp !== undefined) {
    return { ...common, followUp: overrides.followUp };
  }
  return { ...common, run: overrides.run ?? (() => {}) };
}

export interface MutableCommands extends ObservableSnapshot<readonly PaletteCommand[]> {
  set(commands: readonly PaletteCommand[]): void;
}

export function makeCommandsObservable(initial: readonly PaletteCommand[] = []): MutableCommands {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (commands) => {
      snapshot = commands;
      for (const listener of [...listeners]) listener();
    },
  };
}

export interface MutableShortcutCatalog extends ObservableSnapshot<readonly ShortcutCatalogEntry[]> {
  set(shortcuts: readonly ShortcutCatalogEntry[]): void;
}

export function makeShortcutCatalog(initial: readonly ShortcutCatalogEntry[] = []): MutableShortcutCatalog {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (shortcuts) => {
      snapshot = shortcuts;
      for (const listener of [...listeners]) listener();
    },
  };
}

export interface MutableLocaleSource extends ObservableSnapshot<LocaleChoiceSource> {
  set(snapshot: LocaleChoiceSource): void;
}

export function makeLocaleSource(initial: LocaleChoiceSource): MutableLocaleSource {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      snapshot = next;
      for (const listener of [...listeners]) listener();
    },
  };
}

export interface MutableThemeSource extends ObservableSnapshot<ThemeChoiceSource | undefined> {
  set(snapshot: ThemeChoiceSource | undefined): void;
}

export function makeThemeSource(initial: ThemeChoiceSource | undefined): MutableThemeSource {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      snapshot = next;
      for (const listener of [...listeners]) listener();
    },
  };
}
