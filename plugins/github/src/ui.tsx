import { useMemo } from 'react';
import { ArrowLeftRight, LoaderCircle, RefreshCw } from 'lucide-react';
import { C } from './constants.js';
import { describeError } from './errors.js';
import { sanitizeGitHubHtml } from './format.js';
import type { GhState, ItemState, Notice, Translate } from './types.js';

export function PageHeader({
  t,
  repository,
  onSwitchRepository,
  onRefresh = null,
  refreshing = false,
}: {
  t: Translate;
  repository?: string | null;
  onSwitchRepository?: (() => void) | null;
  onRefresh?: (() => void) | null;
  refreshing?: boolean;
}) {
  return (
    <header className={C('header')}>
      <div className={C('title-row')}>
        <h1 className={C('title')}>{t('title')}</h1>
        {typeof repository === 'string' && repository !== '' ? (
          <span className={C('current-repository')}>{repository}</span>
        ) : null}
        {typeof onSwitchRepository === 'function' ? (
          <button
            type="button"
            className={`${C('icon-button')} ${C('switch-repository')}`}
            aria-label={t('switchRepository')}
            title={t('switchRepository')}
            onClick={onSwitchRepository}
          >
            <ArrowLeftRight size={14} strokeWidth={2} aria-hidden="true" focusable="false" />
          </button>
        ) : null}
        {typeof onRefresh === 'function' ? (
          <button
            type="button"
            className={`${C('icon-button')} ${C('refresh')}`}
            aria-label={refreshing ? t('refreshing') : t('refresh')}
            title={refreshing ? t('refreshing') : t('refresh')}
            aria-busy={refreshing ? 'true' : undefined}
            disabled={refreshing}
            onClick={onRefresh}
          >
            {refreshing ? (
              <LoaderCircle size={14} strokeWidth={2} aria-hidden="true" focusable="false" />
            ) : (
              <RefreshCw size={14} strokeWidth={2} aria-hidden="true" focusable="false" />
            )}
          </button>
        ) : null}
      </div>
    </header>
  );
}

export function Notices({ t, notices }: { t: Translate; notices: Notice[] }) {
  if (!Array.isArray(notices) || notices.length === 0) return null;
  return (
    <div className={C('notices')}>
      {notices.map((notice, index) => {
        const { tone, repo, ...error } = notice;
        return (
          <div key={index} className={`${C('notice')} ${C('notice-' + (tone === 'warn' ? 'warn' : 'error'))}`}>
            {repo ? <span className={C('notice-repo')}>{`${repo} — `}</span> : null}
            {describeError(error, t)}
          </div>
        );
      })}
    </div>
  );
}

export function StateBadge({ state, t }: { state: ItemState; t: Translate }) {
  const label = state === 'merged' ? t('stateMerged') : state === 'closed' ? t('stateClosed') : t('stateOpen');
  return (
    <span className={C('state-badge')} data-state={state}>
      <span className={C('state-dot')} aria-hidden="true" />
      {label}
    </span>
  );
}

export function RichText({
  html,
  text,
  baseUrl,
}: {
  html: string | null | undefined;
  text: string | null | undefined;
  baseUrl: string;
}) {
  const clean = useMemo(() => sanitizeGitHubHtml(html, baseUrl), [html, baseUrl]);
  if (clean !== '') {
    return <div className={C('markdown')} dangerouslySetInnerHTML={{ __html: clean }} />;
  }
  if (typeof text === 'string' && text.trim() !== '') {
    return <pre className={C('plain')}>{text}</pre>;
  }
  return null;
}

export function GhStatus({ t, gh }: { t: Translate; gh: GhState }) {
  if (gh.status === 'ready') return null;
  const statusKey =
    gh.status === 'unauthenticated' ? 'ghUnauthenticated' : gh.status === 'missing' ? 'ghMissing' : 'ghUnavailable';
  const signIn = gh.status === 'unauthenticated' ? gh.signIn : null;
  const detail = gh.status === 'unavailable' && gh.message !== null && gh.message.trim() !== '' ? gh.message : null;
  return (
    <div className={C('gh-alert')} role="status">
      <span>{t(statusKey)}</span>
      {signIn !== null ? <code className={C('code')}>{signIn}</code> : null}
      {detail !== null ? <span>{detail}</span> : null}
    </div>
  );
}
