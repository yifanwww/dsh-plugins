import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { apiRequest, normalizeCommitPage } from './api.js';
import { useAutoLoadMore } from './auto-load-more.js';
import { nextCommitJumpAction } from './commit-jump.js';
import { CommitRow } from './commit-row.js';
import { CommitGraphOverlay, GRAPH_GUTTER_VARIABLE, useCommitGraphGeometry } from './commit-graph.js';
import { ROUTES } from './constants.js';
import { describeError, RequestError } from './errors.js';
import { graphRail, layoutCommitGraph } from './graph-layout.js';
import type { Commit, Settings, Translate, WorkspaceEntry } from './types.js';
import { PageHeader, PageState } from './ui.js';
import uiStyles from './ui.module.css';
import styles from './history-view.module.css';
import { recallHistory, recallScrollTop, rememberHistory, rememberScrollTop } from './view-memory.js';
import { persistViewMemory, scheduleViewMemorySave } from './view-sync.js';
import { onWindowReturn } from './window-return.js';

export interface GitHistoryViewProps {
  readonly t: Translate;
  readonly workspace: WorkspaceEntry;
  readonly settings: Settings;
  readonly onSwitchWorkspace: () => void;
}

export function GitHistoryView({ t, workspace, settings, onSwitchWorkspace }: GitHistoryViewProps): ReactNode {
  // Every loaded commit stays in page memory, so opening the view again paints
  // the whole list on the first render; the mount effect below immediately
  // refreshes that loaded range in the background.
  const cachedHistory = recallHistory(workspace.id);
  const [commits, setCommits] = useState<Commit[]>(() => cachedHistory?.commits ?? []);
  const [hasMore, setHasMore] = useState(() => cachedHistory?.hasMore ?? false);
  const [total, setTotal] = useState<number | null>(() => cachedHistory?.total ?? null);
  const [nextOffset, setNextOffset] = useState(() => cachedHistory?.nextOffset ?? 0);
  const [listState, setListState] = useState<'loading' | 'ready' | 'error'>(() =>
    cachedHistory === null ? 'loading' : 'ready',
  );
  const [listError, setListError] = useState<unknown>(null);
  const [reloadError, setReloadError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [firstPageBusy, setFirstPageBusy] = useState(false);
  const [expandedHash, setExpandedHash] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);
  const [jumpError, setJumpError] = useState<unknown>(null);
  const [loadRevision, setLoadRevision] = useState(0);

  const commitsRef = useRef<Commit[]>(cachedHistory?.commits ?? []);
  const hasPageRef = useRef(cachedHistory !== null);
  const listRef = useRef<HTMLUListElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const moreMarkerRef = useRef<HTMLDivElement>(null);
  const pageRequest = useRef(0);
  const loadingMoreRef = useRef(false);
  const refreshingRef = useRef(false);
  const firstPageBusyRef = useRef(false);
  const aliveRef = useRef(true);
  const initialLoadSizeRef = useRef(settings.initialLoadSize);
  const jumpFocusRef = useRef<string | null>(null);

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

  // Put the scroll container back where the user left it before the browser
  // paints the restored list.
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (content === null) return;
    const remembered = recallScrollTop(workspace.id);
    if (remembered > 0) content.scrollTop = remembered;
  }, [workspace.id]);

  // A parent jump expands its target and moves focus to that commit's
  // summary. Scroll after the taller details block exists so the whole target
  // row, not its old collapsed position, ends up in view.
  useLayoutEffect(() => {
    const target = jumpFocusRef.current;
    if (target === null || expandedHash !== target) return;
    jumpFocusRef.current = null;
    const list = listRef.current;
    if (list === null) return;
    let row: HTMLElement | undefined;
    for (const candidate of list.querySelectorAll<HTMLElement>('[data-commit-hash]')) {
      if (candidate.dataset.commitHash === target) {
        row = candidate;
        break;
      }
    }
    if (row === undefined) return;
    row.scrollIntoView({ block: 'center', inline: 'nearest' });
    row.querySelector<HTMLButtonElement>('[data-commit-summary]')?.focus({ preventScroll: true });
  }, [expandedHash]);

  const onContentScroll = useCallback(() => {
    const content = contentRef.current;
    if (content !== null) {
      rememberScrollTop(workspace.id, content.scrollTop);
      scheduleViewMemorySave();
    }
  }, [workspace.id]);

  const loadFirstPage = useCallback(
    async (options: { quiet?: boolean; refreshLoaded?: boolean } = {}) => {
      if (!aliveRef.current) return;
      const id = ++pageRequest.current;
      firstPageBusyRef.current = true;
      setFirstPageBusy(true);
      const quiet = options.quiet === true && hasPageRef.current;
      // A returning view refreshes the whole range it had loaded, so the
      // commits and scroll position the user came back to stay in place.
      const refreshTarget = options.refreshLoaded === true ? commitsRef.current.length : 0;
      if (!quiet) {
        setListState('loading');
        setListError(null);
      }
      loadingMoreRef.current = false;
      setLoadingMore(false);
      setMoreError(null);
      setReloadError(null);
      try {
        const first = normalizeCommitPage(
          await apiRequest<unknown>(`${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=0`),
        );
        if (id !== pageRequest.current) return;
        let freshCommits = first.commits;
        let freshHasMore = first.hasMore;
        let freshNextOffset = first.commits.length;
        if (refreshTarget > freshCommits.length) {
          const seen = new Set(freshCommits.map((commit) => commit.hash));
          while (freshCommits.length < refreshTarget && freshHasMore && freshNextOffset > 0) {
            const page = normalizeCommitPage(
              await apiRequest<unknown>(
                `${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=${freshNextOffset}`,
              ),
            );
            if (id !== pageRequest.current) return;
            const added: Commit[] = [];
            for (const commit of page.commits) {
              if (seen.has(commit.hash)) continue;
              seen.add(commit.hash);
              added.push(commit);
            }
            freshCommits = [...freshCommits, ...added];
            freshHasMore = page.hasMore;
            freshNextOffset += page.commits.length;
            if (page.commits.length === 0) {
              freshHasMore = false;
              break;
            }
          }
        }
        hasPageRef.current = true;
        commitsRef.current = freshCommits;
        setCommits(freshCommits);
        setHasMore(freshHasMore);
        setTotal(first.total);
        setNextOffset(freshNextOffset);
        setListState('ready');
        setListError(null);
        setJumpError(null);
        rememberHistory({
          workspaceId: workspace.id,
          commits: freshCommits,
          hasMore: freshHasMore,
          total: first.total,
          nextOffset: freshNextOffset,
        });
        persistViewMemory();
        setExpandedHash((previous) =>
          previous !== null && freshCommits.some((commit) => commit.hash === previous) ? previous : null,
        );
      } catch (error) {
        if (id !== pageRequest.current) return;
        if (hasPageRef.current) {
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
    void loadFirstPage({ quiet: true, refreshLoaded: true });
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
      await loadFirstPage({ quiet: true, refreshLoaded: true });
    } finally {
      if (aliveRef.current) setRefreshing(false);
    }
  }, [loadFirstPage]);

  // Returning from a terminal or another application refreshes the loaded
  // range quietly, just like the Refresh button, without polling.
  useEffect(() => onWindowReturn(() => void refresh()), [refresh]);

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
        // Refs moved between pages: restart from a fresh read of the loaded
        // range instead of committing a loaded count that can no longer add up
        // to the stored total. The previous consistent list stays visible
        // until it succeeds.
        await refresh();
        return;
      }
      commitsRef.current = merged;
      const nextTotal = page.total ?? total;
      const loadedOffset = nextOffset + page.commits.length;
      setCommits(merged);
      setHasMore(page.hasMore);
      setTotal(nextTotal);
      setNextOffset(loadedOffset);
      rememberHistory({
        workspaceId: workspace.id,
        commits: merged,
        hasMore: page.hasMore,
        total: nextTotal,
        nextOffset: loadedOffset,
      });
      persistViewMemory();
    } catch (error) {
      if (id !== pageRequest.current) return;
      setMoreError(error);
    } finally {
      if (id === pageRequest.current) {
        setLoadingMore(false);
      }
    }
  }, [workspace.id, hasMore, nextOffset, total, loadFirstPage, refresh]);

  const retryLoadMore = useCallback(() => {
    setMoreError(null);
    void loadMore();
  }, [loadMore]);

  const jumpToCommit = useCallback((hash: string) => {
    setJumpError(null);
    setJumpTarget(hash);
  }, []);

  // A clicked parent hash may be further down than the loaded range. Keep
  // requesting pages until it arrives, then expand and scroll to it. The
  // effect reruns after every page and every busy flag, so concurrent auto
  // loading or a refresh cannot start a duplicate request.
  useEffect(() => {
    if (jumpTarget === null) return;
    const action = nextCommitJumpAction({
      commits,
      target: jumpTarget,
      ready: listState === 'ready',
      busy: loadingMore || firstPageBusy || refreshing,
      hasMore,
      loadFailed: moreError !== null,
    });
    if (action === 'open') {
      jumpFocusRef.current = jumpTarget;
      setExpandedHash(jumpTarget);
      setJumpTarget(null);
    } else if (action === 'load') {
      void loadMore();
    } else if (action === 'missing') {
      setJumpTarget(null);
      setJumpError(new RequestError('The parent commit is not in the loaded history.', 'commit-not-loaded'));
    }
  }, [jumpTarget, commits, listState, loadingMore, firstPageBusy, refreshing, hasMore, moreError, loadMore]);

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

  const jumpErrorText =
    jumpTarget !== null && moreError !== null
      ? `${t('loadMoreFailed')} ${describeError(moreError, t)}`
      : jumpError !== null
        ? describeError(jumpError, t)
        : null;
  const jumpCanRetry = jumpTarget !== null && moreError !== null;
  const pendingParent =
    jumpTarget !== null && !commits.some((commit) => commit.hash === jumpTarget) ? jumpTarget : null;

  return (
    <div className={uiStyles.page}>
      <PageHeader
        t={t}
        workspace={workspace}
        count={listState === 'ready' ? commits.length : null}
        total={listState === 'ready' ? total : null}
        onSwitch={onSwitchWorkspace}
        onRefresh={() => void refresh()}
        refreshing={refreshing || firstPageBusy || listState === 'loading'}
      />
      <div ref={contentRef} className={uiStyles.content} data-history-content onScroll={onContentScroll}>
        <div className={styles.history}>
          {listState === 'loading' ? (
            <PageState className={styles.historyState}>
              <p role="status">{t('loadingCommits')}</p>
            </PageState>
          ) : null}
          {listState === 'error' ? (
            <PageState className={styles.historyState}>
              <p role="alert">{describeError(listError, t)}</p>
              <button type="button" className={uiStyles.button} onClick={() => void loadFirstPage()}>
                {t('retry')}
              </button>
            </PageState>
          ) : null}
          {listState === 'ready' ? (
            <>
              {reloadError !== null ? (
                <div className={styles.notice} role="alert">
                  {t('reloadFailed')} {describeError(reloadError, t)}
                </div>
              ) : null}
              {expandedHash === null && jumpErrorText !== null ? (
                <div className={styles.notice} role="alert">
                  {jumpErrorText}{' '}
                  {jumpCanRetry ? (
                    <button type="button" className={uiStyles.button} onClick={retryLoadMore}>
                      {t('retry')}
                    </button>
                  ) : null}
                </div>
              ) : null}
              {commits.length === 0 ? (
                <div className={styles.empty}>
                  <span className={uiStyles.emptyTitle}>{t('emptyCommitsTitle')}</span>
                  <p className={uiStyles.emptyText}>{t('emptyCommits')}</p>
                </div>
              ) : (
                <ul ref={listRef} className={styles.commits} style={listStyle} data-commit-list>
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
                      onToggle={() => {
                        setJumpError(null);
                        setJumpTarget(null);
                        setExpandedHash((previous) => (previous === commit.hash ? null : commit.hash));
                      }}
                      onParentClick={jumpToCommit}
                      pendingParent={pendingParent}
                      parentError={jumpErrorText}
                      onParentRetry={jumpCanRetry ? retryLoadMore : null}
                    />
                  ))}
                </ul>
              )}
              {hasMore ? (
                <div ref={moreMarkerRef} className={styles.more} data-load-more>
                  {moreError !== null && jumpTarget === null ? (
                    <>
                      <p className={styles.moreError} role="alert">
                        {t('loadMoreFailed')} {describeError(moreError, t)}
                      </p>
                      <button type="button" className={uiStyles.button} onClick={retryLoadMore}>
                        {t('retry')}
                      </button>
                    </>
                  ) : loadingMore ? (
                    <p className={styles.moreStatus} role="status">
                      {t('loadingMore')}
                    </p>
                  ) : null}
                </div>
              ) : commits.length > 0 && (total === null || commits.length === total) ? (
                <p className={styles.listNote} data-list-note>
                  {t('allLoaded')}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
