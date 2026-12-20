import type { ReactNode } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { C } from './constants';
import type { Translate, WorkspaceEntry } from './types';

export function PageHeader({
  t,
  workspace = null,
  onSwitch = null,
  actions = null,
}: {
  t: Translate;
  workspace?: WorkspaceEntry | null;
  onSwitch?: (() => void) | null;
  actions?: ReactNode | null;
}) {
  return (
    <header className={C('header')}>
      <div className={C('title-row')}>
        <h1 className={C('title')}>{t('title')}</h1>
        {workspace !== null ? (
          <>
            <span className={C('current-workspace')} title={workspace.root ?? workspace.path}>
              {workspace.title || workspace.path}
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
          </>
        ) : null}
      </div>
      {actions !== null ? <div className={C('header-actions')}>{actions}</div> : null}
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
