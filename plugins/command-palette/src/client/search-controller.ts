/**
 * Debounced, abortable Host session-search state for one palette opening.
 *
 * Every query change starts a new generation and aborts the previous stream.
 * Late frames are ignored by generation and controller identity. Indexing
 * refreshes continue the same query with backoff and merge by session id, so
 * refreshed results never duplicate or drop valid matches on a failed refresh.
 */
import { normalizeSearchQuery, RESULT_PAGE_SIZE } from './session-search.js';
import type {
  SessionId,
  SessionSearchClient,
  SessionSearchFrame,
  SessionSearchItem,
  SessionSearchStreamRequest,
} from './types.js';

export interface SessionSearchState {
  readonly query: string;
  readonly status: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
  readonly items: readonly SessionSearchItem[];
  readonly hasMore: boolean;
  readonly complete: boolean;
  readonly progress: Readonly<{ state: string }> | undefined;
  readonly visibleLimit: number;
}

export interface SessionSearchControllerOptions {
  readonly client: SessionSearchClient;
  readonly debounceMs?: number;
  readonly retryMs?: number;
  readonly retryMaxMs?: number;
  readonly pageSize?: number;
}

const INITIAL_STATE: SessionSearchState = {
  query: '',
  status: 'idle',
  items: [],
  hasMore: false,
  complete: true,
  progress: undefined,
  visibleLimit: RESULT_PAGE_SIZE,
};

function mergeItems(base: readonly SessionSearchItem[], fresh: readonly SessionSearchItem[]): SessionSearchItem[] {
  const merged = new Map<SessionId, SessionSearchItem>(base.map((item) => [item.sessionId, item]));
  for (const item of fresh) merged.set(item.sessionId, item);
  return [...merged.values()];
}

export class SessionSearchController {
  private readonly client: SessionSearchClient;
  private readonly debounceMs: number;
  private readonly retryMs: number;
  private readonly retryMaxMs: number;
  private readonly pageSize: number;
  private readonly listeners = new Set<() => void>();
  private state: SessionSearchState = INITIAL_STATE;
  private loadedItems: readonly SessionSearchItem[] = [];
  private generation = 0;
  private abortController: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private expanded = false;
  private nextRetryDelay: number;
  private disposed = false;

  constructor(options: SessionSearchControllerOptions) {
    this.client = options.client;
    this.debounceMs = options.debounceMs ?? 150;
    this.retryMs = options.retryMs ?? 1500;
    this.retryMaxMs = options.retryMaxMs ?? 10000;
    this.pageSize = options.pageSize ?? RESULT_PAGE_SIZE;
    this.nextRetryDelay = this.retryMs;
  }

  readonly getSnapshot = (): SessionSearchState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(next: SessionSearchState): void {
    this.state = next;
    for (const listener of [...this.listeners]) listener();
  }

  private patch(next: Partial<SessionSearchState>): void {
    this.publish({ ...this.state, ...next });
  }

