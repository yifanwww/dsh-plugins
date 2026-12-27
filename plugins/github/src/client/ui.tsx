import { useMemo, type ReactNode } from 'react';
import { ArrowLeftRight, LoaderCircle, RefreshCw } from 'lucide-react';
import { describeError } from './errors.js';
import { sanitizeGitHubHtml } from './format.js';
import type { GhState, ItemState, Notice, Translate } from './types.js';
import styles from './ui.module.css';

export interface PageHeaderProps {
  readonly t: Translate;
  readonly repository?: string | null;
  readonly onSwitchRepository?: (() => void) | null;
  readonly onRefresh?: (() => void) | null;
  readonly refreshing?: boolean;
}

export function PageHeader({
  t,
  repository,
  onSwitchRepository,
  onRefresh = null,
  refreshing = false,
}: PageHeaderProps): ReactNode {
  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{t('title')}</h1>
        {typeof repository === 'string' && repository !== '' ? (
          <span className={styles.currentRepository}>{repository}</span>
        ) : null}
        {typeof onSwitchRepository === 'function' ? (
          <button
            type="button"
            className={styles.iconButton}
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
            className={styles.iconButton}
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

export interface NoticesProps {
  readonly t: Translate;
  readonly notices: Notice[];
}

export function Notices({ t, notices }: NoticesProps): ReactNode {
  if (!Array.isArray(notices) || notices.length === 0) return null;
  return (
    <div className={styles.notices}>
      {notices.map((notice, index) => {
        const { tone, repo, ...error } = notice;
        const toneClass = tone === 'warn' ? styles.noticeWarn : styles.noticeError;
        return (
          <div key={index} className={`${styles.notice} ${toneClass}`}>
            {repo ? <span className={styles.noticeRepo}>{`${repo} — `}</span> : null}
            {describeError(error, t)}
          </div>
        );
      })}
    </div>
  );
}

export interface StateBadgeProps {
  readonly state: ItemState;
  readonly t: Translate;
}

export function StateBadge({ state, t }: StateBadgeProps): ReactNode {
  const label = state === 'merged' ? t('stateMerged') : state === 'closed' ? t('stateClosed') : t('stateOpen');
  return (
    <span className={styles.stateBadge} data-state={state}>
      <span className={styles.stateDot} aria-hidden="true" />
      {label}
    </span>
  );
}

export interface RichTextProps {
  readonly html: string | null | undefined;
  readonly text: string | null | undefined;
  readonly baseUrl: string;
}

export function RichText({ html, text, baseUrl }: RichTextProps): ReactNode {
  const clean = useMemo(() => sanitizeGitHubHtml(html, baseUrl), [html, baseUrl]);
  if (clean !== '') {
    return <div className={styles.markdown} dangerouslySetInnerHTML={{ __html: clean }} />;
  }
  if (typeof text === 'string' && text.trim() !== '') {
    return <pre className={styles.plain}>{text}</pre>;
  }
  return null;
}

export interface GhStatusProps {
  readonly t: Translate;
  readonly gh: GhState;
}

export function GhStatus({ t, gh }: GhStatusProps): ReactNode {
  if (gh.status === 'ready') return null;
  const statusKey =
    gh.status === 'unauthenticated' ? 'ghUnauthenticated' : gh.status === 'missing' ? 'ghMissing' : 'ghUnavailable';
  const signIn = gh.status === 'unauthenticated' ? gh.signIn : null;
  const detail = gh.status === 'unavailable' && gh.message !== null && gh.message.trim() !== '' ? gh.message : null;
  return (
    <div className={styles.ghAlert} role="status">
      <span>{t(statusKey)}</span>
      {signIn !== null ? <code className={styles.code}>{signIn}</code> : null}
      {detail !== null ? <span>{detail}</span> : null}
    </div>
  );
}
