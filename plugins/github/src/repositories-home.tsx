import { useState, type FormEvent } from 'react';
import { ArrowRight, Book, Trash as TrashIcon } from 'lucide-react';
import { C } from './constants.js';
import { describeError } from './errors.js';
import { GitHubPanelIcon } from './icons.js';
import type { PluginState, Translate } from './types.js';
import { GhStatus } from './ui.js';

export function RepositoriesHome({
  t,
  state,
  onOpen,
  onAdd,
  onRemove,
}: {
  t: Translate;
  state: PluginState;
  onOpen: (repository: string) => void;
  onAdd: (repository: string) => Promise<boolean>;
  onRemove: (repository: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [repositoryText, setRepositoryText] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const busy = addBusy || removing !== null;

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
      if (!added) {
        setAddError(t('repositoryExists'));
        return;
      }
      setAdding(false);
      setRepositoryText('');
    } catch (failure) {
      setAddError(describeError(failure, t));
    } finally {
      setAddBusy(false);
    }
  };

  const remove = async (repository: string) => {
    if (busy) return;
    setRemoving(repository);
    setRemoveError(null);
    try {
      await onRemove(repository);
    } catch (failure) {
      setRemoveError(describeError(failure, t));
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className={`${C('content')} ${C('content-home')}`}>
      <section
        className={C('home')}
        aria-labelledby="dsh-plugin-github-home-title"
        aria-busy={busy ? 'true' : undefined}
      >
        <div className={C('home-hero')}>
          <span className={C('home-mark')} aria-hidden="true">
            <GitHubPanelIcon size={48} />
          </span>
          <h2 id="dsh-plugin-github-home-title" className={C('home-title')}>
            {t('homeTitle')}
          </h2>
          <p className={C('home-intro')}>{t('homeIntro')}</p>
          <GhStatus t={t} gh={state.gh} />
          {adding ? (
            <form className={C('add-form')} onSubmit={submitAdd} aria-busy={addBusy ? 'true' : undefined}>
              <div className={C('field')}>
                <label className={C('field-label')} htmlFor="dsh-plugin-github-add-repository">
                  {t('repositoryField')}
                </label>
                <input
                  id="dsh-plugin-github-add-repository"
                  className={C('input')}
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
                <p className={C('hint')}>{t('repositoryHelp')}</p>
              </div>
              {addError !== null ? (
                <p className={C('form-error')} role="alert">
                  {addError}
                </p>
              ) : null}
              <div className={C('form-actions')}>
                <button type="submit" className={`${C('button')} ${C('button-primary')}`} disabled={busy}>
                  {addBusy ? t('adding') : t('add')}
                </button>
                <button type="button" className={C('button')} disabled={busy} onClick={closeAdd}>
                  {t('cancel')}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className={`${C('button')} ${C('button-primary')} ${C('home-add')}`}
              disabled={busy}
              onClick={openAdd}
            >
              <span className={C('home-add-icon')} aria-hidden="true">
                +
              </span>
              {t('addRepository')}
            </button>
          )}
        </div>
        <div className={C('home-section')}>
          <h3 className={C('home-section-title')}>{t('storedRepositories')}</h3>
          {removeError !== null ? (
            <p className={C('form-error')} role="alert">
              {removeError}
            </p>
          ) : null}
          {state.repositories.length === 0 ? (
            <div className={C('home-empty')}>
              <span className={C('home-empty-icon')} aria-hidden="true">
                <Book size={22} aria-hidden="true" focusable="false" />
              </span>
              <span className={C('empty-title')}>{t('noRepositoriesTitle')}</span>
              <p className={C('empty-text')}>{t('noRepositories')}</p>
            </div>
          ) : (
            <ul className={C('repository-list')}>
              {state.repositories.map((repository) => (
                <li key={repository} className={C('repository-row')}>
                  <button
                    type="button"
                    className={C('repository-open')}
                    disabled={busy}
                    onClick={() => onOpen(repository)}
                  >
                    <span className={C('repository-icon')} aria-hidden="true">
                      <Book size={16} aria-hidden="true" focusable="false" />
                    </span>
                    <span className={C('repository-name')}>{repository}</span>
                    <span className={C('repository-open-hint')} aria-hidden="true">
                      <ArrowRight size={16} aria-hidden="true" focusable="false" />
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`${C('button')} ${C('button-danger')} ${C('repository-remove')}`}
                    disabled={busy}
                    aria-label={removing === repository ? t('removing') : `${t('removeRepository')} ${repository}`}
                    title={removing === repository ? t('removing') : `${t('removeRepository')} ${repository}`}
                    onClick={() => remove(repository)}
                  >
                    <TrashIcon size={16} strokeWidth={2} aria-hidden="true" focusable="false" />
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
