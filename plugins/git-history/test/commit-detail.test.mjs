/**
 * Expanded commit detail rendering: field order, full hashes, separate
 * committer details, and the single-date form when both timestamps match.
 *
 * The browser half is TSX, so this bundles the row with esbuild and renders it
 * with React's server renderer. That checks the markup without a running app.
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatCommitDate } from '../src/format.ts';
import { en } from '../src/locales.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, '..');
const repoRoot = path.resolve(pluginRoot, '..', '..');

const baseCommit = {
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

test('expanded commit details group fields and show full hashes', async (t) => {
  const tempRoot = path.join(repoRoot, '.tmp');
  await mkdir(tempRoot, { recursive: true });
  const dir = await mkdtemp(path.join(tempRoot, 'git-history-detail-'));
  t.after(async () => {
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  const result = await build({
    stdin: {
      contents: "export { CommitRow } from './src/commit-row.tsx';",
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
  assert.ok(output, 'esbuild produced the commit row test bundle');
  const modulePath = path.join(dir, 'commit-row.mjs');
  await writeFile(modulePath, output.text);
  const { CommitRow } = await import(pathToFileURL(modulePath).href);

  const render = (overrides = {}) =>
    renderToStaticMarkup(
      createElement(CommitRow, {
        t: (key) => en[key] ?? key,
        index: 0,
        current: false,
        expanded: true,
        onToggle: () => {},
        commit: { ...baseCommit, ...overrides },
      }),
    );
  const labels = (markup) => [...markup.matchAll(/<dt>(.*?)<\/dt>/g)].map((match) => match[1]);

  const matchingDates = render();
  assert.deepEqual(labels(matchingDates), ['Commit', 'Parents', 'Author', 'Committer', 'Date']);
  assert.ok(
    matchingDates.indexOf('Detailed commit body.') < matchingDates.indexOf('<dt>Commit</dt>'),
    'the body stays before the fact rows',
  );
  assert.match(
    matchingDates,
    new RegExp(`<dd class="dsh-plugin-git-history-mono">${baseCommit.hash}</dd>`),
    'Commit shows the full hash',
  );
  assert.match(
    matchingDates,
    new RegExp(`<dd class="dsh-plugin-git-history-mono">${baseCommit.parents.join(' ')}</dd>`),
    'Parents is second and shows every full parent hash',
  );
  assert.ok(matchingDates.includes('<dd>Ada Lovelace &lt;ada@example.com&gt;</dd>'), 'Author shows the name and email');
  assert.ok(
    matchingDates.includes('<dd>Grace Hopper &lt;grace@example.com&gt;</dd>'),
    'Committer uses the same name-and-email format',
  );
  assert.ok(
    matchingDates.includes(`<dd>${formatCommitDate(baseCommit.authorDate)}</dd>`),
    'matching timestamps collapse into one Date row',
  );

  const differentDates = render({ commitDate: baseCommit.commitDate + 86_400 });
  assert.deepEqual(labels(differentDates), ['Commit', 'Parents', 'Author', 'Authored', 'Committer', 'Committed']);
  assert.ok(
    differentDates.includes(`<dd>${formatCommitDate(baseCommit.authorDate)}</dd>`),
    'Authored follows Author when the timestamps differ',
  );
  assert.ok(
    differentDates.includes(`<dd>${formatCommitDate(baseCommit.commitDate + 86_400)}</dd>`),
    'Committed follows Committer when the timestamps differ',
  );
  assert.equal(differentDates.includes('<dt>Date</dt>'), false);

  const root = render({ parents: [] });
  assert.deepEqual(labels(root), ['Commit', 'Author', 'Committer', 'Date']);
});
