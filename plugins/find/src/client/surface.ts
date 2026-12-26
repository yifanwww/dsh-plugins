export type FindSurfaceKind = 'conversation' | 'file';

interface FindSurfaceBase {
  /** Stable outer box that contains the reading column and clamps the bar. */
  readonly frame: HTMLElement;
  /** Rendered text root; every match range stays inside it. */
  readonly content: HTMLElement;
  /** Stable viewport anchor. A scrolled content root must not move the bar. */
  readonly viewport: HTMLElement;
  /** Scroll container that reveals matches. */
  readonly scroller: HTMLElement;
  /** Element covering the reading bottom, such as the conversation composer. */
  readonly composer: HTMLElement | null;
  /** Subtree whose changes invalidate the text-run cache. */
  readonly observeRoot: HTMLElement;
  /** Whether the surface holds only part of its source content. */
  readonly partial: boolean;
  /** Content identity: a file address, or empty for the conversation. */
  readonly id: string;
}

export interface ConversationFindSurface extends FindSurfaceBase {
  readonly kind: 'conversation';
}

export interface FileFindSurface extends FindSurfaceBase {
  readonly kind: 'file';
}

export type FindSurface = ConversationFindSurface | FileFindSurface;

/** Whether two resolutions name the same rendered reading surface. */
export function sameFindSurface(left: FindSurface, right: FindSurface): boolean {
  return (
    left.kind === right.kind && left.frame === right.frame && left.content === right.content && left.id === right.id
  );
}
