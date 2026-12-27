import type { ReactNode } from 'react';
import { IssueIcon, PullRequestIcon } from '@dshai/icons';
import { formatDateTime, formatShortDate } from './format.js';
import type { ItemSummary, Translate } from './types.js';
import { StateBadge } from './ui.js';
import uiStyles from './ui.module.css';
import styles from './item-row.module.css';

export interface ItemRowProps {
  readonly t: Translate;
  readonly item: ItemSummary;
  readonly selected: boolean;
  readonly onSelect: (item: ItemSummary, trigger: HTMLElement | null) => void;
}

export function ItemRow({ t, item, selected, onSelect }: ItemRowProps): ReactNode {
  const badges: ReactNode[] = [];
  if (item.draft) {
    badges.push(
      <span key="draft" className={uiStyles.pill}>
        {t('draft')}
      </span>,
    );
  }
  if (item.state === 'closed' || item.state === 'merged') {
    badges.push(
      <span key="state">
        <StateBadge state={item.state} t={t} />
      </span>,
    );
  }
  const reasons = Array.isArray(item.needsMe) ? item.needsMe : [];
  if (reasons.includes('review')) {
    badges.push(
      <span key="review" className={uiStyles.pill}>
        {t('reviewRequested')}
      </span>,
    );
  }
  if (reasons.includes('assigned')) {
    badges.push(
      <span key="assigned" className={uiStyles.pill}>
        {t('assigned')}
      </span>,
    );
  }
  const meta = [`${item.repo}#${item.number}`, `@${item.author}`, formatShortDate(item.updatedAt)]
    .filter((part) => part !== '')
    .join(' · ');
  return (
    <li>
      <button
        type="button"
        className={styles.row}
        aria-current={selected ? 'true' : undefined}
        onClick={(event) => onSelect(item, event.currentTarget)}
      >
        <span className={styles.rowIcon} aria-hidden="true">
          {item.kind === 'pull' ? <PullRequestIcon size={14} /> : <IssueIcon size={14} />}
        </span>
        <span className={styles.rowMain}>
          <span className={styles.rowTitle}>{item.title || t('untitled')}</span>
          <span className={styles.rowMeta} title={formatDateTime(item.updatedAt)}>
            {meta}
          </span>
          {badges.length > 0 ? <span className={styles.rowBadges}>{badges}</span> : null}
        </span>
      </button>
    </li>
  );
}