  private clearTimer(): void {
    if (this.timer === undefined) return;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private cancelActive(): void {
    this.clearTimer();
    this.abortController?.abort();
    this.abortController = null;
  }

  private isCurrent(generation: number, controller: AbortController): boolean {
    return (
      !this.disposed &&
      generation === this.generation &&
      this.abortController === controller &&
      !controller.signal.aborted
    );
  }

  /** Change the normalized query; blank normalized queries never contact the Host. */
  setQuery(value: string): void {
    if (this.disposed) return;
    const query = normalizeSearchQuery(value);
    if (query === this.state.query) return;
    this.generation += 1;
    this.cancelActive();
    this.loadedItems = [];
    this.expanded = false;
    this.nextRetryDelay = this.retryMs;
    this.state = { ...INITIAL_STATE };
    if (query === '') {
      this.publish(this.state);
      return;
    }
    const generation = this.generation;
    this.publish({
      ...INITIAL_STATE,
      query,
      status: 'loading',
      visibleLimit: this.pageSize,
    });
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.runInitial(generation);
    }, this.debounceMs);
  }

  /** Reveal another page of local/Host results and expand the Host window when needed. */
  showMore(): void {
    if (this.disposed || this.state.query === '' || this.state.status === 'idle') return;
    const nextLimit = this.state.visibleLimit + this.pageSize;
    this.patch({ visibleLimit: nextLimit });
    const needsMoreHost =
      (this.state.hasMore || !this.state.complete) &&
      this.loadedItems.length < nextLimit &&
      this.state.status !== 'unavailable';
    if (!needsMoreHost) return;
    this.abortController?.abort();
    this.clearTimer();
    this.startFollowUp(this.generation, {
      expanded: true,
      seen: this.loadedItems.map((item) => item.sessionId),
      background: false,
    });
  }

  private startFollowUp(
    generation: number,
    options: {
      readonly expanded: boolean;
      readonly seen?: readonly SessionId[];
      readonly background: boolean;
    },
  ): void {
    this.clearTimer();
    const controller = new AbortController();
    this.abortController?.abort();
    this.abortController = controller;
    this.expanded = this.expanded || options.expanded;
    if (!options.background) this.patch({ status: 'loading' });
    void this.runFollowUp(generation, controller, options);
  }

  private requestFor(options: {
    readonly expanded: boolean;
    readonly seen?: readonly SessionId[];
  }): SessionSearchStreamRequest {
    return {
      query: this.state.query,
      archived: 'exclude',
      continuation: true,
      ...(options.expanded ? { expanded: true } : {}),
      ...(options.seen === undefined ? {} : { seen: options.seen }),
    };
  }

  private async runInitial(generation: number): Promise<void> {
    if (this.disposed || generation !== this.generation) return;
    const controller = new AbortController();
    this.abortController = controller;
    const fresh = new Map<SessionId, SessionSearchItem>();
    try {
      const frames = this.client.searchStream({ query: this.state.query, archived: 'exclude' }, controller.signal);
      for await (const frame of frames) {
        if (!this.isCurrent(generation, controller)) return;
        if (frame.type === 'matches') {
          for (const item of frame.items) fresh.set(item.sessionId, item);
          this.loadedItems = [...fresh.values()];
          this.patch({ items: this.loadedItems });
          continue;
        }
        this.finishFrame(frame, [], [...fresh.values()]);
        return;
      }
      if (this.isCurrent(generation, controller)) {
        this.patch({ status: 'error', complete: true, hasMore: false });
      }
    } catch {
      if (!this.isCurrent(generation, controller)) return;
      this.patch({ status: 'error', complete: true, hasMore: false });
    } finally {
      if (this.abortController === controller) this.abortController = null;
    }
  }

  private async runFollowUp(
    generation: number,
    controller: AbortController,
    options: {
      readonly expanded: boolean;
      readonly seen?: readonly SessionId[];
      readonly background: boolean;
    },
  ): Promise<void> {
    const base = [...this.loadedItems];
    const fresh = new Map<SessionId, SessionSearchItem>();
    try {
      const frames = this.client.searchStream(this.requestFor(options), controller.signal);
      for await (const frame of frames) {
        if (!this.isCurrent(generation, controller)) return;
        if (frame.type === 'matches') {
          for (const item of frame.items) fresh.set(item.sessionId, item);
          if (!options.background) {
            this.loadedItems = mergeItems(base, [...fresh.values()]);
            this.patch({ items: this.loadedItems });
          }
          continue;
        }
        this.finishFrame(frame, base, [...fresh.values()]);
        return;
      }
      if (this.isCurrent(generation, controller)) {
        this.patch({ status: 'error', complete: true, hasMore: false });
      }
    } catch {
      if (!this.isCurrent(generation, controller)) return;
      this.patch({ status: 'error', complete: true, hasMore: false });
    } finally {
      if (this.abortController === controller) this.abortController = null;
    }
  }

  private finishFrame(
    frame: Extract<SessionSearchFrame, { type: 'done' }>,
    base: readonly SessionSearchItem[],
    fresh: readonly SessionSearchItem[],
  ): void {
    this.loadedItems = mergeItems(base, fresh);
    this.patch({
      status: frame.available ? 'ready' : 'unavailable',
      items: this.loadedItems,
      hasMore: frame.hasMore,
      complete: frame.complete,
      progress: frame.progress,
    });
    if (!frame.available) {
      this.nextRetryDelay = this.retryMs;
      return;
    }
    if (!frame.complete && frame.progress?.state === 'indexing') {
      this.scheduleRetry(this.generation);
    } else {
      this.nextRetryDelay = this.retryMs;
    }
  }

  private scheduleRetry(generation: number): void {
    this.clearTimer();
    const delay = this.nextRetryDelay;
    this.nextRetryDelay = Math.min(this.retryMaxMs, Math.round(this.nextRetryDelay * 1.5));
    this.timer = setTimeout(() => {
      this.timer = undefined;
      if (this.disposed || generation !== this.generation) return;
      this.startFollowUp(generation, { expanded: this.expanded, background: true });
    }, delay);
  }

  /** Stop requests, timers and subscriptions when the palette closes or unloads. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.generation += 1;
    this.cancelActive();
    this.listeners.clear();
  }
}
