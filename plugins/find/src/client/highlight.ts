export const MATCH_HIGHLIGHT_NAME = 'dshai-find-match';
export const CURRENT_HIGHLIGHT_NAME = 'dshai-find-current';

export interface HighlightInstance {
  priority?: number;
}

export interface HighlightRegistry {
  set(name: string, highlight: HighlightInstance): void;
  delete(name: string): void;
}

export interface HighlightApi {
  readonly registry: HighlightRegistry;
  create(...ranges: Range[]): HighlightInstance;
}

interface HighlightGlobals {
  readonly Highlight?: new (...ranges: Range[]) => HighlightInstance;
  readonly CSS?: { readonly highlights?: HighlightRegistry };
}

/** Return the browser's CSS Custom Highlight API, when the page provides it. */
export function resolveHighlightApi(view: Window): HighlightApi | null {
  const globals = view as unknown as HighlightGlobals;
  const Constructor = globals.Highlight;
  const registry = globals.CSS?.highlights;
  if (typeof Constructor !== 'function' || registry === undefined) return null;
  return {
    registry,
    create: (...ranges: Range[]) => new Constructor(...ranges),
  };
}

/**
 * Paint every match, with the current one in its own highlight.
 *
 * Keeping the current range out of the all-matches highlight avoids relying on
 * highlight priority rules and means the two styles cannot conflict.
 */
export function applyHighlights(
  api: HighlightApi | null,
  matches: readonly { readonly range: Range }[],
  currentIndex: number,
): void {
  if (api === null) return;
  const current = currentIndex >= 0 ? matches[currentIndex]?.range : undefined;
  const others = matches.flatMap((match, index) => (index === currentIndex ? [] : [match.range]));
  if (others.length > 0) api.registry.set(MATCH_HIGHLIGHT_NAME, api.create(...others));
  else api.registry.delete(MATCH_HIGHLIGHT_NAME);
  if (current !== undefined) api.registry.set(CURRENT_HIGHLIGHT_NAME, api.create(current));
  else api.registry.delete(CURRENT_HIGHLIGHT_NAME);
}

export function clearHighlights(api: HighlightApi | null): void {
  if (api === null) return;
  api.registry.delete(MATCH_HIGHLIGHT_NAME);
  api.registry.delete(CURRENT_HIGHLIGHT_NAME);
}
