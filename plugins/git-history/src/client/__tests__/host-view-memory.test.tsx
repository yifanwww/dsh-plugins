/**
 * A fresh client module restores the workspace, loaded history and scroll
 * position that the Git History Host activation remembers, and writes later
 * navigation changes back to it.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { GitHistoryPanel } from '../git-history-panel.js';
import { en } from '../locales.js';
import { viewMemory } from '../view-memory.js';

const t = (key: string): string => en[key] ?? key;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('restores the remembered workspace and saves navigation changes for the Host', async () => {
  const commit = {
    hash: 'a'.repeat(40),
    parents: [],
    authorName: 'Ada',
    authorEmail: 'ada@example.com',
    authorDate: 1,
    committerName: 'Ada',
    committerEmail: 'ada@example.com',
    commitDate: 1,
    subject: 'Remembered commit subject',
    body: '',
    refs: [{ kind: 'branch', name: 'main', current: true }],
    current: true,
  };
  const settings = { initialLoadSize: 300, loadMoreSize: 300 };
  const workspace = { id: 'ws-1', title: 'Remembered Repository', path: 'C:\\repo', isGitRepo: true, root: 'C:/repo' };
  const page = {
    ok: true,
    workspace: { id: 'ws-1', title: 'Remembered Repository', path: 'C:\\repo' },
    root: 'C:/repo',
    settings,
    limit: 300,
    offset: 0,
    hasMore: false,
    total: 1,
    refs: { head: commit.hash, branches: [{ name: 'main', hash: commit.hash, current: true }], remotes: [], tags: [] },
    commits: [commit],
  };
  const storedView = {
    workspaceId: 'ws-1',
    history: { workspaceId: 'ws-1', commits: [commit], hasMore: false, total: 1, nextOffset: 1 },
    scrollTop: 120,
  };
  const saves: unknown[] = [];
  const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('dsh-plugin-git-history/view')) {
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { view: unknown };
        saves.push(body.view);
        return jsonResponse({ ok: true, view: body.view });
      }
      return jsonResponse({ ok: true, view: storedView });
    }
    if (url.includes('dsh-plugin-git-history/state')) {
      return jsonResponse({ ok: true, settings, workspaces: [workspace] });
    }
    if (url.includes('dsh-plugin-git-history/commits')) return jsonResponse(page);
    return jsonResponse({ ok: false, error: { code: 'invalid-request', message: `unexpected ${url}` } });
  });
  vi.stubGlobal('fetch', fetchMock);

  render(<GitHistoryPanel t={t} />);
  expect(await screen.findByText('Remembered commit subject')).toBeTruthy();
  expect(viewMemory.workspaceId).toBe('ws-1');
  expect(viewMemory.history?.commits.length).toBe(1);
  expect(viewMemory.scrollTop).toBe(120);

  const getViews = () =>
    fetchMock.mock.calls.filter(
      ([input, init]) =>
        String(input).includes('dsh-plugin-git-history/view') && (init as RequestInit | undefined)?.method !== 'POST',
    );
  expect(getViews()).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Switch workspace' }));
  expect(await screen.findByText('Welcome to Git History')).toBeTruthy();
  await waitFor(() => expect(saves).toContainEqual({ workspaceId: null, history: null, scrollTop: 0 }));
  expect(viewMemory.workspaceId).toBe(null);
  expect(viewMemory.history).toBe(null);
  expect(getViews(), 'local changes stop further hydration reads').toHaveLength(1);
});
