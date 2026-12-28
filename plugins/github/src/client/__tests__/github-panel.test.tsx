import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { GitHubPanel } from '../github-panel.js';
import { en } from '../locales.js';
import type { DetailData, ItemSummary, Translate } from '../types.js';
import { forgetRepository, rememberRepository } from '../view-memory.js';

const t: Translate = (key) => en[key] ?? key;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function summary(kind: ItemSummary['kind'], number: number, title: string): ItemSummary {
  return {
    key: `octo/demo#${number}`,
    repo: 'octo/demo',
    number,
    kind,
    state: 'open',
    draft: false,
    title,
    author: 'author',
    labels: [],
    assignees: [],
    comments: 0,
    updatedAt: '2026-01-02T00:00:00Z',
    createdAt: '2026-01-01T00:00:00Z',
    url: `https://github.com/octo/demo/${kind === 'pull' ? 'pull' : 'issues'}/${number}`,
  };
}

function installPanel(): ReturnType<typeof vi.fn<(input: unknown, init?: RequestInit) => Promise<Response>>> {
  const issue = summary('issue', 1, 'Fix the crash');
  const pull = summary('pull', 2, 'Add the feature');
  const detail: DetailData = {
    issue: { ...issue, closedAt: null, body: 'Body text', bodyHtml: '<p>Body text</p>' },
    pull: null,
    comments: [],
    commentsTotal: 0,
    commentsLoaded: true,
    commentsTruncated: false,
    warnings: [],
  };
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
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
        items: [issue, pull],
        errors: [],
        warnings: [],
        truncated: false,
        fetchedAt: '2026-01-02T00:00:00Z',
      });
    }
    if (url.includes('dsh-plugin-github/detail')) return jsonResponse({ ok: true, ...detail });
    return jsonResponse({ ok: false, error: { code: 'internal', message: `unexpected ${url}` } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  forgetRepository();
});

test('shows Issues and Pull requests as separate views without Needs me or a type filter', async () => {
  rememberRepository('octo/demo');
  const fetchMock = installPanel();
  render(<GitHubPanel t={t} />);

  expect(await screen.findByText('Fix the crash')).toBeTruthy();
  expect(screen.queryByText('Add the feature')).toBeNull();
  expect(screen.queryByRole('button', { name: /Needs me/ })).toBeNull();
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Issues' }).getAttribute('aria-pressed')).toBe('true');

  fireEvent.click(screen.getByRole('button', { name: 'Pull requests' }));
  expect(await screen.findByText('Add the feature')).toBeTruthy();
  expect(screen.queryByText('Fix the crash')).toBeNull();
  expect(screen.getByRole('button', { name: 'Pull requests' }).getAttribute('aria-pressed')).toBe('true');
  const itemRequests = fetchMock.mock.calls.filter(([input]) => String(input).includes('dsh-plugin-github/items'));
  expect(itemRequests).toHaveLength(1);
});

test('switching views closes the open item detail', async () => {
  rememberRepository('octo/demo');
  installPanel();
  render(<GitHubPanel t={t} />);

  fireEvent.click(await screen.findByRole('button', { name: /Fix the crash/ }));
  expect(await screen.findByRole('heading', { name: 'Fix the crash' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Pull requests' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Fix the crash' })).toBeNull());
  expect(screen.getByText('Select an issue or pull request to read it.')).toBeTruthy();
});
