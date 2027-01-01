import { describe, expect, test } from 'vitest';
import {
  buildSessionIndex,
  deriveSearchResults,
  matchSessionMetadata,
  normalizeSearchQuery,
  sanitizeSearchQuery,
  workspaceLabelFromPath,
} from '../session-search.js';
import { makeSessionList, makeWorkspaceSnapshot } from './fixtures.js';

describe('query normalization', () => {
  test('removes NULs, trims and keeps at most 500 UTF-16 code units', () => {
    expect(sanitizeSearchQuery('a\0b')).toBe('ab');
    expect(normalizeSearchQuery('  session  ')).toBe('session');
    expect(sanitizeSearchQuery('x'.repeat(600))).toHaveLength(500);
  });

  test('does not split a surrogate pair at the 500-unit boundary', () => {
    const boundary = `${'a'.repeat(498)}😀`;
    expect(boundary).toHaveLength(500);
    expect(sanitizeSearchQuery(boundary)).toBe(boundary);

    const split = `${'a'.repeat(499)}😀`;
    const result = sanitizeSearchQuery(split);
    expect(result).toBe('a'.repeat(499));
    expect(result).not.toContain('\ud83d');
  });
});

describe('local metadata index', () => {
  test('orders newest first, labels workspaces and excludes blank, archived, subagent and side sessions', () => {
    const list = makeSessionList([
      { id: 'blank', title: 'New session', blank: true, updatedAt: 10 },
      { id: 'archived', title: 'Archived', updatedAt: 9 },
      { id: 'subagent', title: 'Subagent', origin: 'subagent', updatedAt: 8 },
      { id: 'side', title: 'Side', origin: 'side', updatedAt: 7 },
      { id: 'older', title: 'Older', cwd: 'C:\\repo\\fallback', updatedAt: 1 },
      { id: 'tie-b', title: 'Tie B', updatedAt: 5 },
      { id: 'tie-a', title: 'Tie A', updatedAt: 5 },
    ]);
    const workspaces = makeWorkspaceSnapshot(
      [
        {
          workspaceId: 'first',
          title: 'Alpha project',
          sessionIds: ['older', 'tie-b'],
        },
        {
          workspaceId: 'second',
          title: 'Later membership',
          sessionIds: ['older'],
        },
      ],
      ['archived'],
    );
    const index = buildSessionIndex(list, workspaces);
    expect(index.entries.map((entry) => entry.id)).toEqual(['tie-a', 'tie-b', 'older']);
    expect(index.byId.get('older')).toEqual({
      id: 'older',
      title: 'Older',
      workspace: 'Alpha project',
    });
    expect(index.byId.has('blank')).toBe(false);
    expect(index.byId.has('archived')).toBe(false);
    expect(workspaceLabelFromPath('/home/me/project/')).toBe('project');
  });

  test('uses the cwd basename when a session belongs to no workspace', () => {
    const list = makeSessionList([{ id: 'loose', title: 'Loose', cwd: '/home/me/demo' }]);
    const index = buildSessionIndex(list, makeWorkspaceSnapshot());
    expect(index.byId.get('loose')?.workspace).toBe('demo');
  });

  test('localizes the automatic first-use workspace title', () => {
    const list = makeSessionList([{ id: 'first', title: 'First' }]);
    const workspaces = makeWorkspaceSnapshot([
      { workspaceId: 'default', title: 'default-workspace', sessionIds: ['first'] },
    ]);
    const index = buildSessionIndex(list, workspaces, '默认工作区');
    expect(index.byId.get('first')?.workspace).toBe('默认工作区');
  });
});

