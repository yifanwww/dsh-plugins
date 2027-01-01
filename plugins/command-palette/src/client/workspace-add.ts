/**
 * Transient state for the palette's Add workspace action. The existing
 * directory-flow Factory owns picking; this controller adopts the picked path
 * through public workspace services and starts its Session like the sidebar.
 */
import type { ObservableSnapshot } from './types.js';

export interface WorkspaceViewLike {
  readonly workspaceId: string;
}

export interface WorkspaceAddState {
  readonly open: boolean;
  readonly busy: boolean;
  readonly error: string | null;
}

export interface WorkspaceAddOptions {
  readonly createWorkspace: (path: string) => Promise<WorkspaceViewLike>;
  readonly startSession: (workspaceId: string) => void;
}

const CLOSED: WorkspaceAddState = { open: false, busy: false, error: null };

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message !== '' ? error.message : String(error);
}

export class WorkspaceAddController implements ObservableSnapshot<WorkspaceAddState> {
  private readonly options: WorkspaceAddOptions;
  private readonly listeners = new Set<() => void>();
  private state: WorkspaceAddState = CLOSED;
  private disposed = false;

  constructor(options: WorkspaceAddOptions) {
    this.options = options;
  }

  readonly getSnapshot = (): WorkspaceAddState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(next: WorkspaceAddState): void {
    if (this.disposed) return;
    this.state = next;
    for (const listener of [...this.listeners]) listener();
  }

  /** Open the existing directory-flow Factory for one new Workspace. */
  request(): void {
    if (this.disposed || this.state.open || this.state.busy) return;
    this.publish({ open: true, busy: false, error: null });
  }

  /** Adopt a directory the flow picked, then open its new Session. */
  picked(path: string): void {
    if (this.disposed || !this.state.open || this.state.busy) return;
    this.publish({ open: true, busy: true, error: null });
    void this.options.createWorkspace(path).then(
      (workspace) => {
        if (this.disposed) return;
        this.publish(CLOSED);
        this.options.startSession(workspace.workspaceId);
      },
      (error: unknown) => {
        this.publish({ open: false, busy: false, error: errorMessage(error) });
      },
    );
  }

  cancel(): void {
    if (this.disposed || !this.state.open || this.state.busy) return;
    this.publish(CLOSED);
  }

  /** Surface a failure reported by the directory-flow interaction itself. */
  fail(message: string): void {
    this.publish({ open: false, busy: false, error: message });
  }

  dismissError(): void {
    if (this.state.error === null) return;
    this.publish(CLOSED);
  }

  dispose(): void {
    this.disposed = true;
    this.state = CLOSED;
    this.listeners.clear();
  }
}
