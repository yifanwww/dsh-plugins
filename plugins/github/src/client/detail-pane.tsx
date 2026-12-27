import type { ReactNode, RefObject } from 'react';
import { errorNotice } from './errors.js';
import { formatDateTime } from './format.js';
import type { DetailState, ItemSummary, Translate } from './types.js';
import { Notices, RichText, StateBadge } from './ui.js';
import uiStyles from './ui.module.css';
import styles from './detail-pane.module.css';

export interface DetailPaneProps {
  readonly t: Translate;
  readonly selected: ItemSummary | null;
  readonly detail: DetailState | null;
  readonly onBack: () => void;
  readonly onRetry: () => void;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
}

interface DetailHeaderProps {
  readonly t: Translate;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
  readonly title: string;
  readonly onBack: () => void;
  readonly link: ReactNode;
  readonly children?: ReactNode;
}

function DetailHeader({ t, headingRef, title, onBack, link, children }: DetailHeaderProps): ReactNode {
  return (
    <div className={styles.detailTop}>
      <button
        type="button"
        className={`${uiStyles.iconButton} ${styles.back}`}
        aria-label={t('back')}
        title={t('back')}
        onClick={onBack}
      >
        ←
      </button>
      <div className={styles.detailHeading}>
        <h2 ref={headingRef} tabIndex={-1} className={styles.detailTitle}>
          {title}
        </h2>
        {children}
      </div>
      {link === null || link === undefined ? null : <div className={styles.detailActions}>{link}</div>}
    </div>
  );
}

export function DetailPane({ t, selected, detail, onBack, onRetry, headingRef }: DetailPaneProps): ReactNode {
  if (selected === null) {
    return (
      <div className={uiStyles.empty}>
        <p className={uiStyles.emptyText}>{t('selectItem')}</p>
      </div>
    );
  }

  const fallbackTitle = selected.title || t('untitled');
  const fallbackLink =
    typeof selected.url === 'string' && selected.url !== '' ? (
      <a className={styles.link} href={selected.url} target="_blank" rel="noopener noreferrer">
        {t('openOnGitHub')}
      </a>
    ) : null;

  if (detail === null || detail.status === 'loading') {
    return (
      <div className={styles.detail}>
        <DetailHeader t={t} headingRef={headingRef} title={fallbackTitle} onBack={onBack} link={fallbackLink}>
          <p className={styles.muted} role="status">
            {t('loadingDetail')}
          </p>
        </DetailHeader>
      </div>
    );
  }

  if (detail.status === 'error') {
    return (
      <div className={styles.detail}>
        <DetailHeader t={t} headingRef={headingRef} title={fallbackTitle} onBack={onBack} link={fallbackLink} />
        <Notices t={t} notices={[errorNotice(detail.error)]} />
        <div className={uiStyles.formActions}>
          <button type="button" className={uiStyles.button} onClick={onRetry}>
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
      <a className={styles.link} href={url} target="_blank" rel="noopener noreferrer">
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
      <span key="draft" className={uiStyles.pill}>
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
      <div key="labels" className={styles.fact}>
        <span className={styles.factLabel}>{t('labels')}</span>
        <div className={styles.pills}>
          {labels.map((label, index) => (
            <span key={`${label.name ?? 'label'}-${index}`} className={uiStyles.pill}>
              {label.name ?? ''}
            </span>
          ))}
        </div>
      </div>,
    );
  }
  if (assignees.length > 0) {
    facts.push(
      <div key="assignees" className={styles.fact}>
        <span className={styles.factLabel}>{t('assignees')}</span>
        <div className={styles.pills}>
          {assignees.map((login, index) => (
            <span key={`${login}-${index}`} className={uiStyles.pill}>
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
        <code key="branches" className={uiStyles.code}>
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
    <article className={styles.detail}>
      <DetailHeader t={t} headingRef={headingRef} title={title} onBack={onBack} link={link}>
        <div className={styles.detailMeta}>{metaItems}</div>
      </DetailHeader>
      {warnings.length > 0 ? <Notices t={t} notices={warnings} /> : null}
      {facts.length > 0 ? <div className={styles.facts}>{facts}</div> : null}
      {pullFacts.length > 0 ? <div className={styles.pullFacts}>{pullFacts}</div> : null}
      {hasBody ? (
        <RichText html={issue.bodyHtml} text={issue.body} baseUrl={url || 'https://github.com'} />
      ) : (
        <p className={styles.muted}>{t('noDescription')}</p>
      )}
      <section className={styles.detailSection}>
        <h3 className={styles.detailSectionTitle}>
          {`${t('comments')}${commentsTotal > 0 ? ` (${commentsTotal})` : ''}`}
        </h3>
        {data.commentsLoaded === false ? (
          <p className={styles.muted}>{t('commentsUnavailable')}</p>
        ) : comments.length === 0 ? (
          <p className={styles.muted}>{t('noComments')}</p>
        ) : (
          comments.map((comment, index) => (
            <div key={comment.id ?? index} className={styles.comment}>
              <div className={styles.commentHead}>
                <span className={styles.commentAuthor}>{`@${comment.author ?? 'ghost'}`}</span>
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
          <p className={styles.muted}>{t('commentsTruncated')}</p>
        ) : null}
      </section>
    </article>
  );
}
