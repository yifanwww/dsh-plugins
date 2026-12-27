import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatCommitDate, formatCommitDateWithTimeZone, shortCommitHash } from './format.js';
import { visibleRefCount } from './refs-overflow.js';
import { mergeCommitRefs } from './refs-merge.js';
import type { DisplayCommitRef } from './refs-merge.js';
import type { Commit, CommitRef, Translate } from './types.js';
import uiStyles from './ui.module.css';
import styles from './commit-row.module.css';

function formatPerson(name: string, email: string, unknown: string): string {
  return `${name || unknown}${email !== '' ? ` <${email}>` : ''}`;
}

interface RefChipProps {
  readonly entry: DisplayCommitRef;
  readonly concealed?: boolean;
}

function RefChip({ entry, concealed = false }: RefChipProps): ReactNode {
  const remotes = entry.remotes ?? [];
  const label = remotes.length > 0 ? [entry.name, ...remotes].join(' | ') : undefined;
  return (
    <span
      className={styles.commitRef}
      data-kind={entry.kind}
      data-commit-ref={entry.kind}
      data-current={entry.current ? 'true' : undefined}
      data-overflow-hidden={concealed ? 'true' : undefined}
      title={label}
    >
      <span className={styles.commitRefName}>{entry.name}</span>
      {remotes.map((remote) => (
        <Fragment key={remote}>
          <span className={styles.commitRefDivider} aria-hidden="true" />
          <span className={uiStyles.visuallyHidden}>{' | '}</span>
          <span className={styles.commitRefRemote}>{remote}</span>
        </Fragment>
      ))}
    </span>
  );
}

interface CommitRefSummaryProps {
  readonly entries: CommitRef[];
  readonly t: Translate;
}

