/**
 * Expanded commit detail rendering: field order, full hashes, separate
 * committer details, and the single-date form when both timestamps match.
 *
 * Renders the real CommitRow in jsdom so future client behavior stays covered
 * by the same test environment.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectTruthy } from '@dshai/test-support/assertions';
import { CommitRow } from '../commit-row.js';
import commitRowStyles from '../commit-row.module.css';
import { formatCommitDateWithTimeZone } from '../format.js';
import { en } from '../locales.js';
import type { Commit } from '../types.js';

const t = (key: string): string => en[key] ?? key;

const baseCommit: Commit = {
  hash: 'a'.repeat(40),
  parents: ['b'.repeat(40), 'c'.repeat(40)],
  authorName: 'Ada Lovelace',
  authorEmail: 'ada@example.com',
  authorDate: Date.UTC(2026, 8, 21, 7, 4) / 1000,
  committerName: 'Grace Hopper',
  committerEmail: 'grace@example.com',
  commitDate: Date.UTC(2026, 8, 21, 7, 4) / 1000,
  subject: 'Commit subject',
  body: 'Detailed commit body.',
  refs: [],
};

interface CommitRowProps {
  t: (key: string) => string;
  commit: Commit;
  index: number;
  current: boolean;
  expanded: boolean;
  onToggle: () => void;
  onParentClick: (hash: string) => void;
  pendingParent?: string | null;
  parentError?: string | null;
  onParentRetry?: (() => void) | null;
}

const defaultProps: CommitRowProps = {
  t,
  index: 0,
  current: false,
  expanded: true,
  onToggle: () => {},
  onParentClick: () => {},
  commit: baseCommit,
};

const renderRow = (overrides: Partial<Commit> = {}, props: Partial<CommitRowProps> = {}) =>
  render(
    <ul>
      <CommitRow {...defaultProps} commit={{ ...baseCommit, ...overrides }} {...props} />
    </ul>,
  );

const labels = (container: HTMLElement): string[] =>
  [...container.querySelectorAll('dl dt')].map((element) => element.textContent ?? '');

const factValue = (container: HTMLElement, label: string): string | null => {
  const term = [...container.querySelectorAll('dl dt')].find((element) => element.textContent === label);
  return term?.nextElementSibling?.textContent ?? null;
};

const parentButtons = (): HTMLButtonElement[] =>
  screen.queryAllByRole('button', { name: /^Jump to parent commit / }) as HTMLButtonElement[];

const elementsWithClass = (root: ParentNode, className: string): Element[] =>
  [...root.querySelectorAll('*')].filter((element) => element.classList.contains(className));

afterEach(cleanup);

test('expanded commit details group fields and show full hashes', () => {
  const { container } = renderRow();

  expect(labels(container), 'matching timestamps collapse into one Date row').toStrictEqual([
    'Commit',
    'Parents',
    'Author',
    'Committer',
    'Date',
  ]);
  const body = screen.getByText('Detailed commit body.');
  const facts = container.querySelector('dl');
  expectTruthy(facts, 'the expanded row shows the fact list');
  expect(
    body.compareDocumentPosition(facts) & Node.DOCUMENT_POSITION_FOLLOWING,
    'the body stays before the fact rows',
  ).toBeTruthy();
  const hashCell = screen.getByText(baseCommit.hash);
  expect(hashCell.tagName, 'Commit shows the full hash').toBe('DD');
  expect(hashCell.classList.contains(commitRowStyles.mono)).toBe(true);

  const parents = parentButtons();
  expect(
    parents.map((button) => button.textContent),
    'Parents is second and shows every full parent hash as a button',
  ).toStrictEqual(baseCommit.parents);
  for (const [index, button] of parents.entries()) {
    const parent = baseCommit.parents[index];
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe(`Jump to parent commit ${parent}`);
    expect(button.getAttribute('aria-busy')).toBe(null);
    expect(button.disabled).toBe(false);
  }
  expect(factValue(container, 'Author'), 'Author shows the name and email').toBe('Ada Lovelace <ada@example.com>');
  expect(factValue(container, 'Committer'), 'Committer uses the same name-and-email format').toBe(
    'Grace Hopper <grace@example.com>',
  );
  expect(factValue(container, 'Date'), 'matching timestamps collapse into one Date row and include the time zone').toBe(
    formatCommitDateWithTimeZone(baseCommit.authorDate),
  );

  cleanup();
  const different = renderRow({ commitDate: baseCommit.commitDate + 86_400 }).container;
  expect(labels(different), 'different timestamps get separate Authored and Committed rows').toStrictEqual([
    'Commit',
    'Parents',
    'Author',
    'Authored',
    'Committer',
    'Committed',
  ]);
  expect(
    factValue(different, 'Authored'),
    'Authored follows Author when the timestamps differ and includes the time zone',
  ).toBe(formatCommitDateWithTimeZone(baseCommit.authorDate));
  expect(
    factValue(different, 'Committed'),
    'Committed follows Committer when the timestamps differ and includes the time zone',
  ).toBe(formatCommitDateWithTimeZone(baseCommit.commitDate + 86_400));
  expect(labels(different)).not.toContain('Date');

  cleanup();
  const root = renderRow({ parents: [] }).container;
  expect(labels(root)).toStrictEqual(['Commit', 'Author', 'Committer', 'Date']);
  expect(parentButtons()).toHaveLength(0);

  cleanup();
  const tagged = renderRow({
    refs: [
      { kind: 'branch', name: 'main', current: true },
      ...Array.from({ length: 12 }, (_, index) => ({
        kind: 'tag' as const,
        name: `release-2026-12-${String(index + 1).padStart(2, '0')}`,
      })),
    ],
  }).container;
  expect(labels(tagged)).toStrictEqual(['Commit', 'References', 'Parents', 'Author', 'Committer', 'Date']);
  const referenceList = tagged.querySelector('[data-commit-ref-list]');
  expectTruthy(referenceList, 'expanded commit details list references after the full hash');
  const referenceChips = [...referenceList.querySelectorAll('[data-commit-ref]')];
  expect(referenceChips.map((chip) => chip.getAttribute('data-kind'))).toStrictEqual([
    'branch',
    ...Array.from({ length: 12 }, () => 'tag'),
  ]);
  expect(
    referenceChips.map((chip) => chip.querySelector('span')?.textContent ?? ''),
    'expanded reference labels keep their original order',
  ).toStrictEqual([
    'main',
    ...Array.from({ length: 12 }, (_, index) => `release-2026-12-${String(index + 1).padStart(2, '0')}`),
  ]);
  const measure = tagged.querySelector('[data-commit-ref-overflow-measure]');
  expectTruthy(measure);
  expect(measure.textContent, 'the summary reserves room for the widest overflow count').toBe('+13');
  expect(measure.getAttribute('aria-hidden')).toBe('true');
  expect(measure.classList.contains(commitRowStyles.commitRefOverflowMeasure)).toBe(true);

  cleanup();
  renderRow({}, { pendingParent: baseCommit.parents[0] });
  const pendingButtons = parentButtons();
  expect(pendingButtons[0].getAttribute('aria-busy'), 'the requested parent announces that it is loading').toBe('true');
  expect(pendingButtons[0].disabled, 'the requested parent cannot be clicked again while loading').toBe(true);
  expect(pendingButtons[1].getAttribute('aria-busy')).toBe(null);
  expect(pendingButtons[1].disabled).toBe(false);
  expect(screen.getByRole('status').textContent, 'the parent row shows the loading status').toBe('Loading commit…');

  cleanup();
  const onParentRetry = vi.fn();
  renderRow(
    {},
    {
      pendingParent: baseCommit.parents[0],
      parentError: 'Could not load more commits. Synthetic page failure',
      onParentRetry,
    },
  );
  const alert = screen.getByRole('alert');
  expect(alert.textContent).toContain('Could not load more commits. Synthetic page failure');
  expect(screen.queryByText('Loading commit…'), 'the error replaces the loading status').toBe(null);
  const retry = screen.getByRole('button', { name: 'Retry' });
  expect(retry.classList.contains(commitRowStyles.commitParentsRetry)).toBe(true);
  fireEvent.click(retry);
  expect(onParentRetry).toHaveBeenCalledTimes(1);

  cleanup();
  const clicked: string[] = [];
  renderRow({}, { onParentClick: (hash: string) => clicked.push(hash) });
  for (const button of parentButtons()) fireEvent.click(button);
  expect(clicked, 'each parent button passes its own hash to the jump handler').toStrictEqual(baseCommit.parents);
});

test('matching local and remote branches share one label in the summary and details', () => {
  const refs: Commit['refs'] = [
    { kind: 'branch', name: 'main', current: true },
    { kind: 'remote', name: 'origin/main' },
    { kind: 'remote', name: 'upstream/main' },
    { kind: 'remote', name: 'origin/other' },
    { kind: 'tag', name: 'v1.0' },
  ];

  const collapsed = renderRow({ refs }, { expanded: false }).container;
  const collapsedChips = [...collapsed.querySelectorAll('[data-commit-ref]')];
  expect(
    collapsedChips.map((chip) => chip.getAttribute('data-kind')),
    'the matching remotes no longer render as separate chips',
  ).toStrictEqual(['branch', 'remote', 'tag']);
  expect(collapsedChips[0].getAttribute('title')).toBe('main | origin | upstream');
  expect(elementsWithClass(collapsed, commitRowStyles.commitRefDivider)).toHaveLength(2);
  expect(collapsedChips[0].textContent).toContain(' | ');
  expect(collapsedChips[0].textContent).toContain('origin');
  expect(collapsedChips[0].textContent).toContain('upstream');
  expect(collapsedChips[1].textContent).toContain('origin/other');
  expect(collapsedChips.some((chip) => chip.textContent?.includes('origin/main'))).toBe(false);
  expect(collapsedChips.some((chip) => chip.textContent?.includes('upstream/main'))).toBe(false);

  cleanup();
  const expanded = renderRow({ refs }, { expanded: true }).container;
  const expandedChips = [...expanded.querySelectorAll('[data-commit-ref]')];
  expect(
    expandedChips.map((chip) => chip.getAttribute('data-kind')),
    'expanded details use the same grouped labels as the summary',
  ).toStrictEqual(['branch', 'remote', 'tag', 'branch', 'remote', 'tag']);
  expect(elementsWithClass(expanded, commitRowStyles.commitRefDivider)).toHaveLength(4);
});
