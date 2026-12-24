import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** The vertical edges returned by `getBoundingClientRect()`. */
export interface ScrollRect {
  top: number;
  bottom: number;
}

/** Whether the end-of-list marker is inside the scroll viewport's vertical range. */
export function isAtScrollEnd(viewport: ScrollRect, marker: ScrollRect): boolean {
  return marker.top <= viewport.bottom && marker.bottom >= viewport.top;
}

export interface AutoLoadMoreOptions {
  rootRef: RefObject<HTMLElement | null>;
  markerRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onReachEnd: () => void;
  /** Changing this reruns the visibility check (new rows, loading state, reload). */
  recheckKey: unknown;
}

/**
 * Call `onReachEnd` whenever the marker at the end of the list is visible in
 * the scroll container. An IntersectionObserver reports the moment a scroll
 * brings the marker into view; `recheckKey` reruns the geometry check after
 * rows are added or loading state changes, so a page too short to scroll
 * keeps filling until the marker moves past the viewport or no pages remain.
 */
export function useAutoLoadMore({ rootRef, markerRef, enabled, onReachEnd, recheckKey }: AutoLoadMoreOptions): void {
  const onReachEndRef = useRef(onReachEnd);
  onReachEndRef.current = onReachEnd;

  useEffect(() => {
    if (!enabled) return;
    const root = rootRef.current;
    const marker = markerRef.current;
    if (root === null || marker === null) return;

    const check = (): void => {
      if (isAtScrollEnd(root.getBoundingClientRect(), marker.getBoundingClientRect())) {
        onReachEndRef.current();
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      root.addEventListener('scroll', check, { passive: true });
      check();
      return () => root.removeEventListener('scroll', check);
    }

    const observer = new IntersectionObserver(check, { root });
    observer.observe(marker);
    check();
    return () => observer.disconnect();
  }, [rootRef, markerRef, enabled, recheckKey]);
}
