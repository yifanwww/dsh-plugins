import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CommandPaletteOverlay } from '../CommandPaletteOverlay.js';
import type { CommandPaletteOverlayProps } from '../CommandPaletteOverlay.js';
import { en } from '../messages.js';
import type { PaletteTranslate } from '../messages.js';
import { PaletteController } from '../palette-controller.js';
import type { SessionListState, WorkspaceSnapshot } from '../types.js';
import { createSearchHarness, makeSessionList, makeWorkspaceSnapshot, scriptedSearchClient } from './fixtures.js';

const t: PaletteTranslate = (key, params = {}) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));

let palette: PaletteController;
let openSession: ReturnType<typeof vi.fn<(sessionId: string) => void>>;

function props(
  sessions: CommandPaletteOverlayProps['sessions'],
  sessionList: SessionListState,
  workspaceSnapshot: WorkspaceSnapshot,
): CommandPaletteOverlayProps {
  return {
    palette,
    sessions,
    openSession,
    useSessions: (selector) => selector(sessionList),
    useWorkspaces: (selector) => selector(workspaceSnapshot),
    t,
  };
}

function fixtureData(): {
  readonly sessionList: SessionListState;
  readonly workspaceSnapshot: WorkspaceSnapshot;
} {
  const sessionList = makeSessionList([
    { id: 'literal', title: 'Alpha guide', updatedAt: 6 },
    { id: 'host-only', title: '', updatedAt: 5 },
    { id: 'partial', title: 'Alphabet soup', updatedAt: 4 },
    { id: 'fuzzy', title: 'A long path has answers', updatedAt: 3 },
    { id: 'blank', title: 'Alpha blank', blank: true, updatedAt: 2 },
    { id: 'archived', title: 'Alpha archived', updatedAt: 1 },
  ]);
  const workspaceSnapshot = makeWorkspaceSnapshot(
    [{ workspaceId: 'ws', title: 'Work', sessionIds: sessionList.ids }],
    ['archived'],
  );
  return { sessionList, workspaceSnapshot };
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  palette = new PaletteController();
  openSession = vi.fn<(sessionId: string) => void>();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('command palette overlay', () => {
  test('opens focused without searching, closes on Escape and restores focus', () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    expect(document.activeElement).toBe(input);
    expect(screen.getByText(en.emptyHint)).toBeTruthy();
    expect(harness.calls).toHaveLength(0);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(palette.getSnapshot().open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  test('closes when the backdrop is pressed', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    fireEvent.click(document.querySelector('[data-test-modal-mask]') as HTMLElement);
    expect(palette.getSnapshot().open).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('combines immediate metadata matches with streamed Host hits and opens with Enter', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const close = vi.spyOn(palette, 'close');
    openSession.mockImplementation(() => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });

    fireEvent.change(input, { target: { value: 'alpha' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      expect.stringContaining('Alpha guideWork'),
      expect.stringContaining('Alphabet soupWork'),
      expect.stringContaining('A long path has answersWork'),
    ]);
    expect(harness.calls).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('Searching sessions');
    expect(screen.getByRole('status').querySelector('[data-icon="loading"]')).toBeNull();

    await advance(150);
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0]?.request).toEqual({ query: 'alpha', archived: 'exclude' });
    harness.calls[0]?.push({
      type: 'matches',
      items: [
        {
          sessionId: 'fuzzy',
          field: 'response',
          snippet: 'alpha response',
          highlights: [{ start: 0, end: 5 }],
        },
        {
          sessionId: 'host-only',
          title: 'Host title for ordinary',
          field: 'prompt',
          snippet: 'Alpha prompt',
          highlights: [{ start: 0, end: 5 }],
        },
        {
          sessionId: 'archived',
          field: 'response',
          snippet: 'archived',
          highlights: [],
        },
      ],
    });
    await flush();
    harness.calls[0]?.push({
      type: 'done',
      available: true,
      complete: true,
      hasMore: false,
    });
    await flush();

    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('Alpha guide'),
      expect.stringContaining('A long path has answersWork·alpha response'),
      expect.stringContaining('Host title for ordinaryWork·Alpha prompt'),
      expect.stringContaining('Alphabet soupWork'),
    ]);
    expect(options[0]?.querySelector('mark')?.textContent).toBe('Alpha');
    expect(options[1]?.querySelector('mark')?.textContent).toBe('alpha');
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');
    expect(close).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(close).toHaveBeenCalledTimes(1);
    expect(openSession).toHaveBeenCalledWith('fuzzy');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('shows a Show more row that keyboard navigation can activate', async () => {
    const sessionList = makeSessionList(
      Array.from({ length: 10 }, (_, index) => ({
        id: `s${index}`,
        title: `Alpha ${index}`,
        updatedAt: 20 - index,
      })),
    );
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, makeWorkspaceSnapshot())} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    fireEvent.change(input, { target: { value: 'alpha' } });
    expect(screen.getAllByRole('option')).toHaveLength(9);
    expect(screen.getByRole('option', { name: 'Show more' })).toBeTruthy();
    expect(harness.calls).toHaveLength(0);

    fireEvent.keyDown(input, { key: 'End' });
    expect(screen.getByRole('option', { name: 'Show more' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getAllByRole('option')).toHaveLength(10);
    expect(screen.queryByRole('option', { name: 'Show more' })).toBeNull();
    expect(document.activeElement).toBe(input);
  });

  test('keeps metadata matches and explains unavailable, indexing and error states', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const unavailable = scriptedSearchClient([[{ type: 'done', available: false, complete: true, hasMore: false }]]);
    palette.open();
    const view = render(<CommandPaletteOverlay {...props(unavailable.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(150);
    expect(screen.getByRole('status').textContent).toContain('Message search is unavailable');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();

    const indexing = scriptedSearchClient([
      [{ type: 'done', available: true, complete: false, hasMore: false, progress: { state: 'indexing' } }],
    ]);
    view.rerender(<CommandPaletteOverlay {...props(indexing.client, sessionList, workspaceSnapshot)} />);
    fireEvent.change(input, { target: { value: 'beta' } });
    await advance(150);
    expect(screen.getByRole('status').textContent).toContain('still being indexed');

    const harness = createSearchHarness();
    view.rerender(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(150);
    harness.calls[0]?.push({
      type: 'matches',
      items: [
        {
          sessionId: 'fuzzy',
          field: 'response',
          snippet: 'alpha body',
          highlights: [{ start: 0, end: 5 }],
        },
      ],
    });
    await flush();
    harness.calls[0]?.fail(new Error('Host unavailable'));
    await flush();
    expect(screen.getByRole('status').textContent).toContain('Message search failed');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /alpha body/ })).toBeTruthy();
  });

  test('ignores IME composition keys and starts searching after composition ends', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });

    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(300);
    expect(harness.calls).toHaveLength(0);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(openSession).not.toHaveBeenCalled();

    fireEvent.compositionEnd(input, { data: 'alpha' });
    await advance(150);
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0]?.request.query).toBe('alpha');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();
  });
});
