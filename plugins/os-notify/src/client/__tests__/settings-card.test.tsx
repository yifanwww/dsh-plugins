// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../constants.js';
import { en } from '../locales.js';
import { createSettingsCard } from '../settings-card.js';
import type {
  NotificationConfig,
  NotificationPermissionState,
  SettingsPatch,
  SettingsState,
  SettingsStore,
} from '../types.js';

const t = (key: string): string => en[key] ?? key;

function makeStore(
  overrides: Partial<SettingsState> = {},
  config: Partial<NotificationConfig> = {},
): { store: SettingsStore; save: ReturnType<typeof vi.fn<(patch: SettingsPatch) => Promise<void>>> } {
  let state: SettingsState = {
    status: 'ready',
    saving: false,
    config: { ...DEFAULT_CONFIG, ...config },
    error: '',
    ...overrides,
  };
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const save = vi.fn(async (patch: SettingsPatch) => {
    state = { ...state, config: { ...state.config, ...patch } };
    emit();
  });
  return {
    store: {
      getSnapshot: () => state,
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      load: vi.fn(async () => {}),
      save,
    },
    save,
  };
}

function installNotification(
  permission: NotificationPermissionState = 'granted',
  next: NotificationPermission = 'granted',
): {
  shown: Array<{ title: string; options?: NotificationOptions }>;
  requestPermission: ReturnType<typeof vi.fn<() => Promise<NotificationPermission>>>;
} {
  const shown: Array<{ title: string; options?: NotificationOptions }> = [];
  const requestPermission = vi.fn(async () => next);
  class StubNotification {
    static permission: NotificationPermission = permission === 'unsupported' ? 'denied' : permission;
    static requestPermission = requestPermission;

    constructor(title: string, options?: NotificationOptions) {
      shown.push({ title, options });
    }
  }
  vi.stubGlobal('Notification', StubNotification);
  return { shown, requestPermission };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('expands the card and saves a changed switch through the store', async () => {
  installNotification('granted');
  const { store, save } = makeStore();
  const Card = createSettingsCard(store, t);
  render(<Card />);

  const header = screen.getByRole('button', { name: 'OS Notifications' });
  expect(header.getAttribute('aria-expanded')).toBe('false');
  const body = document.getElementById(header.getAttribute('aria-controls') ?? '');
  expect(body).not.toBeNull();
  expect(body?.hidden).toBe(true);

  fireEvent.click(header);
  expect(header.getAttribute('aria-expanded')).toBe('true');
  expect(body?.hidden).toBe(false);
  expect(screen.getAllByRole('switch')).toHaveLength(5);

  const sound = screen.getByRole('switch', { name: 'Play the system sound' }) as HTMLInputElement;
  expect(sound.checked).toBe(true);
  fireEvent.click(sound);
  await waitFor(() => expect(save).toHaveBeenCalledWith({ sound: false }));
  await waitFor(() => expect(sound.checked).toBe(false));
});

test('renders the five notification toggles with their stored defaults', () => {
  installNotification('granted');
  const { store } = makeStore();
  const Card = createSettingsCard(store, t);
  render(<Card />);
  fireEvent.click(screen.getByRole('button', { name: 'OS Notifications' }));

  const switches = screen.getAllByRole('switch') as HTMLInputElement[];
  expect(switches.map((control) => [control.getAttribute('aria-label'), control.checked])).toStrictEqual([
    ['Enable Turn completion notifications', true],
    ['Waiting for you', true],
    ['Notify when window is focused', false],
    ['Include subagent Sessions', false],
    ['Play the system sound', true],
  ]);
});

test('requests permission and removes the prompt when the browser grants it', async () => {
  const { requestPermission } = installNotification('default', 'granted');
  const { store } = makeStore();
  const Card = createSettingsCard(store, t);
  render(<Card />);
  fireEvent.click(screen.getByRole('button', { name: 'OS Notifications' }));

  expect(screen.getByText('System notifications are not allowed yet.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Allow notifications' }));
  await waitFor(() => expect(requestPermission).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Allow notifications' })).toBeNull());
  expect(screen.queryByText('System notifications are not allowed yet.')).toBeNull();
});

test('sends a test notification with the saved sound preference', () => {
  const { shown } = installNotification('granted');
  const { store } = makeStore({}, { sound: true });
  const Card = createSettingsCard(store, t);
  render(<Card />);
  fireEvent.click(screen.getByRole('button', { name: 'OS Notifications' }));

  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(shown).toHaveLength(1);
  expect(shown[0]?.title).toBe('DeepSeek Harness');
  expect(shown[0]?.options).toMatchObject({
    body: 'System notifications are working.',
    silent: false,
  });
  expect(screen.getByRole('status').textContent).toBe('Test notification sent.');
});
