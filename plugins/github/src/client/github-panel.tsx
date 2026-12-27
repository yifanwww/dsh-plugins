import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { apiRequest, normalizeState } from './api.js';
import { ROUTES } from './constants.js';
import { DetailPane } from './detail-pane.js';
import { describeError, errorNotice } from './errors.js';
import { formatDateTime } from './format.js';
import { ItemRow } from './item-row.js';
import { en } from './locales.js';
import { RepositoriesHome } from './repositories-home.js';
import type {
  DetailData,
  DetailState,
  ItemSummary,
  KindFilter,
  ListData,
  ListResponse,
  ListState,
  Notice,
  PluginState,
  RepositoriesPayload,
  Scope,
  Translate,
} from './types.js';
import { Notices, PageHeader } from './ui.js';
import uiStyles from './ui.module.css';
import styles from './github-panel.module.css';
import {
  forgetRepository,
  opensOnWelcomePage,
  rememberRepository,
  rememberWelcomePage,
  viewMemory,
} from './view-memory.js';

function useNarrowLayout(): boolean {
  const query = '(max-width: 900px)';
  const read = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [narrow, setNarrow] = useState(read);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    if (typeof media.addEventListener === 'function') media.addEventListener('change', update);
    else if (typeof media.addListener === 'function') media.addListener(update);
    update();
    return () => {
      if (typeof media.removeEventListener === 'function') media.removeEventListener('change', update);
      else if (typeof media.removeListener === 'function') media.removeListener(update);
    };
  }, []);
  return narrow;
}

export interface GitHubPanelProps {
  readonly t?: Translate;
}

