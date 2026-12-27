import { afterEach, expect, test, vi } from 'vitest';

import { SETTINGS_PATH } from '../../shared/settings.js';
import { createSettingsStore } from '../settings.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('loads the saved theme from the settings route', async () => {
  const fetchMock = vi.fn(async () => jsonResponse({ ok: true, settings: { theme: 'neo' } }));
  vi.stubGlobal('fetch', fetchMock);
  const store = createSettingsStore();

  expect(store.getSnapshot()).toMatchObject({ status: 'loading', config: { theme: 'default' } });
  await store.load();

  expect(fetchMock).toHaveBeenCalledWith(SETTINGS_PATH, expect.objectContaining({ cache: 'no-store' }));
  expect(store.getSnapshot()).toMatchObject({
    status: 'ready',
    saving: false,
    config: { theme: 'neo' },
    error: '',
  });
});

test('applies a theme optimistically and keeps the settings the host returns', async () => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') return jsonResponse({ ok: true, settings: { theme: 'default' } });
    await pending;
    return jsonResponse({ ok: true, settings: { theme: 'redux-color' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  const store = createSettingsStore();
  await store.load();

  const saving = store.save({ theme: 'redux-color' });
  expect(store.getSnapshot()).toMatchObject({
    saving: true,
    config: { theme: 'redux-color' },
    error: '',
  });

  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
  expect(post?.[0]).toBe(SETTINGS_PATH);
  expect(JSON.parse(String(post?.[1]?.body))).toStrictEqual({ settings: { theme: 'redux-color' } });

  release?.();
  await saving;
  expect(store.getSnapshot()).toMatchObject({
    status: 'ready',
    saving: false,
    config: { theme: 'redux-color' },
    error: '',
  });
});

test('restores the previous theme when saving fails', async () => {
  const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') return jsonResponse({ ok: true, settings: { theme: 'classic' } });
    return jsonResponse(
      { ok: false, error: { code: 'invalid-settings', message: 'theme must be a supported Mermaid theme preset.' } },
      400,
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  const store = createSettingsStore();
  await store.load();

  await store.save({ theme: 'neo' });

  expect(store.getSnapshot()).toMatchObject({
    status: 'ready',
    saving: false,
    config: { theme: 'classic' },
    error: 'theme must be a supported Mermaid theme preset.',
  });
});

test('reports a load failure while keeping the default theme usable', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => jsonResponse({ ok: false, error: { code: 'internal', message: 'storage unavailable' } }, 500)),
  );
  const store = createSettingsStore();

  await store.load();

  expect(store.getSnapshot()).toMatchObject({
    status: 'error',
    saving: false,
    config: { theme: 'default' },
    error: 'storage unavailable',
  });
});

test('ignores a slow load that finishes after a save starts', async () => {
  let releaseLoad: (() => void) | undefined;
  const pendingLoad = new Promise<void>((resolve) => {
    releaseLoad = resolve;
  });
  const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') {
      await pendingLoad;
      return jsonResponse({ ok: true, settings: { theme: 'classic' } });
    }
    return jsonResponse({ ok: true, settings: { theme: 'neo' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  const store = createSettingsStore();

  const loading = store.load();
  const saving = store.save({ theme: 'neo' });
  releaseLoad?.();
  await Promise.all([loading, saving]);

  expect(store.getSnapshot()).toMatchObject({
    status: 'ready',
    saving: false,
    config: { theme: 'neo' },
    error: '',
  });
});
