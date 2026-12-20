import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { apiRequest, normalizeCommitPage } from './api';
import { useAutoLoadMore } from './auto-load-more';
import { CommitRow } from './commit-row';
import { CommitGraphOverlay, GRAPH_GUTTER_VARIABLE, useCommitGraphGeometry } from './commit-graph';
import { C, ROUTES } from './constants';
import { describeError } from './errors';
import { graphRail, layoutCommitGraph } from './graph-layout';
import type { Commit, Settings, Translate, WorkspaceEntry } from './types';
import { PageHeader, PageState } from './ui';

export function GitHistoryView({
  t,
  workspace,
  settings,
  onSwitchWorkspace,
}: {
  t: Translate;
  workspace: WorkspaceEntry;
  settings: Settings;
  onSwitchWorkspace: () => void;
}) {
  const [commits, setCommits] = useState<Commit[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [nextOffset, setNextOffset] = useState(0);
  const [listState, setListState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [listError, setListError] = useState<unknown>(null);
  const [reloadError, setReloadError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [firstPageBusy, setFirstPageBusy] = useState(false);
  const [expandedHash, setExpandedHash] = useState<string | null>(null);
  const [loadRevision, setLoadRevision] = useState(0);

  const commitsRef = useRef<Commit[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const moreMarkerRef = useRef<HTMLDivElement>(null);
  const pageRequest = useRef(0);
  const loadingMoreRef = useRef(false);
  const refreshingRef = useRef(false);
  const firstPageBusyRef = useRef(false);
  const aliveRef = useRef(true);
  const initialLoadSizeRef = useRef(settings.initialLoadSize);

  const graphLayout = useMemo(() => layoutCommitGraph(commits), [commits]);
  const graphPathRail = useMemo(() => graphRail(graphLayout.laneCount), [graphLayout.laneCount]);
  const graphGeometry = useCommitGraphGeometry(listRef, graphLayout, expandedHash, graphPathRail.width);
  const headIndex = useMemo(
    () =>
      commits.findIndex(
        (commit) => commit.current === true || commit.refs.some((ref) => ref.kind === 'branch' && ref.current === true),
      ),
    [commits],
  );
  const expandedIndex = useMemo(
    () => (expandedHash === null ? -1 : commits.findIndex((commit) => commit.hash === expandedHash)),
    [commits, expandedHash],
  );
  const listStyle = { [GRAPH_GUTTER_VARIABLE]: `${graphPathRail.width}px` } as CSSProperties;

  const loadFirstPage = useCallback(
    async (options: { quiet?: boolean } = {}) => {
      if (!aliveRef.current) return;
      const id = ++pageRequest.current;
      firstPageBusyRef.current = true;
      setFirstPageBusy(true);
      const hadCommits = commitsRef.current.length > 0;
      const quiet = options.quiet === true && hadCommits;
      if (!quiet) {
        setListState('loading');
        setListError(null);
      }
      loadingMoreRef.current = false;
      setLoadingMore(false);
      setMoreError(null);
      setReloadError(null);
      try {
        const page = normalizeCommitPage(
          await apiRequest<unknown>(`${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=0`),
        );
        if (id !== pageRequest.current) return;
        commitsRef.current = page.commits;
        setCommits(page.commits);
        setHasMore(page.hasMore);
        setTotal(page.total);
        setNextOffset(page.commits.length);
        setListState('ready');
        setListError(null);
        setExpandedHash((previous) =>
          previous !== null && page.commits.some((commit) => commit.hash === previous) ? previous : null,
        );
      } catch (error) {
        if (id !== pageRequest.current) return;
        if (hadCommits) {
          setListState('ready');
          setReloadError(error);
        } else {
          setListState('error');
          setListError(error);
        }
      } finally {
        if (id === pageRequest.current) {
          setFirstPageBusy(false);
          setLoadRevision((revision) => revision + 1);
        }
      }
    },
    [workspace.id],
  );

  // Clear the immediate guards only after React has committed the state they
  // mirror, so a callback from the previous render cannot start a duplicate
  // request in the gap between the response and the next render. The effect
  // has no dependency list because React may coalesce a busy state back to
  // false before rendering it, and it is declared before the effects that
  // start a request so a stale `false` here cannot undo one started in this
  // same flush.
  useEffect(() => {
    if (!loadingMore) loadingMoreRef.current = false;
    if (!firstPageBusy) firstPageBusyRef.current = false;
    if (!refreshing) refreshingRef.current = false;
  });

  useEffect(() => {
    aliveRef.current = true;
    void loadFirstPage();
    return () => {
      aliveRef.current = false;
      pageRequest.current += 1;
    };
  }, [loadFirstPage]);

  useEffect(() => {
    if (initialLoadSizeRef.current === settings.initialLoadSize) return;
    initialLoadSizeRef.current = settings.initialLoadSize;
    void loadFirstPage({ quiet: true });
  }, [settings.initialLoadSize, loadFirstPage]);

  const refresh = useCallback(async () => {
    if (!aliveRef.current || refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      await loadFirstPage({ quiet: true });
    } finally {
      if (aliveRef.current) setRefreshing(false);
    }
  }, [loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (!aliveRef.current || !hasMore || loadingMoreRef.current || firstPageBusyRef.current || refreshingRef.current) {
      return;
    }
    loadingMoreRef.current = true;
    const id = ++pageRequest.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = normalizeCommitPage(
        await apiRequest<unknown>(
          `${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=${nextOffset}`,
        ),
      );
      if (id !== pageRequest.current) return;
      const seen = new Set(commitsRef.current.map((commit) => commit.hash));
      const merged = [...commitsRef.current, ...page.commits.filter((commit) => !seen.has(commit.hash))];
      const diverged =
        total !== null &&
        (merged.length > total || (!page.hasMore && merged.length < total) || (page.hasMore && merged.length >= total));
      if (diverged) {
        // Refs moved between pages: restart from a fresh first page instead of
        // committing a loaded count that can no longer add up to the stored
        // total. The previous consistent page stays visible until it succeeds.
        await refresh();
        return;
      }
      commitsRef.current = merged;
      setCommits(merged);
      setHasMore(page.hasMore);
      setTotal(page.total ?? total);
      setNextOffset(nextOffset + page.commits.length);
    } catch (error) {
      if (id !== pageRequest.current) return;
      setMoreError(error);
    } finally {
      if (id === pageRequest.current) {
        setLoadingMore(false);
      }
    }
  }, [workspace.id, hasMore, nextOffset, total, loadFirstPage, refresh]);

  const autoLoadMoreEnabled =
    listState === 'ready' && hasMore && moreError === null && !loadingMore && !refreshing && !firstPageBusy;

  useAutoLoadMore({
    rootRef: contentRef,
    markerRef: moreMarkerRef,
    enabled: autoLoadMoreEnabled,
    onReachEnd: () => {
      if (
        !autoLoadMoreEnabled ||
        loadingMoreRef.current ||
        firstPageBusyRef.current ||
        refreshingRef.current ||
        moreError !== null ||
        !hasMore
      ) {
        return;
      }
      void loadMore();
    },
    recheckKey: `${loadRevision}:${commits.length}:${expandedHash ?? ''}`,
  });

  return (
    <div className={C('page')}>
      <PageHeader
        t={t}
        workspace={workspace}
        count={listState === 'ready' ? commits.length : null}
        total={listState === 'ready' ? total : null}
        onSwitch={onSwitchWorkspace}
        onRefresh={() => void refresh()}
        refreshing={refreshing || listState === 'loading'}
      />
      <div ref={contentRef} className={C('content')}>
        <div className={C('history')}>
          {listState === 'loading' ? (
            <PageState>
              <p role="status">{t('loadingCommits')}</p>
            </PageState>
          ) : null}
          {listState === 'error' ? (
            <PageState>
              <p role="alert">{describeError(listError, t)}</p>
              <button type="button" className={C('button')} onClick={() => void loadFirstPage()}>
                {t('retry')}
              </button>
            </PageState>
          ) : null}
          {listState === 'ready' ? (
            <>
              {reloadError !== null ? (
                <div className={C('notice')} role="alert">
                  {t('reloadFailed')} {describeError(reloadError, t)}
                </div>
              ) : null}
              {commits.length === 0 ? (
                <div className={C('empty')}>
                  <span className={C('empty-title')}>{t('emptyCommitsTitle')}</span>
                  <p className={C('empty-text')}>{t('emptyCommits')}</p>
                </div>
              ) : (
                <ul ref={listRef} className={C('commits')} style={listStyle}>
                  <CommitGraphOverlay
                    layout={graphLayout}
                    rail={graphPathRail}
                    geometry={graphGeometry}
                    headIndex={headIndex >= 0 ? headIndex : null}
                    expandedIndex={expandedIndex >= 0 ? expandedIndex : null}
                  />
                  {commits.map((commit, index) => (
                    <CommitRow
                      key={commit.hash}
                      t={t}
                      commit={commit}
                      index={index}
                      current={index === headIndex}
                      expanded={expandedHash === commit.hash}
                      onToggle={() => setExpandedHash((previous) => (previous === commit.hash ? null : commit.hash))}
                    />
                  ))}
                </ul>
              )}
              {hasMore ? (
                <div ref={moreMarkerRef} className={C('more')}>
                  {moreError !== null ? (
                    <>
                      <p className={C('more-error')} role="alert">
                        {t('loadMoreFailed')} {describeError(moreError, t)}
                      </p>
                      <button
                        type="button"
                        className={C('button')}
                        onClick={() => {
                          setMoreError(null);
                          void loadMore();
                        }}
                      >
                        {t('retry')}
                      </button>
                    </>
                  ) : loadingMore ? (
                    <p className={C('more-status')} role="status">
                      {t('loadingMore')}
                    </p>
                  ) : null}
                </div>
              ) : commits.length > 0 && (total === null || commits.length === total) ? (
                <p className={C('list-note')}>{t('allLoaded')}</p>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
