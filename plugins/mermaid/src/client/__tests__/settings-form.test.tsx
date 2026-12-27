import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { DEFAULT_SETTINGS, type MermaidSettings } from '../../shared/settings.js';
import { en } from '../messages.js';
import { MermaidSettingsForm, createSettingsForm } from '../settings-form.js';
import type { SettingsState, SettingsStore } from '../settings.js';

const t = (key: keyof typeof en): string => en[key];

function makeStore(
  overrides: Partial<SettingsState> = {},
  config: MermaidSettings = DEFAULT_SETTINGS,
): {
  store: SettingsStore;
  save: ReturnType<typeof vi.fn<(patch: Partial<MermaidSettings>) => Promise<void>>>;
  load: ReturnType<typeof vi.fn<() => Promise<void>>>;
} {
  let state: SettingsState = {
    status: 'ready',
    saving: false,
    config: { ...config },
    error: '',
    ...overrides,
  };
  const listeners = new Set<() => void>();
  const emit = (): void => {
    for (const listener of listeners) listener();
  };
  const save = vi.fn(async (patch: Partial<MermaidSettings>) => {
    state = { ...state, config: { ...state.config, ...patch } };
    emit();
  });
  const load = vi.fn(async () => {});
  return {
    store: {
      getSnapshot: () => state,
      subscribe(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      load,
      save,
    },
    save,
    load,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test('renders the stored theme preset with every built-in option', () => {
  const { store } = makeStore({}, { theme: 'redux' });
  render(<MermaidSettingsForm store={store} t={t} />);

  const select = screen.getByLabelText('Theme') as HTMLSelectElement;
  expect(select.value).toBe('redux');
  expect(select.getAttribute('aria-describedby')).toBeTruthy();
  expect(
    (screen.getAllByRole('option') as HTMLOptionElement[]).map((option) => [option.value, option.textContent]),
  ).toEqual([
    ['default', 'Default'],
    ['neo', 'Neo'],
    ['redux', 'Redux'],
    ['redux-color', 'Redux color'],
    ['classic', 'Classic'],
    ['forest', 'Forest (light only)'],
    ['neutral', 'Neutral (light only)'],
    ['base', 'Base (light only)'],
  ]);
});

test('saves a changed theme preset through the shared store', async () => {
  const { store, save } = makeStore();
  render(<MermaidSettingsForm store={store} t={t} />);

  const select = screen.getByLabelText('Theme') as HTMLSelectElement;
  fireEvent.change(select, { target: { value: 'neo' } });

  await waitFor(() => expect(save).toHaveBeenCalledWith({ theme: 'neo' }));
  await waitFor(() => expect(select.value).toBe('neo'));
});

test('disables the selector while saving or loading and shows load errors with retry', () => {
  const saving = makeStore({ saving: true, config: { theme: 'classic' } });
  const view = render(<MermaidSettingsForm store={saving.store} t={t} />);
  expect((screen.getByLabelText('Theme') as HTMLSelectElement).disabled).toBe(true);
  view.unmount();

  const loading = makeStore({ status: 'loading' });
  const loadingView = render(<MermaidSettingsForm store={loading.store} t={t} />);
  expect((screen.getByLabelText('Theme') as HTMLSelectElement).disabled).toBe(true);
  loadingView.unmount();

  const failed = makeStore({ status: 'error', error: 'storage unavailable' });
  render(<MermaidSettingsForm store={failed.store} t={t} />);
  expect(screen.getByRole('alert').textContent).toBe('Could not load the settings: storage unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(failed.load).toHaveBeenCalledTimes(1);
});

test('shows a save error after a failed write', () => {
  const { store } = makeStore({ status: 'ready', error: 'theme must be a supported Mermaid theme preset.' });
  render(<MermaidSettingsForm store={store} t={t} />);

  expect(screen.getByRole('alert').textContent).toBe(
    'Could not save the setting: theme must be a supported Mermaid theme preset.',
  );
});

test('createSettingsForm supplies the English fallback translator', () => {
  const { store } = makeStore();
  const SettingsForm = createSettingsForm(store);
  render(<SettingsForm />);

  expect(screen.getByLabelText('Theme')).toBeTruthy();
  expect(screen.getByRole('option', { name: 'Redux color' })).toBeTruthy();
});
