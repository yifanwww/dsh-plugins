import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { C } from './constants.js';
import { formatCommitDate, shortCommitHash } from './format.js';
import { visibleRefCount } from './refs-overflow.js';
import { mergeCommitRefs } from './refs-merge.js';
import type { DisplayCommitRef } from './refs-merge.js';
import type { Commit, CommitRef, Translate } from './types.js';

function formatPerson(name: string, email: string, unknown: string): string {
  return `${name || unknown}${email !== '' ? ` <${email}>` : ''}`;
}

function RefChip({ entry, concealed = false }: { entry: DisplayCommitRef; concealed?: boolean }) {
  const remotes = entry.remotes ?? [];
  const label = remotes.length > 0 ? [entry.name, ...remotes].join(' | ') : undefined;
  return (
    <span
      className={C('commit-ref')}
      data-kind={entry.kind}
      data-commit-ref={entry.kind}
      data-current={entry.current ? 'true' : undefined}
      data-overflow-hidden={concealed ? 'true' : undefined}
      title={label}
    >
      <span className={C('commit-ref-name')}>{entry.name}</span>
      {remotes.map((remote) => (
        <Fragment key={remote}>
          <span className={C('commit-ref-divider')} aria-hidden="true" />
          <span className={C('visually-hidden')}>{' | '}</span>
          <span className={C('commit-ref-remote')}>{remote}</span>
        </Fragment>
      ))}
    </span>
  );
}

function CommitRefSummary({ entries, t }: { entries: CommitRef[]; t: Translate }) {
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
    <span ref={refsRef} className={C('commit-refs')}>
      {refs.slice(0, visibleCount).map((ref, index) => (
        <RefChip key={`${ref.kind}:${ref.name}:${index}`} entry={ref} />
      ))}
      {hiddenRefCount > 0 ? (
        <span
          className={`${C('commit-ref')} ${C('commit-ref-overflow')}`}
          title={overflowTitle}
          aria-label={overflowTitle}
        >
          +{hiddenRefCount}
        </span>
      ) : null}
      {refs.slice(visibleCount).map((ref, index) => (
        <RefChip key={`${ref.kind}:${ref.name}:${visibleCount + index}`} entry={ref} concealed />
      ))}
      <span
        ref={refsOverflowRef}
        className={`${C('commit-ref')} ${C('commit-ref-overflow-measure')}`}
        aria-hidden="true"
      >
        +{refs.length}
      </span>
    </span>
  );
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
  const displayRefs = mergeCommitRefs(commit.refs);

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
          {displayRefs.length > 0 ? <CommitRefSummary entries={commit.refs} t={t} /> : null}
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
            {displayRefs.length > 0 ? (
              <div className={C('commit-fact')}>
                <dt>{t('references')}</dt>
                <dd>
                  <span className={C('commit-ref-list')}>
                    {displayRefs.map((ref, index) => (
                      <RefChip key={`${ref.kind}:${ref.name}:${index}`} entry={ref} />
                    ))}
                  </span>
                </dd>
              </div>
            ) : null}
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
