/** Transient open/closed state shared by the shortcut and the palette overlay. */
export interface PaletteState {
  readonly open: boolean;
}

export class PaletteController {
  private readonly listeners = new Set<() => void>();
  private state: PaletteState = { open: false };

  readonly getSnapshot = (): PaletteState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(open: boolean): void {
    this.state = { open };
    for (const listener of [...this.listeners]) listener();
  }

  /** Open the palette; returns false when it was already open. */
  open(): boolean {
    if (this.state.open) return false;
    this.publish(true);
    return true;
  }

  close(): void {
    if (!this.state.open) return;
    this.publish(false);
  }

  dispose(): void {
    this.state = { open: false };
    this.listeners.clear();
  }
}
