import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SessionSearchController } from '../search-controller.js';
import type { SessionSearchItem } from '../types.js';
import { createSearchHarness, scriptedSearchClient } from './fixtures.js';

function item(sessionId: string, overrides: Partial<SessionSearchItem> = {}): SessionSearchItem {
  return {
    sessionId,
    title: sessionId,
    field: 'response',
    snippet: `${sessionId} snippet`,
    highlights: [],
    ...overrides,
  };
}

async function flush(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe('SessionSearchController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('does not contact the Host for blank queries and debounces non-empty ones', async () => {
    const { client, calls } = scriptedSearchClient();
    const controller = new SessionSearchController({ client });
    controller.setQuery('  \0  ');
    await vi.advanceTimersByTimeAsync(500);
    expect(calls).toHaveLength(0);
    expect(controller.getSnapshot()).toMatchObject({ query: '', status: 'idle' });

    controller.setQuery('alpha');
    await vi.advanceTimersByTimeAsync(149);
    expect(calls).toHaveLength(0);
    expect(controller.getSnapshot()).toMatchObject({ query: 'alpha', status: 'loading' });
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.request).toEqual({ query: 'alpha', archived: 'exclude' });
  });

  test('streams ranked matches, deduplicates and settles on done metadata', async () => {
    const harness = createSearchHarness();
    const controller = new SessionSearchController({ client: harness.client });
    controller.setQuery('alpha');
    await vi.advanceTimersByTimeAsync(150);
    expect(harness.calls).toHaveLength(1);

    harness.calls[0]?.push({ type: 'matches', items: [item('one')] });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'loading',
      items: [item('one')],
    });

    harness.calls[0]?.push({
      type: 'matches',
      items: [item('one', { snippet: 'updated' }), item('two')],
    });
    await flush();
    expect(controller.getSnapshot().items).toEqual([item('one', { snippet: 'updated' }), item('two')]);

    harness.calls[0]?.push({
      type: 'done',
      available: true,
      complete: true,
      hasMore: true,
    });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      query: 'alpha',
      status: 'ready',
      hasMore: true,
      complete: true,
    });
  });

  test('aborts a superseded query and ignores its late frames', async () => {
    const harness = createSearchHarness();
    const controller = new SessionSearchController({ client: harness.client });
    controller.setQuery('first');
    await vi.advanceTimersByTimeAsync(150);
    const first = harness.calls[0];
    first?.push({ type: 'matches', items: [item('old')] });
    await flush();
    expect(controller.getSnapshot().items).toEqual([item('old')]);

    controller.setQuery('second');
    expect(first?.signal.aborted).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({
      query: 'second',
      status: 'loading',
      items: [],
    });
    first?.push({ type: 'matches', items: [item('stale')] });
    first?.push({ type: 'done', available: true, complete: true, hasMore: false });
    await flush();
    expect(controller.getSnapshot().items).toEqual([]);

    await vi.advanceTimersByTimeAsync(150);
    expect(harness.calls).toHaveLength(2);
    expect(harness.calls[1]?.request).toEqual({ query: 'second', archived: 'exclude' });
    harness.calls[1]?.push({ type: 'matches', items: [item('new')] });
    harness.calls[1]?.push({ type: 'done', available: true, complete: true, hasMore: false });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      query: 'second',
      status: 'ready',
      items: [item('new')],
    });
  });

  test('refreshes an incomplete index with continuation and merges without duplicates', async () => {
    const harness = createSearchHarness();
    const controller = new SessionSearchController({
      client: harness.client,
      retryMs: 100,
      retryMaxMs: 400,
    });
    controller.setQuery('index');
    await vi.advanceTimersByTimeAsync(150);
    harness.calls[0]?.push({ type: 'matches', items: [item('one')] });
    harness.calls[0]?.push({
      type: 'done',
      available: true,
      complete: false,
      hasMore: false,
      progress: { state: 'indexing' },
    });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'ready',
      complete: false,
      progress: { state: 'indexing' },
      items: [item('one')],
    });

    await vi.advanceTimersByTimeAsync(99);
    expect(harness.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(harness.calls).toHaveLength(2);
    expect(harness.calls[1]?.request).toEqual({
      query: 'index',
      archived: 'exclude',
      continuation: true,
    });
    harness.calls[1]?.push({
      type: 'matches',
      items: [item('two'), item('one', { snippet: 'refreshed' })],
    });
    await flush();
    expect(controller.getSnapshot().items).toEqual([item('one')]);
    harness.calls[1]?.push({ type: 'done', available: true, complete: true, hasMore: false });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'ready',
      complete: true,
      items: [item('one', { snippet: 'refreshed' }), item('two')],
    });
  });

  test('keeps partial Host matches on failure and reports fallback states', async () => {
    const harness = createSearchHarness();
    const controller = new SessionSearchController({ client: harness.client });
    controller.setQuery('partial');
    await vi.advanceTimersByTimeAsync(150);
    harness.calls[0]?.push({ type: 'matches', items: [item('kept')] });
    await flush();
    harness.calls[0]?.fail(new Error('network lost'));
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'error',
      items: [item('kept')],
      complete: true,
      hasMore: false,
    });

    const unavailable = scriptedSearchClient([[{ type: 'done', available: false, complete: true, hasMore: false }]]);
    const fallback = new SessionSearchController({ client: unavailable.client });
    fallback.setQuery('fallback');
    await vi.advanceTimersByTimeAsync(150);
    expect(fallback.getSnapshot()).toMatchObject({
      status: 'unavailable',
      items: [],
      complete: true,
    });
  });

  test('loads the next page and asks the Host for the unseen window', async () => {
    const harness = createSearchHarness();
    const controller = new SessionSearchController({ client: harness.client, pageSize: 2 });
    controller.setQuery('alpha');
    await vi.advanceTimersByTimeAsync(150);
    harness.calls[0]?.push({ type: 'matches', items: [item('one'), item('two')] });
    harness.calls[0]?.push({ type: 'done', available: true, complete: true, hasMore: true });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({ visibleLimit: 2, hasMore: true });

    controller.loadMore();
    expect(controller.getSnapshot()).toMatchObject({ visibleLimit: 4, status: 'loading' });
    expect(harness.calls).toHaveLength(2);
    expect(harness.calls[1]?.request).toEqual({
      query: 'alpha',
      archived: 'exclude',
      expanded: true,
      seen: ['one', 'two'],
      continuation: true,
    });
    harness.calls[1]?.push({ type: 'matches', items: [item('three')] });
    harness.calls[1]?.push({ type: 'done', available: true, complete: true, hasMore: false });
    await flush();
    expect(controller.getSnapshot()).toMatchObject({
      visibleLimit: 4,
      hasMore: false,
      status: 'ready',
      items: [item('one'), item('two'), item('three')],
    });
  });

  test('loads local rows without contacting the Host when every Host result is already loaded', async () => {
    const scripted = scriptedSearchClient([
      [
        { type: 'matches', items: [item('one'), item('two')] },
        { type: 'done', available: true, complete: true, hasMore: false },
      ],
    ]);
    const controller = new SessionSearchController({ client: scripted.client, pageSize: 2 });
    controller.setQuery('alpha');
    await vi.advanceTimersByTimeAsync(150);
    expect(scripted.calls).toHaveLength(1);
    controller.loadMore();
    expect(controller.getSnapshot().visibleLimit).toBe(4);
    expect(scripted.calls).toHaveLength(1);
  });

  test('dispose aborts the active stream and prevents later publication', async () => {
    const harness = createSearchHarness();
    const listener = vi.fn();
    const controller = new SessionSearchController({ client: harness.client });
    controller.subscribe(listener);
    controller.setQuery('alpha');
    await vi.advanceTimersByTimeAsync(150);
    expect(harness.calls[0]?.signal.aborted).toBe(false);
    controller.dispose();
    expect(harness.calls[0]?.signal.aborted).toBe(true);
    listener.mockClear();
    harness.calls[0]?.push({ type: 'matches', items: [item('late')] });
    await flush();
    expect(controller.getSnapshot().items).toEqual([]);
    expect(listener).not.toHaveBeenCalled();
  });
});