export function GitHubPanel({ t }: GitHubPanelProps): ReactNode {
  const tr: Translate = typeof t === 'function' ? t : (key) => en[key] ?? key;
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [state, setState] = useState<PluginState | null>(null);
  const [stateError, setStateError] = useState<unknown>(null);
  const [activeRepository, setActiveRepository] = useState<string | null>(viewMemory.repository);
  const [home, setHome] = useState(opensOnWelcomePage);
  const [list, setList] = useState<ListData | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<unknown>(null);
  const [listState, setListState] = useState<ListState>('open');
  const [scope, setScope] = useState<Scope>('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ItemSummary | null>(null);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const stateRequest = useRef(0);
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const detailPane = useRef<HTMLElement | null>(null);
  const detailHeading = useRef<HTMLHeadingElement | null>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const narrow = useNarrowLayout();

  const applyState = useCallback((body: unknown) => {
    const next = normalizeState(body);
    const remembered = viewMemory.repository;
    if (
      remembered !== null &&
      !next.repositories.some((repository) => repository.toLowerCase() === remembered.toLowerCase())
    ) {
      forgetRepository();
      setActiveRepository(null);
      setHome(true);
    }
    setState(next);
    setStateError(null);
    setPhase('ready');
  }, []);

  const loadState = useCallback(async () => {
    const id = ++stateRequest.current;
    setPhase('loading');
    setStateError(null);
    try {
      const body = await apiRequest<unknown>(ROUTES.state);
      if (id !== stateRequest.current) return;
      applyState(body);
    } catch (error) {
      if (id !== stateRequest.current) return;
      setStateError(error);
      setPhase('error');
    }
  }, [applyState]);

  useEffect(() => {
    void loadState();
    return () => {
      stateRequest.current += 1;
    };
  }, [loadState]);

  const loadList = useCallback(async () => {
    if (activeRepository === null) return;
    const id = ++listRequest.current;
    setListLoading(true);
    setListError(null);
    try {
      const body = await apiRequest<ListResponse>(
        `${ROUTES.items}?state=${encodeURIComponent(listState)}&repo=${encodeURIComponent(activeRepository)}`,
      );
      if (id !== listRequest.current) return;
      setList({
        items: Array.isArray(body.items) ? body.items : [],
        viewer: typeof body.viewer === 'string' ? body.viewer : null,
        errors: Array.isArray(body.errors) ? body.errors : [],
        warnings: Array.isArray(body.warnings) ? body.warnings : [],
        truncated: body.truncated === true,
        fetchedAt: typeof body.fetchedAt === 'string' ? body.fetchedAt : null,
      });
    } catch (error) {
      if (id !== listRequest.current) return;
      setListError(error);
    } finally {
      if (id === listRequest.current) setListLoading(false);
    }
  }, [listState, activeRepository]);

  useEffect(() => {
    if (phase !== 'ready' || home || activeRepository === null) return undefined;
    void loadList();
    return () => {
      listRequest.current += 1;
    };
  }, [phase, home, activeRepository, listState, refreshTick, loadList]);

  useEffect(() => {
    if (selected === null) {
      detailRequest.current += 1;
      setDetail(null);
      return undefined;
    }
    const id = ++detailRequest.current;
    setDetail({ status: 'loading', data: null, error: null });
    let active = true;
    apiRequest<DetailData>(
      `${ROUTES.detail}?repo=${encodeURIComponent(selected.repo)}&number=${encodeURIComponent(selected.number)}`,
    )
      .then((body) => {
        if (!active || id !== detailRequest.current) return;
        setDetail({ status: 'ready', data: body, error: null });
      })
      .catch((error) => {
        if (!active || id !== detailRequest.current) return;
        setDetail({ status: 'error', data: null, error });
      });
    return () => {
      active = false;
    };
  }, [selected, refreshTick]);

  useEffect(() => {
    if (selected !== null && detailPane.current !== null) detailPane.current.scrollTop = 0;
  }, [selected]);

  const selectItem = useCallback((item: ItemSummary, trigger: HTMLElement | null) => {
    returnFocusTo.current = trigger ?? null;
    setSelected(item);
  }, []);

  const goBack = useCallback(() => {
    if (narrow) restoreFocus.current = true;
    setSelected(null);
  }, [narrow]);

  useEffect(() => {
    if (!narrow || selected === null) return;
    const heading = detailHeading.current;
    if (heading !== null && typeof heading.focus === 'function') heading.focus();
  }, [narrow, selected]);

  useEffect(() => {
    if (selected !== null || !restoreFocus.current) return;
    restoreFocus.current = false;
    if (!narrow) return;
    const row = returnFocusTo.current;
    if (row !== null && row.isConnected !== false && typeof row.focus === 'function') row.focus();
  }, [narrow, selected]);

  const changeListState = useCallback(
    (value: ListState) => {
      if (value === listState) return;
      listRequest.current += 1;
      setListState(value);
      setList(null);
      setListError(null);
      setSelected(null);
    },
    [listState],
  );

  const refresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const saveRepositories = useCallback(
    async (repositories: string[]) => {
      const payload: RepositoriesPayload = { repositories };
      const body = await apiRequest<unknown>(ROUTES.settings, { method: 'POST', body: JSON.stringify(payload) });
      applyState(body);
      setRefreshTick((tick) => tick + 1);
      return normalizeState(body);
    },
    [applyState],
  );

  const addRepository = useCallback(
    async (repository: string) => {
      const before = state?.repositories ?? [];
      const next = await saveRepositories([...before, repository]);
      return next.repositories.length > before.length;
    },
    [saveRepositories, state],
  );

  const removeRepository = useCallback(
    async (repository: string) => {
      const before = state?.repositories ?? [];
      await saveRepositories(before.filter((entry) => entry.toLowerCase() !== repository.toLowerCase()));
    },
    [saveRepositories, state],
  );

  const openRepository = useCallback((repository: string) => {
    listRequest.current += 1;
    rememberRepository(repository);
    setActiveRepository(repository);
    setHome(false);
    setList(null);
    setListError(null);
    setSelected(null);
  }, []);

  const openHome = useCallback(() => {
    listRequest.current += 1;
    rememberWelcomePage();
    setListLoading(false);
    setHome(true);
    setSelected(null);
  }, []);

  const listNotices = useMemo<Notice[]>(() => {
    const notices: Notice[] = [];
    if (listError !== null) notices.push(errorNotice(listError));
    if (list !== null) {
      for (const error of list.errors) notices.push({ tone: 'error', ...error });
      for (const warning of list.warnings) notices.push({ tone: 'warn', ...warning });
    }
    return notices;
  }, [list, listError]);

  const visibleItems = useMemo(() => {
    const items = list?.items ?? [];
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeRepository === null || item.repo.toLowerCase() !== activeRepository.toLowerCase()) return false;
      if (scope === 'needs' && !(Array.isArray(item.needsMe) && item.needsMe.length > 0)) return false;
      if (kind !== 'all' && item.kind !== kind) return false;
      if (query === '') return true;
      const haystack = `${item.repo ?? ''}#${item.number ?? ''} ${item.title ?? ''} ${item.author ?? ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [list, activeRepository, scope, kind, search]);

  const canRefresh = phase === 'ready' && !home && activeRepository !== null;

  let content: ReactNode;
  if (phase === 'loading') {
    content = (
      <div className={styles.state} role="status">
        <div className={styles.stateCard}>
          <p>{tr('loadingSettings')}</p>
        </div>
      </div>
    );
  } else if (phase === 'error') {
    content = (
      <div className={styles.state}>
        <div className={styles.stateCard}>
          <p role="alert">{describeError(stateError, tr)}</p>
          <button type="button" className={uiStyles.button} onClick={() => void loadState()}>
            {tr('retry')}
          </button>
        </div>
      </div>
    );
  } else if (home || activeRepository === null) {
    content = (
      <RepositoriesHome
        t={tr}
        state={state ?? normalizeState({})}
        onOpen={openRepository}
        onAdd={addRepository}
        onRemove={removeRepository}
      />
    );
  } else {
    const listChildren: ReactNode[] = [];
    if (list === null) {
      if (listError !== null) {
        listChildren.push(
          <div key="load-error" className={styles.inlineBlock}>
            <Notices t={tr} notices={listNotices} />
            <div className={uiStyles.formActions}>
              <button type="button" className={`${uiStyles.button} ${uiStyles.buttonPrimary}`} onClick={refresh}>
                {tr('retry')}
              </button>
            </div>
          </div>,
        );
      } else {
        listChildren.push(
          <div key="loading" className={styles.state} role="status">
            <div className={styles.stateCard}>
              <p>{tr('loadingItems')}</p>
            </div>
          </div>,
        );
      }
    } else {
      if (listLoading) {
        listChildren.push(
          <p key="refreshing" className={styles.listStatus} role="status" aria-live="polite">
            {tr('refreshing')}
          </p>,
        );
      }
      if (listNotices.length > 0) {
        listChildren.push(
          <div key="notices" className={styles.listNotices}>
            <Notices t={tr} notices={listNotices} />
          </div>,
        );
      }
      if (listError !== null) {
        listChildren.push(
          <p key="stale" className={styles.listStatus}>
            {tr('staleResults')}
          </p>,
        );
      }
      if (visibleItems.length > 0) {
        listChildren.push(
          <ul key="list" className={styles.list}>
            {visibleItems.map((item) => (
              <ItemRow
                key={item.key}
                t={tr}
                item={item}
                selected={selected !== null && selected.key === item.key}
                onSelect={selectItem}
              />
            ))}
          </ul>,
        );
      } else if (list.items.length > 0 || listNotices.length === 0) {
        const needs = scope === 'needs';
        let text = needs ? tr('emptyNeeds') : tr('emptyAll');
        if (needs && list.viewer === null) text = tr('emptyViewer');
        listChildren.push(
          <div key="empty" className={uiStyles.empty}>
            <span className={uiStyles.emptyTitle}>{needs ? tr('emptyNeedsTitle') : tr('emptyAllTitle')}</span>
            <p className={uiStyles.emptyText}>{text}</p>
          </div>,
        );
      }
      if (list.truncated) {
        listChildren.push(
          <p key="truncated" className={styles.footerNote}>
            {tr('truncated')}
          </p>,
        );
      }
      if (typeof list.fetchedAt === 'string' && formatDateTime(list.fetchedAt) !== '') {
        listChildren.push(
          <p key="refreshed" className={styles.footerNote}>
            {`${tr('refreshed')} ${formatDateTime(list.fetchedAt)}`}
          </p>,
        );
      }
    }

    const toolbar = (
      <div key="toolbar" className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <div className={styles.segmented} role="group" aria-label={tr('scopeGroupLabel')}>
            <button type="button" aria-pressed={scope === 'all' ? 'true' : 'false'} onClick={() => setScope('all')}>
              {tr('scopeAll')}
            </button>
            <button
              type="button"
              aria-pressed={scope === 'needs' ? 'true' : 'false'}
              aria-label={`${tr('scopeNeeds')} — ${tr('scopeNeedsHint')}`}
              title={tr('scopeNeedsHint')}
              onClick={() => setScope('needs')}
            >
              {tr('scopeNeeds')}
            </button>
          </div>
        </div>
        <div className={`${styles.toolbarGroup} ${styles.toolbarFilters}`}>
          <select
            className={styles.select}
            aria-label={tr('filterType')}
            value={kind}
            onChange={(event) => setKind(event.target.value as KindFilter)}
          >
            <option value="all">{tr('kindAll')}</option>
            <option value="issue">{tr('kindIssue')}</option>
            <option value="pull">{tr('kindPull')}</option>
          </select>
          <select
            className={styles.select}
            aria-label={tr('filterState')}
            value={listState}
            onChange={(event) => changeListState(event.target.value as ListState)}
          >
            <option value="open">{tr('stateOpen')}</option>
            <option value="closed">{tr('stateClosed')}</option>
            <option value="all">{tr('stateAll')}</option>
          </select>
          <input
            className={styles.search}
            type="search"
            value={search}
            aria-label={tr('filterSearch')}
            placeholder={tr('searchPlaceholder')}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>
    );

    const layout = (
      <div key="layout" className={styles.layout} data-detail-open={selected !== null ? 'true' : 'false'}>
        <section className={styles.listPane} aria-label={tr('listLabel')} aria-busy={listLoading ? 'true' : undefined}>
          {listChildren}
        </section>
        <section className={styles.detailPane} ref={detailPane}>
          <DetailPane
            t={tr}
            selected={selected}
            detail={detail}
            headingRef={detailHeading}
            onBack={goBack}
            onRetry={refresh}
          />
        </section>
      </div>
    );

    content = [toolbar, layout];
  }

  return (
    <div className={styles.page}>
      <PageHeader
        t={tr}
        repository={home ? null : activeRepository}
        onSwitchRepository={home ? null : openHome}
        onRefresh={canRefresh ? refresh : null}
        refreshing={listLoading}
      />
      {content}
    </div>
  );
}
