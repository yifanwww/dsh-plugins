import { C } from './constants';
import { formatCommitDate } from './format';
import { ChevronIcon } from './icons';
import type { Commit, Translate } from './types';

export function CommitRow({
  t,
  commit,
  index,
  expanded,
  onToggle,
}: {
  t: Translate;
  commit: Commit;
  index: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <li className={C('commit')} data-expanded={expanded ? 'true' : undefined}>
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
          <span className={C('commit-hash')}>{commit.shortHash}</span>
          <span className={C('commit-author')}>{commit.authorName || t('unknownAuthor')}</span>
          <span className={C('commit-date')}>{formatCommitDate(commit.authorDate)}</span>
          {commit.parents.length > 1 ? <span className={C('commit-merge')}>{t('mergeCommit')}</span> : null}
        </span>
        <span className={C('commit-chevron')} aria-hidden="true">
          <ChevronIcon open={expanded} size={14} />
        </span>
      </button>
      {expanded ? (
        <div className={C('commit-detail')}>
          {commit.body !== '' ? <pre className={C('commit-body')}>{commit.body}</pre> : null}
          <dl className={C('commit-facts')}>
            <div className={C('commit-fact')}>
              <dt>{t('hash')}</dt>
              <dd className={C('mono')}>{commit.hash}</dd>
            </div>
            <div className={C('commit-fact')}>
              <dt>{t('author')}</dt>
              <dd>
                {commit.authorName}
                {commit.authorEmail !== '' ? ` <${commit.authorEmail}>` : ''}
              </dd>
            </div>
            <div className={C('commit-fact')}>
              <dt>{t('authored')}</dt>
              <dd>{formatCommitDate(commit.authorDate)}</dd>
            </div>
            <div className={C('commit-fact')}>
              <dt>{t('committed')}</dt>
              <dd>{`${commit.committerName || t('unknownAuthor')} · ${formatCommitDate(commit.commitDate)}`}</dd>
            </div>
            {commit.parents.length > 0 ? (
              <div className={C('commit-fact')}>
                <dt>{t('parents')}</dt>
                <dd className={C('mono')}>{commit.parents.map((parent) => parent.slice(0, 7)).join(' ')}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </li>
  );
}
