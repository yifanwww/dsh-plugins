#!/usr/bin/env node
/**
 * Build the deterministic histories the Git History demo renders.
 *
 * All four fixtures are synthetic, so previews and metrics stay comparable
 * between runs and the demo needs neither network access nor another checkout.
 * `branchy` exercises parallel lanes, merges, ref chips, and pagination;
 * `linear` is a plain single-lane history; `tags` puts more tags on one commit
 * than its summary can show; `wide` has twenty lanes at once to exercise the
 * rail cap and its fade.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decorateCommits } from '../lib/host/git.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const data = path.join(here, 'data');
const AUTHORS = ['Mia Chen', 'Nikhil Rao', 'Sofia Ionescu', 'Tomas Novak'];
const EMAILS = ['mia@example.test', 'nikhil@example.test', 'sofia@example.test', 'tomas@example.test'];
const BASE_TIME = 1_790_000_000;

const hashFor = (id) => createHash('sha1').update(`dsh-plugin-git-history-demo:${id}`).digest('hex');

function buildCommits(definitions) {
  const positions = new Map(definitions.map((definition, index) => [definition.id, index]));
  return definitions.map((definition, index) => {
    for (const parent of definition.parents) {
      const position = positions.get(parent);
      if (position === undefined || position <= index) {
        throw new Error(`${definition.id}: parent ${parent} must exist later in the list`);
      }
    }
    const authorIndex = index % AUTHORS.length;
    const hash = hashFor(definition.id);
    const date = BASE_TIME - index * 2400;
    return {
      hash,
      parents: definition.parents.map(hashFor),
      authorName: AUTHORS[authorIndex],
      authorEmail: EMAILS[authorIndex],
      authorDate: date,
      committerName: AUTHORS[authorIndex],
      committerEmail: EMAILS[authorIndex],
      commitDate: date,
      subject: definition.subject,
      body: definition.body ?? '',
      refs: [],
    };
  });
}

function fixture(id, title, commits, refs, { initialLoadSize, loadMoreSize }) {
  const pages = {};
  let offset = 0;
  let pageSize = initialLoadSize;
  do {
    const slice = commits.slice(offset, offset + pageSize);
    pages[String(offset)] = { commits: slice, hasMore: offset + slice.length < commits.length };
    offset += slice.length;
    pageSize = loadMoreSize;
    if (slice.length === 0) break;
  } while (offset < commits.length);

  const root = `demo/${id}`;
  return {
    workspace: { id: `demo-${id}`, title, path: root, isGitRepo: true, root },
    root,
    total: commits.length,
    settings: { initialLoadSize, loadMoreSize },
    refs,
    pages,
  };
}

const BRANCHY_DEFINITIONS = [
  { id: 'release-2-4', subject: 'Release 2.4.0: polish the settings page', parents: ['keyboard'] },
  { id: 'keyboard', subject: 'Improve keyboard navigation across dialogs', parents: ['merge-theme'] },
  {
    id: 'merge-theme',
    subject: 'Merge pull request #148 from feature/theme-palette',
    parents: ['contrast', 'palette-start'],
  },
  { id: 'contrast', subject: 'Refine token contrast for dark mode', parents: ['theme-docs'] },
  { id: 'theme-docs', subject: 'Document the theme variables', parents: ['bump-deps'] },
  { id: 'palette-start', subject: 'Add a muted color ramp to the palette', parents: ['palette-tune'] },
  { id: 'palette-tune', subject: 'Tune chart colors for both themes', parents: ['palette-tokens'] },
  { id: 'palette-tokens', subject: 'Add channel color tokens', parents: ['bump-deps'] },
  { id: 'bump-deps', subject: 'Bump dependencies', parents: ['merge-scroll'] },
  {
    id: 'merge-scroll',
    subject: 'Merge pull request #141 from fix/sidebar-scroll',
    parents: ['keep-scroll', 'clamp-scroll'],
  },
  { id: 'keep-scroll', subject: 'Keep scroll position when switching panes', parents: ['restore-focus'] },
  { id: 'restore-focus', subject: 'Restore sidebar focus after reload', parents: ['changelog'] },
  { id: 'clamp-scroll', subject: 'Clamp scroll offsets to content height', parents: ['changelog'] },
  { id: 'changelog', subject: 'Update changelog for the 2.4 line', parents: ['empty-state'] },
  { id: 'empty-state', subject: 'Add an empty state for stashes', parents: ['graph-toggle'] },
  { id: 'graph-toggle', subject: 'Expose the graph toggle in settings', parents: ['beta-2'] },
  { id: 'beta-2', subject: 'Prepare 2.4.0-beta.2', parents: ['split-pane'] },
  { id: 'split-pane', subject: 'Stabilize split-pane resizing', parents: ['triple-merge'] },
  {
    id: 'triple-merge',
    subject: 'Merge three maintenance branches',
    parents: ['lane-a-start', 'lane-b-start', 'lane-c-start'],
  },
  { id: 'lane-a-start', subject: 'Clean up stale refs on refresh', parents: ['lane-a-next'] },
  { id: 'lane-a-next', subject: 'Memoize the commit list rows', parents: ['after-triple'] },
  { id: 'lane-b-start', subject: 'Cache the refs panel height', parents: ['lane-b-next'] },
  { id: 'lane-b-next', subject: 'Reduce the bundle size of icons', parents: ['after-triple'] },
  { id: 'lane-c-start', subject: 'Fix tag ordering in the refs panel', parents: ['lane-c-next'] },
  { id: 'lane-c-next', subject: 'Add keyboard shortcuts for branches', parents: ['after-triple'] },
  { id: 'after-triple', subject: 'Update the development guide', parents: ['old-1'] },
  { id: 'old-1', subject: 'Shorten the welcome page copy', parents: ['old-2'] },
  { id: 'old-2', subject: 'Add a note about read-only history', parents: ['old-3'] },
  {
    id: 'old-3',
    subject: 'Document how the graph fills the space beside each compact commit row',
    parents: ['old-4'],
  },
  { id: 'old-4', subject: 'Polish the settings card spacing', parents: ['old-5'] },
  { id: 'old-5', subject: 'Handle repositories with no commits yet', parents: ['old-6'] },
  { id: 'old-6', subject: 'Localize the load-more messages', parents: ['old-7'] },
  { id: 'old-7', subject: 'Remember the last workspace for the session', parents: ['old-8'] },
  { id: 'old-8', subject: 'Validate stored settings on startup', parents: ['old-9'] },
  { id: 'old-9', subject: 'Skip symbolic remote HEAD refs', parents: ['old-10'] },
  { id: 'old-10', subject: 'Peel annotated tags to their commits', parents: ['old-11'] },
  { id: 'old-11', subject: 'Keep the list scrolled after expanding a row', parents: ['old-12'] },
  { id: 'old-12', subject: 'Initial commit', parents: [] },
];

const BRANCHY_REFS = {
  head: 'main',
  branches: [
    { name: 'main', hash: hashFor('release-2-4'), current: true },
    { name: 'feature/theme-palette', hash: hashFor('palette-start') },
    { name: 'fix/sidebar-scroll', hash: hashFor('keep-scroll') },
    { name: 'fix/scroll-clamp', hash: hashFor('clamp-scroll') },
    { name: 'maintenance/refs', hash: hashFor('lane-a-start') },
    { name: 'maintenance/bundle', hash: hashFor('lane-b-start') },
    { name: 'maintenance/tags', hash: hashFor('lane-c-start') },
  ],
  remotes: [
    { name: 'origin/main', hash: hashFor('release-2-4') },
    { name: 'origin/feature/theme-palette', hash: hashFor('palette-start') },
    { name: 'origin/fix/sidebar-scroll', hash: hashFor('keep-scroll') },
  ],
  tags: [
    { name: 'v2.4.0', hash: hashFor('release-2-4') },
    { name: 'v2.4.0-beta.2', hash: hashFor('beta-2') },
    { name: 'v2.4.0-beta.1', hash: hashFor('split-pane'), annotated: true },
  ],
};

const LINEAR_SUBJECTS = [
  'feat(git-history): draw the commit graph beside the history',
  'fix(git-history): keep graph vertices aligned when rows wrap',
  'docs(git-history): explain the read-only history view',
  'feat(git-history): put the main commit information on one line',
  'fix(git-history): skip symbolic remote HEAD refs',
  'feat(git-history): add the git history settings card',
  'fix(git-history): keep the graph lane beside expanded details',
  'docs(git-history): document the initial-load and load-more counts',
  'test(git-history): cover branch and merge lane layout',
  'feat(git-history): let Escape collapse the refs panel',
  'fix(git-history): restore the last workspace for the session',
  'chore(git-history): reuse the sidebar branch glyph as the icon',
  'feat(git-history): load older commits on demand',
  'fix(git-history): reject invalid offset parameters',
  'refactor(git-history): normalize commit pages in one place',
  'docs(git-history): note that Git History never fetches remotes',
];

function makeLinearFixture() {
  const count = 60;
  const definitions = Array.from({ length: count }, (_, index) => ({
    id: `linear-${index}`,
    subject: LINEAR_SUBJECTS[index % LINEAR_SUBJECTS.length],
    parents: index === count - 1 ? [] : [`linear-${index + 1}`],
  }));
  const commits = decorateCommits(buildCommits(definitions), LINEAR_REFS);
  return fixture('linear', 'linear-history', commits, LINEAR_REFS, { initialLoadSize: 24, loadMoreSize: 24 });
}

const LINEAR_REFS = {
  head: 'main',
  branches: [{ name: 'main', hash: hashFor('linear-0'), current: true }],
  remotes: [{ name: 'origin/main', hash: hashFor('linear-0') }],
  tags: [
    { name: 'v1.4.0', hash: hashFor('linear-6') },
    { name: 'v1.3.0', hash: hashFor('linear-22') },
    { name: 'v1.2.0', hash: hashFor('linear-42') },
  ],
};

function makeWideFixture() {
  // Twenty branch tips share one base. A merge with all twenty as parents
  // shows the rail wider than its cap; the oldest row then joins every lane.
  const branchCount = 20;
  const definitions = [
    {
      id: 'wide-merge',
      subject: 'Merge all twenty feature branches into main',
      parents: Array.from({ length: branchCount }, (_, index) => `wide-branch-${index + 1}`),
    },
  ];
  for (let index = 1; index <= branchCount; index += 1) {
    definitions.push({
      id: `wide-branch-${index}`,
      subject: `Finish feature branch number ${index}`,
      parents: ['wide-base'],
    });
  }
  definitions.push({ id: 'wide-base', subject: 'Initial commit', parents: [] });

  const refs = {
    head: 'main',
    branches: [
      { name: 'main', hash: hashFor('wide-merge'), current: true },
      ...Array.from({ length: branchCount }, (_, index) => ({
        name: `feature/long-branch-name-${index + 1}`,
        hash: hashFor(`wide-branch-${index + 1}`),
      })),
    ],
    remotes: [],
    tags: [],
  };
  const commits = decorateCommits(buildCommits(definitions), refs);
  return fixture('wide', 'wide-graph-fixture', commits, refs, { initialLoadSize: 300, loadMoreSize: 300 });
}

function makeTagsFixture() {
  const definitions = [
    { id: 'tags-top', subject: 'Start the next release cycle', parents: ['tags-release'] },
    { id: 'tags-release', subject: 'Release 2026.12.24', parents: ['tags-prepare'] },
    { id: 'tags-prepare', subject: 'Prepare release metadata', parents: ['tags-root'] },
    { id: 'tags-root', subject: 'Initial commit', parents: [] },
  ];
  const tagNames = [
    'release-2026.12.24',
    'release-2026.12.24-candidate.1',
    'release-2026.12.24-candidate.2',
    'release-2026.12.24-candidate.3',
    'release-2026.12.24-candidate.4',
    'release-2026.12.24-candidate.5',
    'release-2026.12.24-candidate.6',
    'release-2026.12.24-candidate.7',
    'release-2026.12.24-candidate.8',
    'release-2026.12.24-candidate.9',
    'release-2026.12.24-candidate.10',
    'release-2026.12.24-candidate.11',
    'release-2026.12.24-candidate.12',
    'release-2026.12.24-candidate.13',
    'release-2026.12.24-candidate.14',
    'release-2026.12.24-candidate.15',
    'release-2026.12.24-candidate.16',
    'v2026.12.24',
  ];
  const refs = {
    head: 'main',
    branches: [{ name: 'main', hash: hashFor('tags-top'), current: true }],
    remotes: [{ name: 'origin/main', hash: hashFor('tags-top') }],
    tags: tagNames.map((name) => ({ name, hash: hashFor('tags-release') })),
  };
  const commits = decorateCommits(buildCommits(definitions), refs);
  return fixture('tags', 'many-tags-history', commits, refs, { initialLoadSize: 300, loadMoreSize: 300 });
}

const fixtures = {
  branchy: fixture(
    'branchy',
    'branchy-history',
    decorateCommits(buildCommits(BRANCHY_DEFINITIONS), BRANCHY_REFS),
    BRANCHY_REFS,
    {
      initialLoadSize: 26,
      loadMoreSize: 12,
    },
  ),
  linear: makeLinearFixture(),
  tags: makeTagsFixture(),
  wide: makeWideFixture(),
};

mkdirSync(data, { recursive: true });
writeFileSync(path.join(data, 'fixtures.json'), JSON.stringify(fixtures));
for (const [name, value] of Object.entries(fixtures)) {
  const pages = Object.entries(value.pages).map(
    ([offset, page]) => `${offset}:${page.commits.length}${page.hasMore ? '+' : ''}`,
  );
  console.log(`${name}: ${pages.join(' ')} (${value.refs.branches.length} local branches)`);
}
