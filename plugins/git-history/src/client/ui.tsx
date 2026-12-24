import type { ReactNode } from 'react';
import { ArrowLeftRight, LoaderCircle, RefreshCw } from 'lucide-react';
import { C } from './constants.js';
import type { Translate, WorkspaceEntry } from './types.js';

export function PageHeader({
  t,
  workspace = null,
  count = null,
  total = null,
  onSwitch = null,
  onRefresh = null,
  refreshing = false,
}: {
  t: Translate;
  workspace?: WorkspaceEntry | null;
  count?: number | null;
  total?: number | null;
  onSwitch?: (() => void) | null;
  onRefresh?: (() => void) | null;
  refreshing?: boolean;
}) {
  const countText = count === null ? null : total === null ? String(count) : `${count} / ${total}`;
  const countLabel =
    count === null
      ? null
      : total === null
        ? t('commitCount').replace('{count}', String(count))
        : t('commitProgress').replace('{count}', String(count)).replace('{total}', String(total));

  return (
    <header className={C('header')}>
      <div className={C('title-row')}>
        <h1 className={C('title')}>{t('title')}</h1>
        {workspace !== null ? (
          <div className={C('current-workspace-group')}>
            <span className={C('current-workspace')} title={workspace.root ?? workspace.path}>
              {workspace.title || workspace.path}
              {countLabel !== null ? (
                <>
                  {' '}
                  <span className={C('current-workspace-count')}>
                    <span aria-hidden="true">{countText}</span>
                    <span className={C('visually-hidden')}>{countLabel}</span>
                  </span>
                </>
              ) : null}
            </span>
            {onSwitch !== null ? (
              <button
                type="button"
                className={`${C('icon-button')} ${C('switch-workspace')}`}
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
        ) : null}
      </div>
    </header>
  );
}

export function PageState({ children }: { children: ReactNode }) {
  return (
    <div className={C('state')}>
      <div className={C('state-card')}>{children}</div>
    </div>
  );
}