function CommitRefSummary({ entries, t }: CommitRefSummaryProps): ReactNode {
  const refs = useMemo(() => mergeCommitRefs(entries), [entries]);
  const refsRef = useRef<HTMLSpanElement>(null);
  const refsOverflowRef = useRef<HTMLSpanElement>(null);
  const [hiddenRefCount, setHiddenRefCount] = useState(0);

  // Keep the summary on one line. Measure the rendered chips so the "+N"
  // indicator reserves enough room for itself instead of covering a chip.
  useLayoutEffect(() => {
    if (refs.length === 0) {
      setHiddenRefCount(0);
      return;
    }
    const container = refsRef.current;
    const overflow = refsOverflowRef.current;
    if (container === null || overflow === null) return;

    const measure = (): void => {
      const chips = [...container.querySelectorAll<HTMLElement>('[data-commit-ref]')];
      if (chips.length !== refs.length) return;
      const containerBox = container.getBoundingClientRect();
      if (containerBox.width <= 0) return;
      const gap = Number.parseFloat(getComputedStyle(container).columnGap) || 0;
      let right = 0;
      const chipRights = chips.map((chip, index) => {
        if (index > 0) right += gap;
        right += chip.getBoundingClientRect().width;
        return right;
      });
      const visible = visibleRefCount(chipRights, containerBox.width, gap, overflow.getBoundingClientRect().width);
      setHiddenRefCount(chips.length - visible);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(overflow);
    for (const chip of container.querySelectorAll('[data-commit-ref]')) observer.observe(chip);
    return () => observer.disconnect();
  }, [refs, hiddenRefCount]);

  const visibleCount = refs.length - hiddenRefCount;
  const overflowTitle =
    hiddenRefCount === 0 ? undefined : t('refsOverflowHint').replace('{count}', String(hiddenRefCount));

  return (
    <span ref={refsRef} className={styles.commitRefs} data-commit-refs>
      {refs.slice(0, visibleCount).map((ref, index) => (
        <RefChip key={`${ref.kind}:${ref.name}:${index}`} entry={ref} />
      ))}
      {hiddenRefCount > 0 ? (
        <span className={styles.commitRef} data-commit-ref-overflow title={overflowTitle} aria-label={overflowTitle}>
          +{hiddenRefCount}
        </span>
      ) : null}
      {refs.slice(visibleCount).map((ref, index) => (
        <RefChip key={`${ref.kind}:${ref.name}:${visibleCount + index}`} entry={ref} concealed />
      ))}
      <span
        ref={refsOverflowRef}
        className={`${styles.commitRef} ${styles.commitRefOverflowMeasure}`}
        data-commit-ref-overflow-measure
        aria-hidden="true"
      >
        +{refs.length}
      </span>
    </span>
  );
}

export interface CommitRowProps {
  readonly t: Translate;
  readonly commit: Commit;
  readonly index: number;
  readonly current: boolean;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly onParentClick: (hash: string) => void;
  readonly pendingParent?: string | null;
  readonly parentError?: string | null;
  readonly onParentRetry?: (() => void) | null;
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
}: CommitRowProps): ReactNode {
  const sameDate = commit.authorDate === commit.commitDate;
  const displayRefs = mergeCommitRefs(commit.refs);

  return (
    <li
      className={styles.commit}
      data-commit-hash={commit.hash}
      data-current={current ? 'true' : undefined}
      data-expanded={expanded ? 'true' : undefined}
    >
      <button
        type="button"
        className={styles.commitSummary}
        data-commit-summary
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className={styles.commitAnchor} data-graph-anchor={index} aria-hidden="true" />
        <span className={styles.commitMain}>
          <span className={styles.commitSubject} data-commit-subject title={commit.subject || t('untitled')}>
            {commit.subject || t('untitled')}
          </span>
          {displayRefs.length > 0 ? <CommitRefSummary entries={commit.refs} t={t} /> : null}
        </span>
        <span className={styles.commitMeta}>
          <span className={styles.commitHash} data-commit-short-hash>
            {shortCommitHash(commit.hash)}
          </span>
          <span className={styles.commitAuthor}>{commit.authorName || t('unknownAuthor')}</span>
          <span className={styles.commitDate} data-commit-date>
            {formatCommitDate(commit.authorDate)}
          </span>
        </span>
      </button>
      {expanded ? (
        <div className={styles.commitDetail}>
          {commit.body !== '' ? <pre className={styles.commitBody}>{commit.body}</pre> : null}
          <dl className={styles.commitFacts}>
            <div className={styles.commitFact}>
              <dt>{t('commit')}</dt>
              <dd className={styles.mono}>{commit.hash}</dd>
            </div>
            {displayRefs.length > 0 ? (
              <div className={styles.commitFact}>
                <dt>{t('references')}</dt>
                <dd>
                  <span className={styles.commitRefList} data-commit-ref-list>
                    {displayRefs.map((ref, index) => (
                      <RefChip key={`${ref.kind}:${ref.name}:${index}`} entry={ref} />
                    ))}
                  </span>
                </dd>
              </div>
            ) : null}
            {commit.parents.length > 0 ? (
              <div className={styles.commitFact}>
                <dt>{t('parents')}</dt>
                <dd className={styles.mono}>
                  <span className={styles.commitParents}>
                    {commit.parents.map((parent) => {
                      const pending = pendingParent === parent;
                      return (
                        <button
                          key={parent}
                          type="button"
                          className={styles.commitParent}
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
                    <span className={styles.commitParentsStatus} role="alert">
                      {parentError}
                      {onParentRetry === null ? null : (
                        <>
                          {' '}
                          <button type="button" className={styles.commitParentsRetry} onClick={onParentRetry}>
                            {t('retry')}
                          </button>
                        </>
                      )}
                    </span>
                  ) : pendingParent !== null && commit.parents.includes(pendingParent) ? (
                    <span className={styles.commitParentsStatus} role="status">
                      {t('loadingCommit')}
                    </span>
                  ) : null}
                </dd>
              </div>
            ) : null}
            <div className={styles.commitFact}>
              <dt>{t('author')}</dt>
              <dd>{formatPerson(commit.authorName, commit.authorEmail, t('unknownAuthor'))}</dd>
            </div>
            {sameDate ? null : (
              <div className={styles.commitFact}>
                <dt>{t('authored')}</dt>
                <dd>{formatCommitDateWithTimeZone(commit.authorDate)}</dd>
              </div>
            )}
            <div className={styles.commitFact}>
              <dt>{t('committer')}</dt>
              <dd>{formatPerson(commit.committerName, commit.committerEmail, t('unknownAuthor'))}</dd>
            </div>
            {sameDate ? null : (
              <div className={styles.commitFact}>
                <dt>{t('committed')}</dt>
                <dd>{formatCommitDateWithTimeZone(commit.commitDate)}</dd>
              </div>
            )}
            {sameDate ? (
              <div className={styles.commitFact}>
                <dt>{t('date')}</dt>
                <dd>{formatCommitDateWithTimeZone(commit.commitDate)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </li>
  );
}
