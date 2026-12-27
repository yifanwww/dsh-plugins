import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../constants.js';
import { en } from '../locales.js';
import { createSettingsForm } from '../settings-form.js';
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

test('saves a changed switch through the store', async () => {
  installNotification('granted');
  const { store, save } = makeStore();
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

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
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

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
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

  expect(screen.getByText('System notifications are not allowed yet.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Allow notifications' }));
  await waitFor(() => expect(requestPermission).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Allow notifications' })).toBeNull());
  expect(screen.queryByText('System notifications are not allowed yet.')).toBeNull();
});

test('sends a test notification with the saved sound preference', () => {
  const { shown } = installNotification('granted');
  const { store } = makeStore({}, { sound: true });
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(shown).toHaveLength(1);
  expect(shown[0]?.title).toBe('DeepSeek Harness');
  expect(shown[0]?.options).toMatchObject({
    body: 'System notifications are working.',
    silent: false,
  });
  expect(screen.getByRole('status').textContent).toBe('Test notification sent.');
});

test('disables the permission action while the request is pending and recovers from a rejection', async () => {
  let rejectRequest: ((reason?: unknown) => void) | undefined;
  const pending = new Promise<NotificationPermission>((_resolve, reject) => {
    rejectRequest = reject;
  });
  vi.stubGlobal('Notification', {
    permission: 'default',
    requestPermission: vi.fn(() => pending),
  });
  const { store } = makeStore();
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

  const allow = screen.getByRole('button', { name: 'Allow notifications' }) as HTMLButtonElement;
  fireEvent.click(allow);
  expect(allow.disabled).toBe(true);

  await act(async () => {
    rejectRequest?.(new Error('permission prompt failed'));
  });
  expect(screen.getByRole('status').textContent).toBe('permission prompt failed');
  expect(allow.disabled).toBe(false);
});

test('refreshes the permission row when the browser permission changes while the page is open', () => {
  let permission: NotificationPermission = 'default';
  class MutableNotification {
    static get permission(): NotificationPermission {
      return permission;
    }
    static requestPermission = vi.fn(async () => permission);
  }
  vi.stubGlobal('Notification', MutableNotification);
  const { store } = makeStore();
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

  expect(screen.getByRole('button', { name: 'Allow notifications' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByRole('status').textContent).toBe('Allow system notifications first.');
  permission = 'granted';
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(screen.queryByRole('button', { name: 'Allow notifications' })).toBeNull();
  expect(screen.queryByText('System notifications are not allowed yet.')).toBeNull();
  expect(screen.queryByRole('status')).toBeNull();
});

test('re-reads the browser permission before sending a test notification', () => {
  const shown: Array<{ title: string; options?: NotificationOptions }> = [];
  let permission: NotificationPermission = 'default';
  class MutableNotification {
    static get permission(): NotificationPermission {
      return permission;
    }
    static requestPermission = vi.fn(async () => permission);

    constructor(title: string, options?: NotificationOptions) {
      shown.push({ title, options });
    }
  }
  vi.stubGlobal('Notification', MutableNotification);
  const { store } = makeStore();
  const SettingsForm = createSettingsForm(store, t);
  render(<SettingsForm />);

  expect(screen.getByText('System notifications are not allowed yet.')).toBeTruthy();
  permission = 'granted';
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(shown).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('Test notification sent.');
  expect(screen.queryByText('System notifications are not allowed yet.')).toBeNull();
});
