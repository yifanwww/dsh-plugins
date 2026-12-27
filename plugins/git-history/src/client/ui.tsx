import type { ReactNode } from 'react';
import { ArrowLeftRight, LoaderCircle, RefreshCw } from 'lucide-react';
import type { Translate, WorkspaceEntry } from './types.js';
import styles from './ui.module.css';

export interface PageHeaderProps {
  readonly t: Translate;
  readonly workspace?: WorkspaceEntry | null;
  readonly count?: number | null;
  readonly total?: number | null;
  readonly onSwitch?: (() => void) | null;
  readonly onRefresh?: (() => void) | null;
  readonly refreshing?: boolean;
}

export function PageHeader({
  t,
  workspace = null,
  count = null,
  total = null,
  onSwitch = null,
  onRefresh = null,
  refreshing = false,
}: PageHeaderProps): ReactNode {
  const countText = count === null ? null : total === null ? String(count) : `${count} / ${total}`;
  const countLabel =
    count === null
      ? null
      : total === null
        ? t('commitCount').replace('{count}', String(count))
        : t('commitProgress').replace('{count}', String(count)).replace('{total}', String(total));

  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{t('title')}</h1>
        {workspace !== null ? (
          <div className={styles.currentWorkspaceGroup}>
            <span className={styles.currentWorkspace} title={workspace.root ?? workspace.path}>
              {workspace.title || workspace.path}
              {countLabel !== null ? (
                <>
                  {' '}
                  <span className={styles.currentWorkspaceCount}>
                    <span aria-hidden="true">{countText}</span>
                    <span className={styles.visuallyHidden}>{countLabel}</span>
                  </span>
                </>
              ) : null}
            </span>
            {onSwitch !== null ? (
              <button
                type="button"
                className={styles.iconButton}
                aria-label={t('switchWorkspace')}
                title={t('switchWorkspace')}
                onClick={onSwitch}
              >
                <ArrowLeftRight size={14} strokeWidth={2} aria-hidden="true" focusable="false" />
              </button>
            ) : null}
            {onRefresh !== null ? (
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
        ) : null}
      </div>
    </header>
  );
}

export interface PageStateProps {
  readonly children: ReactNode;
  readonly className?: string;
}

export function PageState({ children, className }: PageStateProps): ReactNode {
  return (
    <div className={className === undefined ? styles.state : `${styles.state} ${className}`}>
      <div className={styles.stateCard}>{children}</div>
    </div>
  );
}
