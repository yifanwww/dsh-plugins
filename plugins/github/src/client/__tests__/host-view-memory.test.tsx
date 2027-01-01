/**
 * A fresh client module opens the repository the GitHub Host activation
 * remembers and writes a later switch back to the welcome page.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { GitHubPanel } from '../github-panel.js';
import { en } from '../locales.js';
import type { ItemSummary, Translate } from '../types.js';
import { viewMemory } from '../view-memory.js';

const t: Translate = (key) => en[key] ?? key;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

const issue: ItemSummary = {
  key: 'octo/demo#1',
  repo: 'octo/demo',
  number: 1,
  kind: 'issue',
  state: 'open',
  draft: false,
  title: 'Remembered issue',
  author: 'author',
  labels: [],
  assignees: [],
  comments: 0,
  updatedAt: '2026-01-02T00:00:00Z',
  createdAt: '2026-01-01T00:00:00Z',
  url: 'https://github.com/octo/demo/issues/1',
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('opens the remembered repository and saves the welcome page to the Host', async () => {
  const saves: unknown[] = [];
  const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('dsh-plugin-github/view')) {
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { view: unknown };
        saves.push(body.view);
        return jsonResponse({ ok: true, view: body.view });
      }
      return jsonResponse({ ok: true, view: { repository: 'octo/demo', home: false } });
    }
    if (url.includes('dsh-plugin-github/state')) {
      return jsonResponse({
        ok: true,
        configured: true,
        repositories: ['octo/demo'],
        gh: { status: 'ready', message: null, signIn: null },
      });
    }
    if (url.includes('dsh-plugin-github/items')) {
      return jsonResponse({
        ok: true,
        items: [issue],
        errors: [],
        warnings: [],
        truncated: false,
        fetchedAt: '2026-01-02T00:00:00Z',
      });
    }
    return jsonResponse({ ok: false, error: { code: 'invalid-request', message: `unexpected ${url}` } });
  });
  vi.stubGlobal('fetch', fetchMock);

  render(<GitHubPanel t={t} />);
  expect(await screen.findByText('Remembered issue')).toBeTruthy();
  expect(viewMemory.repository).toBe('octo/demo');
  expect(viewMemory.home).toBe(false);
  const getViews = () =>
    fetchMock.mock.calls.filter(
      ([input, init]) =>
        String(input).includes('dsh-plugin-github/view') && (init as RequestInit | undefined)?.method !== 'POST',
    );
  expect(getViews()).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Switch repository' }));
  expect(await screen.findByText('Your repositories')).toBeTruthy();
  await waitFor(() => expect(saves).toContainEqual({ repository: 'octo/demo', home: true }));
  expect(viewMemory.home).toBe(true);
  expect(getViews(), 'the panel does not re-read Host memory after a local change').toHaveLength(1);
});