describe('metadata matching and ranking', () => {
  const list = makeSessionList([
    { id: 'phrase', title: 'Alpha guide', updatedAt: 1 },
    { id: 'words', title: 'Guide for alpha', updatedAt: 5 },
    { id: 'partial', title: 'Alphabet notes', updatedAt: 4 },
    { id: 'fuzzy', title: 'A long path has answers', updatedAt: 3 },
    { id: 'workspace', title: 'Unrelated title', updatedAt: 2 },
    { id: 'xalpha123', title: 'Unrelated title', updatedAt: 6 },
  ]);
  const workspaces = makeWorkspaceSnapshot([{ workspaceId: 'w1', title: 'Alpha Lab', sessionIds: ['workspace'] }]);
  const index = buildSessionIndex(list, workspaces);

  test('separates literal, partial and fuzzy metadata hits', () => {
    const matches = matchSessionMetadata(index, 'alpha');
    expect(matches?.literal.map((entry) => entry.id)).toEqual(['workspace', 'phrase', 'words']);
    expect(matches?.partial.map((entry) => entry.id)).toEqual(['partial', 'xalpha123']);
    expect(matches?.fuzzy.map((entry) => entry.id)).toEqual(['fuzzy']);
  });

  test('prefers an in-order phrase over a newer whole-word match', () => {
    const matches = matchSessionMetadata(index, 'alpha guide');
    expect(matches?.literal[0]?.id).toBe('phrase');
    expect(matches?.literal.map((entry) => entry.id)).toContain('words');
  });

  test('matches IDs, case, width and diacritics', () => {
    const unicode = buildSessionIndex(
      makeSessionList([
        { id: 'cafe', title: 'Café notes', updatedAt: 2 },
        { id: 'width', title: 'Ａｌｐｈａ width', updatedAt: 1 },
        { id: 'match-by-id', title: 'Other', updatedAt: 0 },
      ]),
      makeWorkspaceSnapshot(),
    );
    expect(matchSessionMetadata(unicode, 'cafe')?.literal.map((entry) => entry.id)).toEqual(['cafe']);
    expect(matchSessionMetadata(unicode, 'alpha')?.literal.map((entry) => entry.id)).toEqual(['width']);
    expect(matchSessionMetadata(unicode, 'match-by')?.literal.map((entry) => entry.id)).toEqual(['match-by-id']);
    expect(matchSessionMetadata(unicode, '   ')).toBeUndefined();
  });

  test('matches single-character CJK terms and requires every term', () => {
    const cjk = buildSessionIndex(makeSessionList([{ id: 'cjk', title: '测试会话' }]), makeWorkspaceSnapshot());
    expect(matchSessionMetadata(cjk, '测')?.partial.map((entry) => entry.id)).toEqual(['cjk']);
    expect(matchSessionMetadata(cjk, '测试 不存在')).toMatchObject({
      literal: [],
      partial: [],
      fuzzy: [],
    });
  });
});

describe('result merging', () => {
  test('keeps literal, Host, partial and fuzzy order while deduplicating by session', () => {
    const list = makeSessionList([
      { id: 'literal', title: 'Alpha guide', updatedAt: 1 },
      { id: 'partial', title: 'Alphabet notes', updatedAt: 2 },
      { id: 'fuzzy', title: 'A long path has answers', updatedAt: 3 },
      { id: 'host-only', title: '', updatedAt: 4 },
      { id: 'blank', title: 'Alpha blank', blank: true },
      { id: 'archived', title: 'Alpha archived', updatedAt: 5 },
    ]);
    const workspaces = makeWorkspaceSnapshot([{ workspaceId: 'w', title: 'Work', sessionIds: list.ids }], ['archived']);
    const index = buildSessionIndex(list, workspaces);
    const local = matchSessionMetadata(index, 'alpha');
    const results = deriveSearchResults(
      local,
      {
        items: [
          {
            sessionId: 'fuzzy',
            title: 'Host title',
            field: 'response',
            snippet: 'alpha body',
            highlights: [{ start: 0, end: 5 }],
          },
          {
            sessionId: 'host-only',
            title: 'Host title',
            field: 'prompt',
            snippet: 'Alpha prompt',
            highlights: [{ start: 0, end: 5 }],
          },
          { sessionId: 'fuzzy', field: 'thinking', snippet: 'duplicate', highlights: [] },
          { sessionId: 'archived', field: 'response', snippet: 'hidden', highlights: [] },
          { sessionId: 'unknown', field: 'response', snippet: 'not in list', highlights: [] },
          { sessionId: 'literal', field: 'tool-call', snippet: 'alpha call', highlights: [{ start: 0, end: 5 }] },
        ],
        hasMore: true,
      },
      8,
    );
    expect(results.items.map((item) => item.id)).toEqual(['literal', 'fuzzy', 'host-only', 'partial']);
    expect(results.hasMore).toBe(true);
    expect(results.items[0]).toMatchObject({ field: 'tool-call', snippet: 'alpha call' });
    expect(results.items[1]).toMatchObject({
      title: 'A long path has answers',
      field: 'response',
      snippet: 'alpha body',
    });
    expect(results.items[2]).toMatchObject({ title: 'Host title', field: 'prompt' });
  });

  test('reports overflow when local rows exceed the page limit', () => {
    const list = makeSessionList(
      Array.from({ length: 5 }, (_, index) => ({
        id: `s${index}`,
        title: `Alpha ${index}`,
        updatedAt: 10 - index,
      })),
    );
    const index = buildSessionIndex(list, makeWorkspaceSnapshot());
    const local = matchSessionMetadata(index, 'alpha');
    const first = deriveSearchResults(local, { items: [], hasMore: false }, 2);
    expect(first.items.map((item) => item.id)).toEqual(['s0', 's1']);
    expect(first.hasMore).toBe(true);
    const rest = deriveSearchResults(local, { items: [], hasMore: false }, 8);
    expect(rest.items).toHaveLength(5);
    expect(rest.hasMore).toBe(false);
  });
});
