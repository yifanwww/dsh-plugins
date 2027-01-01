/** Transient open/closed state shared by the shortcuts and the palette overlay. */
export type PaletteMode = 'sessions' | 'commands';

/** Leading input character that selects command search. */
export const COMMAND_PREFIX = '>';

export function initialInputForMode(mode: PaletteMode): string {
  return mode === 'commands' ? COMMAND_PREFIX : '';
}

export function paletteModeForInput(value: string): PaletteMode {
  return value.startsWith(COMMAND_PREFIX) ? 'commands' : 'sessions';
}

export interface PaletteState {
  readonly open: boolean;
  readonly mode: PaletteMode;
  /** Input preset by the shortcut that opened or switched the palette. */
  readonly initialInput: string;
  /** Changes whenever a shortcut opens or switches the palette while it is mounted. */
  readonly requestId: number;
}

const CLOSED: PaletteState = {
  open: false,
  mode: 'sessions',
  initialInput: initialInputForMode('sessions'),
  requestId: 0,
};

export class PaletteController {
  private readonly listeners = new Set<() => void>();
  private state: PaletteState = CLOSED;
  private nextRequestId = 0;

  readonly getSnapshot = (): PaletteState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(next: PaletteState): void {
    this.state = next;
    for (const listener of [...this.listeners]) listener();
  }

  /** Open the palette; returns false when it was already open. */
  open(mode: PaletteMode = 'sessions'): boolean {
    if (this.state.open) return false;
    this.nextRequestId += 1;
    this.publish({
      open: true,
      mode,
      initialInput: initialInputForMode(mode),
      requestId: this.nextRequestId,
    });
    return true;
  }

  /** Switch a mounted palette to the other shortcut's initial input. */
  switchMode(mode: PaletteMode): boolean {
    if (!this.state.open) return this.open(mode);
    if (this.state.mode === mode) return false;
    this.nextRequestId += 1;
    this.publish({
      open: true,
      mode,
      initialInput: initialInputForMode(mode),
      requestId: this.nextRequestId,
    });
    return true;
  }

  /** Track the mode derived from user edits without replacing the input. */
  setMode(mode: PaletteMode): void {
    if (!this.state.open || this.state.mode === mode) return;
    this.publish({ ...this.state, mode });
  }

  close(): void {
    if (!this.state.open) return;
    this.publish({ ...CLOSED, requestId: this.state.requestId });
  }

  dispose(): void {
    this.state = CLOSED;
    this.listeners.clear();
  }
}
