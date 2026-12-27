import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { GitHistoryIcon } from '@dshai/icons';
import { IconFolderCloseRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { describeError } from './errors.js';
import type { Translate, WorkspaceEntry } from './types.js';
import { PageHeader } from './ui.js';
import uiStyles from './ui.module.css';
import styles from './welcome.module.css';

export type GitHistoryWelcomeState =
  | { phase: 'loading' }
  | { phase: 'error'; error: unknown; onRetry: () => void }
  | { phase: 'ready'; workspaces: WorkspaceEntry[] };

export interface GitHistoryWelcomeProps {
  readonly t: Translate;
  readonly state: GitHistoryWelcomeState;
  readonly onOpen: (workspaceId: string) => void;
}

export function GitHistoryWelcome({ t, state, onOpen }: GitHistoryWelcomeProps): ReactNode {
  const workspaces = state.phase === 'ready' ? state.workspaces : [];
  const gitWorkspaces = workspaces.filter((workspace) => workspace.isGitRepo);
  const skipped = workspaces.length - gitWorkspaces.length;

  return (
    <div className={uiStyles.page}>
      <PageHeader t={t} />
      <div className={`${uiStyles.content} ${styles.contentHome}`}>
        <section className={styles.home} aria-labelledby="dsh-plugin-git-history-home-title">
          <div className={styles.homeHero}>
            <span className={styles.homeMark} aria-hidden="true">
              <GitHistoryIcon size={48} />
            </span>
            <h2 id="dsh-plugin-git-history-home-title" className={styles.homeTitle}>
              {t('homeTitle')}
            </h2>
            <p className={styles.homeIntro}>{t('homeIntro')}</p>
          </div>
          <div className={styles.homeSection}>
            <h3 className={styles.homeSectionTitle}>{t('gitWorkspaces')}</h3>
            {state.phase === 'loading' ? (
              <div className={styles.homeLoading}>
                <p className={uiStyles.emptyText} role="status">
                  {t('loadingWorkspaces')}
                </p>
              </div>
            ) : state.phase === 'error' ? (
              <div className={styles.homeState}>
                <p className={uiStyles.emptyText} role="alert">
                  {describeError(state.error, t)}
                </p>
                <button type="button" className={uiStyles.button} onClick={state.onRetry}>
                  {t('retry')}
                </button>
              </div>
            ) : gitWorkspaces.length === 0 ? (
              <div className={styles.homeEmpty}>
                <span className={styles.homeEmptyIcon} aria-hidden="true">
                  <IconFolderCloseRegular size={22} />
                </span>
                <span className={uiStyles.emptyTitle}>
                  {workspaces.length === 0 ? t('noWorkspacesTitle') : t('noGitWorkspacesTitle')}
                </span>
                <p className={uiStyles.emptyText}>
                  {workspaces.length === 0 ? t('noWorkspaces') : t('noGitWorkspaces')}
                </p>
              </div>
            ) : (
              <ul className={styles.workspaceList}>
                {gitWorkspaces.map((workspace) => (
                  <li key={workspace.id}>
                    <button type="button" className={styles.workspaceOpen} onClick={() => onOpen(workspace.id)}>
                      <span className={styles.workspaceIcon} aria-hidden="true">
                        <IconFolderCloseRegular size={16} />
                      </span>
                      <span className={styles.workspaceText}>
                        <span className={styles.workspaceName}>{workspace.title || workspace.path}</span>
                        <span className={styles.workspacePath}>{workspace.path}</span>
                      </span>
                      <span className={styles.workspaceOpenHint} aria-hidden="true">
                        <ArrowRight size={16} aria-hidden="true" focusable="false" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {state.phase === 'ready' && skipped > 0 ? (
              <p className={styles.homeNote}>
                {skipped === 1 ? t('skippedNonGitOne') : t('skippedNonGit').replace('{count}', String(skipped))}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
