/**
 * Small structural contracts mirrored from the DSH client packages the palette
 * composes. Keeping them local means the browser bundle adds no runtime
 * dependency on those packages beyond the shared UI primitives.
 */

export type SessionId = string;

export type SessionSearchField = 'title' | 'prompt' | 'response' | 'thinking' | 'tool-call' | 'tool-result';

export interface SessionSearchHighlightSpan {
  readonly start: number;
  readonly end: number;
}

export interface SessionSummary {
  readonly id: SessionId;
  readonly title?: string;
  readonly cwd?: string;
  readonly origin?: string;
  readonly blank: boolean;
  readonly updatedAt: number;
}

export interface SessionListState {
  readonly ids: readonly SessionId[];
  readonly byId: Readonly<Record<SessionId, SessionSummary>>;
}

export interface WorkspaceView {
  readonly workspaceId: string;
  readonly path: string;
  readonly title: string;
  readonly sessionIds: readonly SessionId[];
}

export interface WorkspaceSnapshot {
  readonly items: readonly WorkspaceView[];
  readonly archivedSessionIds: readonly SessionId[];
}

export interface SessionSearchItem {
  readonly sessionId: SessionId;
  readonly title?: string;
  readonly field: SessionSearchField;
  readonly snippet: string;
  readonly highlights: readonly SessionSearchHighlightSpan[];
}

export interface SessionSearchStreamRequest {
  readonly query: string;
  readonly archived?: 'exclude' | 'include' | 'only';
  readonly expanded?: boolean;
  readonly seen?: readonly SessionId[];
  readonly continuation?: boolean;
}

export type SessionSearchFrame =
  | {
      readonly type: 'matches';
      readonly items: readonly SessionSearchItem[];
    }
  | {
      readonly type: 'done';
      readonly hasMore: boolean;
      readonly available: boolean;
      readonly complete: boolean;
      readonly progress?: Readonly<{ state: string }>;
    };

export interface SessionSearchClient {
  searchStream(request: SessionSearchStreamRequest, signal: AbortSignal): AsyncIterable<SessionSearchFrame>;
}

export interface ObservableSnapshot<T> {
  getSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

/** Effective shortcut rows published by dsh's shortcut service. */
export interface ShortcutCatalogEntry {
  readonly id: string;
  readonly keys: readonly string[];
  readonly aria?: string;
}

export type SnapshotSelectorHook<T> = <Selected>(selector: (snapshot: T) => Selected) => Selected;
