import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SessionSearchController } from './search-controller.js';
import type { SessionSearchState } from './search-controller.js';
import type { SessionSearchClient } from './types.js';

export interface SessionSearchHook {
  readonly state: SessionSearchState;
  readonly setQuery: (query: string) => void;
  readonly showMore: () => void;
}

/** Bind one request-local search controller to a mounted palette dialog. */
export function useSessionSearch(client: SessionSearchClient): SessionSearchHook {
  const clientRef = useRef(client);
  clientRef.current = client;
  const [controller] = useState(
    () =>
      new SessionSearchController({
        client: {
          searchStream: (request, signal) => clientRef.current.searchStream(request, signal),
        },
      }),
  );
  useEffect(
    () => () => {
      controller.dispose();
    },
    [controller],
  );
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const setQuery = useCallback(
    (query: string): void => {
      controller.setQuery(query);
    },
    [controller],
  );
  const showMore = useCallback((): void => {
    controller.showMore();
  }, [controller]);
  return { state, setQuery, showMore };
}
