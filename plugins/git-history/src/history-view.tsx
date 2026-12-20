import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { apiRequest, normalizeCommitPage } from './api';
import { CommitRow } from './commit-row';
import { CommitGraphOverlay, GRAPH_GUTTER_VARIABLE, useCommitGraphGeometry } from './commit-graph';
import { C, ROUTES } from './constants';
import { describeError } from './errors';
import { shortCommitHash } from './format';
import { graphRail, layoutCommitGraph } from './graph-layout';
import { ChevronIcon } from './icons';
import type { Commit, RefsData, RefEntry, Settings, Translate, WorkspaceEntry } from './types';
import { PageHeader, PageState } from './ui';

function RefGroup({
  t,
  label,
  kind,
  entries,
}: {
  t: Translate;
  label: string;
  kind: 'branch' | 'remote' | 'tag';
  entries: RefEntry[];
}) {
  if (entries.length === 0) return null;
  return (
    <div className={C('ref-group')}>
      <h3 className={C('ref-group-title')}>
        {label} <span className={C('ref-count')}>{entries.length}</span>
      </h3>
      <ul className={C('ref-list')}>
        {entries.map((entry) => {
          const current = entry.current === true;
          return (
            <li key={`${kind}:${entry.name}`}>
              <span
                className={C('ref-chip')}
                data-kind={kind}
                data-current={current ? 'true' : undefined}
                title={`${entry.name} ${shortCommitHash(entry.hash)}`}
                aria-label={current ? `${entry.name}, ${t('currentBranch')}` : undefined}
              >
                {entry.name}
                {current ? (
                  <span className={C('ref-current')} title={t('currentBranch')} aria-hidden="true">
                    ●
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RefsPanel({ t, refs, open, onToggle }: { t: Translate; refs: RefsData; open: boolean; onToggle: () => void }) {
  const total = refs.branches.length + refs.remotes.length + refs.tags.length;
  if (total === 0) return null;
  return (
    <section className={C('refs')} aria-label={t('refsTitle')}>
      <button type="button" className={C('refs-toggle')} aria-expanded={open} onClick={onToggle}>
        <span className={C('section-title')}>{t('refsTitle')}</span>
        <span className={C('refs-count')}>{total}</span>
        <span className={C('refs-chevron')} aria-hidden="true">
          <ChevronIcon open={open} />
        </span>
      </button>
      {open ? (
        <div className={C('ref-groups')}>
          <RefGroup t={t} label={t('branches')} kind="branch" entries={refs.branches} />
          <RefGroup t={t} label={t('remoteBranches')} kind="remote" entries={refs.remotes} />
          <RefGroup t={t} label={t('tags')} kind="tag" entries={refs.tags} />
        </div>
      ) : null}
    </section>
  );
}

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
  const [refs, setRefs] = useState<RefsData | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [listState, setListState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [listError, setListError] = useState<unknown>(null);
  const [reloadError, setReloadError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refsOpen, setRefsOpen] = useState(true);
  const [expandedHash, setExpandedHash] = useState<string | null>(null);

  const commitsRef = useRef<Commit[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const pageRequest = useRef(0);
  const loadingMoreRef = useRef(false);
  const refreshingRef = useRef(false);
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
        setRefs(page.refs);
        setHasMore(page.hasMore);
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
      }
    },
    [workspace.id],
  );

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

  const loadMore = useCallback(async () => {
    if (!aliveRef.current || !hasMore || loadingMoreRef.current) return;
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
      commitsRef.current = merged;
      setCommits(merged);
      setRefs(page.refs);
      setHasMore(page.hasMore);
      setNextOffset(nextOffset + page.commits.length);
    } catch (error) {
      if (id !== pageRequest.current) return;
      setMoreError(error);
    } finally {
      if (id === pageRequest.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [workspace.id, hasMore, nextOffset]);

  const refresh = useCallback(async () => {
    if (!aliveRef.current || refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      await loadFirstPage({ quiet: true });
    } finally {
      refreshingRef.current = false;
      if (aliveRef.current) setRefreshing(false);
    }
  }, [loadFirstPage]);

  const headerActions = (
    <button
      type="button"
      className={C('button')}
      disabled={refreshing || listState === 'loading'}
      onClick={() => void refresh()}
    >
      {refreshing ? t('refreshing') : t('refresh')}
    </button>
  );

  return (
    <div className={C('page')}>
      <PageHeader t={t} workspace={workspace} onSwitch={onSwitchWorkspace} actions={headerActions} />
      <div className={C('content')}>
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
              {refs !== null ? (
                <RefsPanel t={t} refs={refs} open={refsOpen} onToggle={() => setRefsOpen((value) => !value)} />
              ) : null}
              <div className={C('list-header')}>
                <h2 className={C('section-title')}>{t('commits')}</h2>
                <span className={C('list-count')}>{commits.length}</span>
              </div>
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
                <div className={C('more')}>
                  {moreError !== null ? (
                    <p className={C('more-error')} role="alert">
                      {describeError(moreError, t)}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className={`${C('button')} ${C('button-primary')}`}
                    disabled={loadingMore || refreshing}
                    onClick={() => void loadMore()}
                  >
                    {loadingMore ? t('loadingMore') : t('loadMore').replace('{count}', String(settings.loadMoreSize))}
                  </button>
                </div>
              ) : commits.length > 0 ? (
                <p className={C('list-note')}>{t('allLoaded')}</p>
              ) : null}
            </>
          ) : null}
        </div>
        <footer className={C('footer')}>
          <p>{t('readOnlyNote')}</p>
        </footer>
      </div>
    </div>
  );
}
