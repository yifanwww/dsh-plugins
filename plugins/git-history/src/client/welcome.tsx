import { ArrowRight } from 'lucide-react';
import { IconFolderCloseRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { C } from './constants.js';
import { describeError } from './errors.js';
import { GitHistoryIcon } from './icons.js';
import type { Translate, WorkspaceEntry } from './types.js';
import { PageHeader } from './ui.js';

export type GitHistoryWelcomeState =
  | { phase: 'loading' }
  | { phase: 'error'; error: unknown; onRetry: () => void }
  | { phase: 'ready'; workspaces: WorkspaceEntry[] };

export function GitHistoryWelcome({
  t,
  state,
  onOpen,
}: {
  t: Translate;
  state: GitHistoryWelcomeState;
  onOpen: (workspaceId: string) => void;
}) {
  const workspaces = state.phase === 'ready' ? state.workspaces : [];
  const gitWorkspaces = workspaces.filter((workspace) => workspace.isGitRepo);
  const skipped = workspaces.length - gitWorkspaces.length;

  return (
    <div className={C('page')}>
      <PageHeader t={t} />
      <div className={`${C('content')} ${C('content-home')}`}>
        <section className={C('home')} aria-labelledby="dsh-plugin-git-history-home-title">
          <div className={C('home-hero')}>
            <span className={C('home-mark')} aria-hidden="true">
              <GitHistoryIcon size={48} />
            </span>
            <h2 id="dsh-plugin-git-history-home-title" className={C('home-title')}>
              {t('homeTitle')}
            </h2>
            <p className={C('home-intro')}>{t('homeIntro')}</p>
          </div>
          <div className={C('home-section')}>
            <h3 className={C('home-section-title')}>{t('gitWorkspaces')}</h3>
            {state.phase === 'loading' ? (
              <div className={C('home-loading')}>
                <p className={C('empty-text')} role="status">
                  {t('loadingWorkspaces')}
                </p>
              </div>
            ) : state.phase === 'error' ? (
              <div className={C('home-state')}>
                <p className={C('empty-text')} role="alert">
                  {describeError(state.error, t)}
                </p>
                <button type="button" className={C('button')} onClick={state.onRetry}>
                  {t('retry')}
                </button>
              </div>
            ) : gitWorkspaces.length === 0 ? (
              <div className={C('home-empty')}>
                <span className={C('home-empty-icon')} aria-hidden="true">
                  <IconFolderCloseRegular size={22} />
                </span>
                <span className={C('empty-title')}>
                  {workspaces.length === 0 ? t('noWorkspacesTitle') : t('noGitWorkspacesTitle')}
                </span>
                <p className={C('empty-text')}>{workspaces.length === 0 ? t('noWorkspaces') : t('noGitWorkspaces')}</p>
              </div>
            ) : (
              <ul className={C('workspace-list')}>
                {gitWorkspaces.map((workspace) => (
                  <li key={workspace.id} className={C('workspace-row')}>
                    <button type="button" className={C('workspace-open')} onClick={() => onOpen(workspace.id)}>
                      <span className={C('workspace-icon')} aria-hidden="true">
                        <IconFolderCloseRegular size={16} />
                      </span>
                      <span className={C('workspace-text')}>
                        <span className={C('workspace-name')}>{workspace.title || workspace.path}</span>
                        <span className={C('workspace-path')}>{workspace.path}</span>
                      </span>
                      <span className={C('workspace-open-hint')} aria-hidden="true">
                        <ArrowRight size={16} aria-hidden="true" focusable="false" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {state.phase === 'ready' && skipped > 0 ? (
              <p className={C('home-note')}>
                {skipped === 1 ? t('skippedNonGitOne') : t('skippedNonGit').replace('{count}', String(skipped))}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
