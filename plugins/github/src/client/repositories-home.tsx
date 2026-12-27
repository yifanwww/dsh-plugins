import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { IconTrashOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives';
import { ArrowRight, Book } from 'lucide-react';
import { GitHubMarkIcon } from '@dshai/icons';
import { describeError } from './errors.js';
import type { PluginState, Translate } from './types.js';
import { GhStatus } from './ui.js';
import uiStyles from './ui.module.css';
import styles from './repositories-home.module.css';

export interface RepositoriesHomeProps {
  readonly t: Translate;
  readonly state: PluginState;
  readonly onOpen: (repository: string) => void;
  readonly onAdd: (repository: string) => Promise<boolean>;
  readonly onRemove: (repository: string) => Promise<void>;
}

export function RepositoriesHome({ t, state, onOpen, onAdd, onRemove }: RepositoriesHomeProps): ReactNode {
  const [adding, setAdding] = useState(false);
  const [repositoryText, setRepositoryText] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const mounted = useRef(false);
  const busy = addBusy || removing !== null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const openAdd = () => {
    setAdding(true);
    setAddError(null);
  };

  const closeAdd = () => {
    if (addBusy) return;
    setAdding(false);
    setRepositoryText('');
    setAddError(null);
  };

  const submitAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (repositoryText.trim() === '') {
      setAddError(t('needRepository'));
      return;
    }
    setAddBusy(true);
    setAddError(null);
    try {
      const added = await onAdd(repositoryText.trim());
      if (!mounted.current) return;
      if (!added) {
        setAddError(t('repositoryExists'));
        return;
      }
      setAdding(false);
      setRepositoryText('');
    } catch (failure) {
      if (mounted.current) setAddError(describeError(failure, t));
    } finally {
      if (mounted.current) setAddBusy(false);
    }
  };

  const remove = async (repository: string) => {
    if (busy) return;
    setRemoving(repository);
    setRemoveError(null);
    try {
      await onRemove(repository);
    } catch (failure) {
      if (mounted.current) setRemoveError(describeError(failure, t));
    } finally {
      if (mounted.current) setRemoving(null);
    }
  };

  return (
    <div className={`${styles.content} ${styles.contentHome}`}>
      <section
        className={styles.home}
        aria-labelledby="dsh-plugin-github-home-title"
        aria-busy={busy ? 'true' : undefined}
      >
        <div className={styles.homeHero}>
          <span className={styles.homeMark} aria-hidden="true">
            <GitHubMarkIcon size={48} />
          </span>
          <h2 id="dsh-plugin-github-home-title" className={styles.homeTitle}>
            {t('homeTitle')}
          </h2>
          <p className={styles.homeIntro}>{t('homeIntro')}</p>
          <GhStatus t={t} gh={state.gh} />
          {adding ? (
            <form
              className={styles.addForm}
              onSubmit={(event) => void submitAdd(event)}
              aria-busy={addBusy ? 'true' : undefined}
            >
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="dsh-plugin-github-add-repository">
                  {t('repositoryField')}
                </label>
                <input
                  id="dsh-plugin-github-add-repository"
                  className={styles.input}
                  name="repository"
                  type="text"
                  value={repositoryText}
                  placeholder={t('repositoryPlaceholder')}
                  spellCheck={false}
                  autoComplete="off"
                  autoFocus
                  disabled={busy}
                  onChange={(event) => setRepositoryText(event.target.value)}
                />
                <p className={styles.hint}>{t('repositoryHelp')}</p>
              </div>
              {addError !== null ? (
                <p className={styles.formError} role="alert">
                  {addError}
                </p>
              ) : null}
              <div className={uiStyles.formActions}>
                <button type="submit" className={`${uiStyles.button} ${uiStyles.buttonPrimary}`} disabled={busy}>
                  {addBusy ? t('adding') : t('add')}
                </button>
                <button type="button" className={uiStyles.button} disabled={busy} onClick={closeAdd}>
                  {t('cancel')}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className={`${uiStyles.button} ${uiStyles.buttonPrimary} ${styles.homeAdd}`}
              disabled={busy}
              onClick={openAdd}
            >
              <span className={styles.homeAddIcon} aria-hidden="true">
                +
              </span>
              {t('addRepository')}
            </button>
          )}
        </div>
        <div className={styles.homeSection}>
          <h3 className={styles.homeSectionTitle}>{t('storedRepositories')}</h3>
          {removeError !== null ? (
            <p className={styles.formError} role="alert">
              {removeError}
            </p>
          ) : null}
          {state.repositories.length === 0 ? (
            <div className={styles.homeEmpty}>
              <span className={styles.homeEmptyIcon} aria-hidden="true">
                <Book size={22} aria-hidden="true" focusable="false" />
              </span>
              <span className={uiStyles.emptyTitle}>{t('noRepositoriesTitle')}</span>
              <p className={uiStyles.emptyText}>{t('noRepositories')}</p>
            </div>
          ) : (
            <ul className={styles.repositoryList}>
              {state.repositories.map((repository) => (
                <li key={repository} className={styles.repositoryRow}>
                  <button
                    type="button"
                    className={styles.repositoryOpen}
                    disabled={busy}
                    onClick={() => onOpen(repository)}
                  >
                    <span className={styles.repositoryIcon} aria-hidden="true">
                      <Book size={16} aria-hidden="true" focusable="false" />
                    </span>
                    <span className={styles.repositoryName}>{repository}</span>
                    <span className={styles.repositoryOpenHint} aria-hidden="true">
                      <ArrowRight size={16} aria-hidden="true" focusable="false" />
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`${uiStyles.button} ${uiStyles.buttonDanger} ${styles.repositoryRemove}`}
                    disabled={busy}
                    aria-label={removing === repository ? t('removing') : `${t('removeRepository')} ${repository}`}
                    title={removing === repository ? t('removing') : `${t('removeRepository')} ${repository}`}
                    onClick={() => void remove(repository)}
                  >
                    <IconTrashOutlineMedium size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
