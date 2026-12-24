/**
 * Expanded commit detail rendering: field order, full hashes, separate
 * committer details, and the single-date form when both timestamps match.
 *
 * The browser half is TSX, so this bundles the row with esbuild and renders it
 * with React's server renderer. That checks the markup without a running app.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../../../test-support/assertions.js';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatCommitDate } from '../format.js';
import { en } from '../locales.js';
import type { Commit } from '../types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, '..', '..', '..');
const repoRoot = path.resolve(pluginRoot, '..', '..');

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

type CommitRowComponent = (props: CommitRowProps) => ReactElement;

test('expanded commit details group fields and show full hashes', async (t) => {
  const tempRoot = path.join(repoRoot, '.tmp');
  await mkdir(tempRoot, { recursive: true });
  const dir = await mkdtemp(path.join(tempRoot, 'git-history-detail-'));
  t.onTestFinished(async () => {
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const result = await build({
    stdin: {
      contents: "export { CommitRow } from './src/client/commit-row.js';",
      resolveDir: pluginRoot,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/server'],
    logLevel: 'silent',
  });
  const output = result.outputFiles?.[0];
  expectTruthy(output, 'esbuild produced the commit row test bundle');
  const modulePath = path.join(dir, 'commit-row.mjs');
  await writeFile(modulePath, output.text);
  const { CommitRow } = (await import(pathToFileURL(modulePath).href)) as { CommitRow: CommitRowComponent };

  const render = (overrides: Partial<Commit> = {}, props: Partial<CommitRowProps> = {}) =>
    renderToStaticMarkup(
      createElement(CommitRow, {
        t: (key: string) => en[key] ?? key,
        index: 0,
        current: false,
        expanded: true,
        onToggle: () => {},
        onParentClick: () => {},
        commit: { ...baseCommit, ...overrides },
        ...props,
      }),
    );
  const labels = (markup: string): string[] => [...markup.matchAll(/<dt>(.*?)<\/dt>/g)].map((match) => match[1]);
  const parentButtons = (markup: string) => [
    ...markup.matchAll(/<button\b[^>]*class="dsh-plugin-git-history-commit-parent"[^>]*>([^<]*)<\/button>/g),
  ];

  const matchingDates = render();
  expect(labels(matchingDates)).toStrictEqual(['Commit', 'Parents', 'Author', 'Committer', 'Date']);
  expectTruthy(
    matchingDates.indexOf('Detailed commit body.') < matchingDates.indexOf('<dt>Commit</dt>'),
    'the body stays before the fact rows',
  );
  expect(matchingDates, 'Commit shows the full hash').toMatch(
    new RegExp(`<dd class="dsh-plugin-git-history-mono">${baseCommit.hash}</dd>`),
  );
  const parentButtonMatches = parentButtons(matchingDates);
  expect(
    parentButtonMatches.map((match) => match[1]),
    'Parents is second and shows every full parent hash as a button',
  ).toStrictEqual(baseCommit.parents);
  for (const [index, match] of parentButtonMatches.entries()) {
    const parent = baseCommit.parents[index];
    expect(match[0]).toMatch(/type="button"/);
    expect(match[0]).toMatch(new RegExp(`aria-label="Jump to parent commit ${parent}"`));
    expect(match[0]).not.toMatch(/aria-busy|disabled/);
  }
  expectTruthy(
    matchingDates.includes('<dd>Ada Lovelace &lt;ada@example.com&gt;</dd>'),
    'Author shows the name and email',
  );
  expectTruthy(
    matchingDates.includes('<dd>Grace Hopper &lt;grace@example.com&gt;</dd>'),
    'Committer uses the same name-and-email format',
  );
  expectTruthy(
    matchingDates.includes(`<dd>${formatCommitDate(baseCommit.authorDate)}</dd>`),
    'matching timestamps collapse into one Date row',
  );

  const differentDates = render({ commitDate: baseCommit.commitDate + 86_400 });
  expect(labels(differentDates)).toStrictEqual(['Commit', 'Parents', 'Author', 'Authored', 'Committer', 'Committed']);
  expectTruthy(
    differentDates.includes(`<dd>${formatCommitDate(baseCommit.authorDate)}</dd>`),
    'Authored follows Author when the timestamps differ',
  );
  expectTruthy(
    differentDates.includes(`<dd>${formatCommitDate(baseCommit.commitDate + 86_400)}</dd>`),
    'Committed follows Committer when the timestamps differ',
  );
  expect(differentDates.includes('<dt>Date</dt>')).toBe(false);

  const root = render({ parents: [] });
  expect(labels(root)).toStrictEqual(['Commit', 'Author', 'Committer', 'Date']);
  expect(parentButtons(root).length).toBe(0);

  const tagged = render({
    refs: [
      { kind: 'branch', name: 'main', current: true },
      ...Array.from({ length: 12 }, (_, index) => ({
        kind: 'tag' as const,
        name: `release-2026-12-${String(index + 1).padStart(2, '0')}`,
      })),
    ],
  });
  expect(labels(tagged)).toStrictEqual(['Commit', 'References', 'Parents', 'Author', 'Committer', 'Date']);
  const references = tagged.match(
    /<dt>References<\/dt><dd><span class="dsh-plugin-git-history-commit-ref-list">(.*?)<\/span><\/dd>/,
  )?.[1];
  expectTruthy(references, 'expanded commit details list references after the full hash');
  const referenceNames = [...references.matchAll(/data-kind="[^"]+"[^>]*>([^<]+)<\/span>/g)].map((match) => match[1]);
  expect(referenceNames).toStrictEqual([
    'main',
    ...Array.from({ length: 12 }, (_, index) => `release-2026-12-${String(index + 1).padStart(2, '0')}`),
  ]);
  expect(
    tagged,
    'the summary reserves space for the widest overflow count without relying on a browser measurement',
  ).toMatch(/commit-ref-overflow-measure"[^>]*aria-hidden="true">\+13<\/span>/);

  const pending = render({}, { pendingParent: baseCommit.parents[0] });
  const pendingButtons = parentButtons(pending);
  expect(pendingButtons[0][0], 'the requested parent announces that it is loading').toMatch(/aria-busy="true"/);
  expect(pendingButtons[0][0], 'the requested parent cannot be clicked again while loading').toMatch(/disabled=""/);
  expect(pendingButtons[1][0]).not.toMatch(/aria-busy|disabled/);
  expect(pending, 'the parent row shows the loading status').toMatch(/role="status">Loading commit…<\/span>/);

  const failed = render(
    {},
    {
      pendingParent: baseCommit.parents[0],
      parentError: 'Could not load more commits. Synthetic page failure',
      onParentRetry: () => {},
    },
  );
  expect(failed).toMatch(/role="alert">Could not load more commits\. Synthetic page failure <button/);
  expect(failed).toMatch(/class="dsh-plugin-git-history-commit-parents-retry"[^>]*>Retry<\/button>/);
  expect(failed, 'the error replaces the loading status').not.toMatch(/role="status">Loading commit…/);

  const clicked: string[] = [];
  const tree = CommitRow({
    t: (key: string) => en[key] ?? key,
    index: 0,
    current: false,
    expanded: true,
    onToggle: () => {},
    onParentClick: (hash: string) => clicked.push(hash),
    commit: baseCommit,
  });
  interface TraversedElement {
    type: unknown;
    props: {
      children?: unknown;
      className?: unknown;
      onClick?: () => void;
      [key: string]: unknown;
    };
  }
  const isTraversedElement = (value: unknown): value is TraversedElement =>
    typeof value === 'object' && value !== null && 'type' in value && 'props' in value;
  const elements: TraversedElement[] = [];
  const walk = (node: unknown): void => {
    if (node === null || node === undefined || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (!isTraversedElement(node)) return;
    if (typeof node.type === 'string') elements.push(node);
    walk(node.props.children);
  };
  walk(tree);
  const clickableParents = elements.filter(
    (element) => element.props.className === 'dsh-plugin-git-history-commit-parent',
  );
  expect(clickableParents.length).toBe(baseCommit.parents.length);
  for (const button of clickableParents) {
    const onClick = button.props.onClick;
    expectTruthy(onClick);
    onClick();
  }
  expect(clicked, 'each parent button passes its own hash to the jump handler').toStrictEqual(baseCommit.parents);
});
