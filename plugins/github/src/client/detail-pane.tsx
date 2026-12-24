import type { ReactNode, RefObject } from 'react';
import { C } from './constants.js';
import { errorNotice } from './errors.js';
import { formatDateTime } from './format.js';
import type { DetailState, ItemSummary, Translate } from './types.js';
import { Notices, RichText, StateBadge } from './ui.js';

export function DetailPane({
  t,
  selected,
  detail,
  onBack,
  onRetry,
  headingRef,
}: {
  t: Translate;
  selected: ItemSummary | null;
  detail: DetailState | null;
  onBack: () => void;
  onRetry: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  if (selected === null) {
    return (
      <div className={C('empty')}>
        <p className={C('empty-text')}>{t('selectItem')}</p>
      </div>
    );
  }

  const back = (
    <button
      type="button"
      className={`${C('icon-button')} ${C('back')}`}
      aria-label={t('back')}
      title={t('back')}
      onClick={onBack}
    >
      ←
    </button>
  );
  const fallbackTitle = selected.title || t('untitled');
  const fallbackLink =
    typeof selected.url === 'string' && selected.url !== '' ? (
      <a className={C('link')} href={selected.url} target="_blank" rel="noopener noreferrer">
        {t('openOnGitHub')}
      </a>
    ) : null;

  if (detail === null || detail.status === 'loading') {
    return (
      <div className={C('detail')}>
        <div className={C('detail-top')}>
          {back}
          <div className={C('detail-heading')}>
            <h2 ref={headingRef} tabIndex={-1} className={C('detail-title')}>
              {fallbackTitle}
            </h2>
            <p className={C('muted')} role="status">
              {t('loadingDetail')}
            </p>
          </div>
          {fallbackLink ? <div className={C('detail-actions')}>{fallbackLink}</div> : null}
        </div>
      </div>
    );
  }

  if (detail.status === 'error') {
    return (
      <div className={C('detail')}>
        <div className={C('detail-top')}>
          {back}
          <div className={C('detail-heading')}>
            <h2 ref={headingRef} tabIndex={-1} className={C('detail-title')}>
              {fallbackTitle}
            </h2>
          </div>
          {fallbackLink ? <div className={C('detail-actions')}>{fallbackLink}</div> : null}
        </div>
        <Notices t={t} notices={[errorNotice(detail.error)]} />
        <div className={C('form-actions')}>
          <button type="button" className={C('button')} onClick={onRetry}>
            {t('retry')}
          </button>
        </div>
      </div>
    );
  }

  const data = detail.data;
  const issue = data.issue;
  const pull = data.pull;
  const comments = Array.isArray(data.comments) ? data.comments : [];
  const commentsTotal = Number.isFinite(data.commentsTotal) ? data.commentsTotal : comments.length;
  const warnings = Array.isArray(data.warnings)
    ? data.warnings.map((warning) => ({ ...warning, tone: 'warn' as const }))
    : [];
  const title = issue.title || fallbackTitle;
  const url = issue.url || selected.url;
  const link =
    typeof url === 'string' && url !== '' ? (
      <a className={C('link')} href={url} target="_blank" rel="noopener noreferrer">
        {t('openOnGitHub')}
      </a>
    ) : null;
  const labels = Array.isArray(issue.labels) ? issue.labels : [];
  const assignees = Array.isArray(issue.assignees) ? issue.assignees : [];
  const hasBody =
    (typeof issue.bodyHtml === 'string' && issue.bodyHtml.trim() !== '') ||
    (typeof issue.body === 'string' && issue.body.trim() !== '');

  const metaItems = [
    <StateBadge key="state" state={issue.state ?? selected.state ?? 'open'} t={t} />,
    issue.draft ? (
      <span key="draft" className={C('pill')}>
        {t('draft')}
      </span>
    ) : null,
    <span key="number">{`${issue.repo ?? selected.repo}#${issue.number ?? selected.number}`}</span>,
    <span key="author">{`@${issue.author ?? 'ghost'}`}</span>,
    issue.updatedAt ? <span key="updated">{`${t('updated')} ${formatDateTime(issue.updatedAt)}`}</span> : null,
  ].filter((item) => item !== null);

  const facts: ReactNode[] = [];
  if (labels.length > 0) {
    facts.push(
      <div key="labels" className={C('fact')}>
        <span className={C('fact-label')}>{t('labels')}</span>
        <div className={C('pills')}>
          {labels.map((label, index) => (
            <span key={`${label.name ?? 'label'}-${index}`} className={C('pill')}>
              {label.name ?? ''}
            </span>
          ))}
        </div>
      </div>,
    );
  }
  if (assignees.length > 0) {
    facts.push(
      <div key="assignees" className={C('fact')}>
        <span className={C('fact-label')}>{t('assignees')}</span>
        <div className={C('pills')}>
          {assignees.map((login, index) => (
            <span key={`${login}-${index}`} className={C('pill')}>
              {`@${login}`}
            </span>
          ))}
        </div>
      </div>,
    );
  }

  const pullFacts: ReactNode[] = [];
  if (pull !== null) {
    if (pull.headRef && pull.baseRef) {
      pullFacts.push(
        <code key="branches" className={C('code')}>
          {`${pull.headRef} → ${pull.baseRef}`}
        </code>,
      );
    }
    if (pull.changedFiles !== null && pull.changedFiles !== undefined) {
      pullFacts.push(<span key="files">{`${pull.changedFiles} ${t('files')}`}</span>);
    }
    if (pull.additions !== null || pull.deletions !== null) {
      pullFacts.push(<span key="lines">{`+${pull.additions ?? 0} −${pull.deletions ?? 0}`}</span>);
    }
  }

  return (
    <article className={C('detail')}>
      <div className={C('detail-top')}>
        {back}
        <div className={C('detail-heading')}>
          <h2 ref={headingRef} tabIndex={-1} className={C('detail-title')}>
            {title}
          </h2>
          <div className={C('detail-meta')}>{metaItems}</div>
        </div>
        {link ? <div className={C('detail-actions')}>{link}</div> : null}
      </div>
      {warnings.length > 0 ? <Notices t={t} notices={warnings} /> : null}
      {facts.length > 0 ? <div className={C('facts')}>{facts}</div> : null}
      {pullFacts.length > 0 ? <div className={C('pull-facts')}>{pullFacts}</div> : null}
      {hasBody ? (
        <RichText html={issue.bodyHtml} text={issue.body} baseUrl={url || 'https://github.com'} />
      ) : (
        <p className={C('muted')}>{t('noDescription')}</p>
      )}
      <section className={C('detail-section')}>
        <h3 className={C('detail-section-title')}>
          {`${t('comments')}${commentsTotal > 0 ? ` (${commentsTotal})` : ''}`}
        </h3>
        {data.commentsLoaded === false ? (
          <p className={C('muted')}>{t('commentsUnavailable')}</p>
        ) : comments.length === 0 ? (
          <p className={C('muted')}>{t('noComments')}</p>
        ) : (
          comments.map((comment, index) => (
            <div key={comment.id ?? index} className={C('comment')}>
              <div className={C('comment-head')}>
                <span className={C('comment-author')}>{`@${comment.author ?? 'ghost'}`}</span>
                {comment.createdAt ? <span>{formatDateTime(comment.createdAt)}</span> : null}
              </div>
              <RichText
                html={comment.bodyHtml}
                text={comment.body}
                baseUrl={comment.url || url || 'https://github.com'}
              />
            </div>
          ))
        )}
        {data.commentsLoaded !== false && data.commentsTruncated === true ? (
          <p className={C('muted')}>{t('commentsTruncated')}</p>
        ) : null}
      </section>
    </article>
  );
}
