import type { ReactNode } from 'react';
import { C } from './constants.js';
import { formatDateTime, formatShortDate } from './format.js';
import { KindIcon } from './icons.js';
import type { ItemSummary, Translate } from './types.js';
import { StateBadge } from './ui.js';

export function ItemRow({
  t,
  item,
  selected,
  onSelect,
}: {
  t: Translate;
  item: ItemSummary;
  selected: boolean;
  onSelect: (item: ItemSummary, trigger: HTMLElement | null) => void;
}) {
  const badges: ReactNode[] = [];
  if (item.draft) {
    badges.push(
      <span key="draft" className={C('pill')}>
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
      <span key="review" className={C('pill')}>
        {t('reviewRequested')}
      </span>,
    );
  }
  if (reasons.includes('assigned')) {
    badges.push(
      <span key="assigned" className={C('pill')}>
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
        className={C('row')}
        aria-current={selected ? 'true' : undefined}
        onClick={(event) => onSelect(item, event.currentTarget)}
      >
        <span className={C('row-icon')} aria-hidden="true">
          <KindIcon kind={item.kind} />
        </span>
        <span className={C('row-main')}>
          <span className={C('row-title')}>{item.title || t('untitled')}</span>
          <span className={C('row-meta')} title={formatDateTime(item.updatedAt)}>
            {meta}
          </span>
          {badges.length > 0 ? <span className={C('row-badges')}>{badges}</span> : null}
        </span>
      </button>
    </li>
  );
}
