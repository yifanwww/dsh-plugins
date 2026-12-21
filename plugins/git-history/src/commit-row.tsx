import { C } from './constants';
import { formatCommitDate, shortCommitHash } from './format';
import type { Commit, Translate } from './types';

function formatPerson(name: string, email: string, unknown: string): string {
  return `${name || unknown}${email !== '' ? ` <${email}>` : ''}`;
}

export function CommitRow({
  t,
  commit,
  index,
  current,
  expanded,
  onToggle,
  onParentClick,
  pendingParent = null,
  parentError = null,
  onParentRetry = null,
}: {
  t: Translate;
  commit: Commit;
  index: number;
  current: boolean;
  expanded: boolean;
  onToggle: () => void;
  onParentClick: (hash: string) => void;
  pendingParent?: string | null;
  parentError?: string | null;
  onParentRetry?: (() => void) | null;
}) {
  const sameDate = commit.authorDate === commit.commitDate;

  return (
    <li
      className={C('commit')}
      data-commit-hash={commit.hash}
      data-current={current ? 'true' : undefined}
      data-expanded={expanded ? 'true' : undefined}
    >
      <button type="button" className={C('commit-summary')} aria-expanded={expanded} onClick={onToggle}>
        <span className={C('commit-anchor')} data-graph-anchor={index} aria-hidden="true" />
        <span className={C('commit-main')}>
          <span className={C('commit-subject')} title={commit.subject || t('untitled')}>
            {commit.subject || t('untitled')}
          </span>
          {commit.refs.length > 0 ? (
            <span className={C('commit-refs')}>
              {commit.refs.map((ref, index) => (
                <span
                  key={`${ref.kind}:${ref.name}:${index}`}
                  className={C('commit-ref')}
                  data-kind={ref.kind}
                  data-current={ref.current ? 'true' : undefined}
                >
                  {ref.name}
                </span>
              ))}
            </span>
          ) : null}
        </span>
        <span className={C('commit-meta')}>
          <span className={C('commit-hash')}>{shortCommitHash(commit.hash)}</span>
          <span className={C('commit-author')}>{commit.authorName || t('unknownAuthor')}</span>
          <span className={C('commit-date')}>{formatCommitDate(commit.authorDate)}</span>
        </span>
      </button>
      {expanded ? (
        <div className={C('commit-detail')}>
          {commit.body !== '' ? <pre className={C('commit-body')}>{commit.body}</pre> : null}
          <dl className={C('commit-facts')}>
            <div className={C('commit-fact')}>
              <dt>{t('commit')}</dt>
              <dd className={C('mono')}>{commit.hash}</dd>
            </div>
            {commit.parents.length > 0 ? (
              <div className={C('commit-fact')}>
                <dt>{t('parents')}</dt>
                <dd className={C('mono')}>
                  <span className={C('commit-parents')}>
                    {commit.parents.map((parent) => {
                      const pending = pendingParent === parent;
                      return (
                        <button
                          key={parent}
                          type="button"
                          className={C('commit-parent')}
                          aria-label={`${t('jumpToParent')} ${parent}`}
                          aria-busy={pending ? 'true' : undefined}
                          disabled={pending}
                          onClick={() => onParentClick(parent)}
                        >
                          {parent}
                        </button>
                      );
                    })}
                  </span>
                  {parentError !== null ? (
                    <span className={C('commit-parents-status')} role="alert">
                      {parentError}
                      {onParentRetry === null ? null : (
                        <>
                          {' '}
                          <button type="button" className={C('commit-parents-retry')} onClick={onParentRetry}>
                            {t('retry')}
                          </button>
                        </>
                      )}
                    </span>
                  ) : pendingParent !== null && commit.parents.includes(pendingParent) ? (
                    <span className={C('commit-parents-status')} role="status">
                      {t('loadingCommit')}
                    </span>
                  ) : null}
                </dd>
              </div>
            ) : null}
            <div className={C('commit-fact')}>
              <dt>{t('author')}</dt>
              <dd>{formatPerson(commit.authorName, commit.authorEmail, t('unknownAuthor'))}</dd>
            </div>
            {sameDate ? null : (
              <div className={C('commit-fact')}>
                <dt>{t('authored')}</dt>
                <dd>{formatCommitDate(commit.authorDate)}</dd>
              </div>
            )}
            <div className={C('commit-fact')}>
              <dt>{t('committer')}</dt>
              <dd>{formatPerson(commit.committerName, commit.committerEmail, t('unknownAuthor'))}</dd>
            </div>
            {sameDate ? null : (
              <div className={C('commit-fact')}>
                <dt>{t('committed')}</dt>
                <dd>{formatCommitDate(commit.commitDate)}</dd>
              </div>
            )}
            {sameDate ? (
              <div className={C('commit-fact')}>
                <dt>{t('date')}</dt>
                <dd>{formatCommitDate(commit.commitDate)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </li>
  );
}
