import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { en } from '../locales.js';
import { GitHistorySettingsForm } from '../settings-form.js';
import type { Settings } from '../types.js';

const t = (key: string): string => en[key] ?? key;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function installSettings(initial: Settings): {
  fetchMock: ReturnType<typeof vi.fn<(input: unknown, init?: RequestInit) => Promise<Response>>>;
  stored: () => Settings;
} {
  let stored = { ...initial };
  const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (init?.method === 'POST') {
      stored = (JSON.parse(String(init.body)) as { settings: Settings }).settings;
    }
    return jsonResponse({ ok: true, settings: stored });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, stored: () => stored };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('loads settings, saves an edited load size, and confirms the persisted value', async () => {
  const { fetchMock, stored } = installSettings({ initialLoadSize: 50, loadMoreSize: 30 });
  render(<GitHistorySettingsForm t={t} />);

  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const initialLoad = screen.getByLabelText('Initial load') as HTMLInputElement;
  expect(initialLoad.value).toBe('50');
  fireEvent.change(initialLoad, { target: { value: '80' } });
  fireEvent.blur(initialLoad);

  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const [, init] = fetchMock.mock.calls[1] ?? [];
  expect(init?.method).toBe('POST');
  expect(JSON.parse(String(init?.body))).toEqual({
    settings: { initialLoadSize: 80, loadMoreSize: 30 },
  });
  await waitFor(() => expect(stored()).toEqual({ initialLoadSize: 80, loadMoreSize: 30 }));
  const saved = await screen.findByRole('status', { name: 'Saved.' });
  expect(saved.querySelector('[data-icon="check"]')).not.toBeNull();
});

test('rejects an out-of-range load size without sending a save request', async () => {
  const { fetchMock } = installSettings({ initialLoadSize: 50, loadMoreSize: 30 });
  render(<GitHistorySettingsForm t={t} />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

  const loadMore = screen.getByLabelText('Load more') as HTMLInputElement;
  fireEvent.change(loadMore, { target: { value: '0' } });
  fireEvent.blur(loadMore);

  expect(loadMore.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('alert').textContent).toBe('Enter a whole number from 1 to 5000.');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('queues an edit made while another save is still in flight', async () => {
  let releaseFirstSave: (() => void) | undefined;
  const firstSave = new Promise<void>((resolve) => {
    releaseFirstSave = resolve;
  });
  const saved: Settings[] = [];
  const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') {
      return jsonResponse({ ok: true, settings: { initialLoadSize: 50, loadMoreSize: 30 } });
    }
    const settings = (JSON.parse(String(init.body)) as { settings: Settings }).settings;
    if (saved.length === 0) await firstSave;
    saved.push(settings);
    return jsonResponse({ ok: true, settings });
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<GitHistorySettingsForm t={t} />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

  const initialLoad = screen.getByLabelText('Initial load') as HTMLInputElement;
  const loadMore = screen.getByLabelText('Load more') as HTMLInputElement;
  fireEvent.change(initialLoad, { target: { value: '80' } });
  fireEvent.blur(initialLoad);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

  fireEvent.change(loadMore, { target: { value: '40' } });
  fireEvent.blur(loadMore);
  expect(initialLoad.value).toBe('80');
  expect(loadMore.value).toBe('40');

  releaseFirstSave?.();
  await waitFor(() => expect(saved).toHaveLength(2));
  expect(saved).toStrictEqual([
    { initialLoadSize: 80, loadMoreSize: 30 },
    { initialLoadSize: 80, loadMoreSize: 40 },
  ]);
  expect(initialLoad.value).toBe('80');
  expect(loadMore.value).toBe('40');
});
