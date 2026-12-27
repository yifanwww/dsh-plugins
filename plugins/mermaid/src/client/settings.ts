import { SETTINGS_PATH, DEFAULT_SETTINGS, normalizeSettings, type MermaidSettings } from '../shared/settings.js';

export interface SettingsState {
  readonly status: 'loading' | 'ready' | 'error';
  readonly saving: boolean;
  readonly config: MermaidSettings;
  readonly error: string;
}

export interface SettingsStore {
  getSnapshot(): SettingsState;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  save(patch: Partial<MermaidSettings>): Promise<void>;
}

const REQUEST_TIMEOUT_MS = 8000;

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message !== '') return error.message;
  return String(error);
}

function requestSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    : undefined;
}

async function request(init?: RequestInit): Promise<Record<string, unknown>> {
  const signal = requestSignal();
  const response = await fetch(SETTINGS_PATH, {
    cache: 'no-store',
    ...(signal === undefined ? {} : { signal }),
    ...init,
    headers: {
      accept: 'application/json',
      ...(init?.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
  const body = (await response.json().catch(() => null)) as unknown;
  const record: Record<string, unknown> | undefined =
    body !== null && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
  if (!response.ok || record === undefined || record.ok !== true) {
    const error = record?.error;
    let message = `HTTP ${response.status}`;
    if (typeof error === 'string' && error !== '') {
      message = error;
    } else if (
      error !== null &&
      typeof error === 'object' &&
      typeof (error as { readonly message?: unknown }).message === 'string' &&
      (error as { readonly message: string }).message !== ''
    ) {
      message = (error as { readonly message: string }).message;
    }
    throw new Error(message);
  }
  return record;
}

/**
 * Settings state shared by the settings form and every Mermaid fence layer.
 *
 * Changes are optimistic so a selected theme applies immediately; the Host's
 * saved value wins, and a failed write restores the previous choice.
 */
export function createSettingsStore(): SettingsStore {
  let state: SettingsState = { status: 'loading', saving: false, config: { ...DEFAULT_SETTINGS }, error: '' };
  let loadGeneration = 0;
  const listeners = new Set<() => void>();

  const set = (patch: Partial<SettingsState>): void => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };

  async function load(): Promise<void> {
    if (state.saving) return;
    const generation = ++loadGeneration;
    try {
      const body = await request();
      if (generation !== loadGeneration) return;
      set({ status: 'ready', config: normalizeSettings(body.settings), error: '' });
    } catch (error) {
      if (generation !== loadGeneration) return;
      set({ status: 'error', error: errorMessage(error) });
    }
  }

  async function save(patch: Partial<MermaidSettings>): Promise<void> {
    loadGeneration += 1;
    const previous = state.config;
    const next = normalizeSettings({ ...previous, ...patch });
    set({ config: next, saving: true, error: '' });
    try {
      const body = await request({
        method: 'POST',
        body: JSON.stringify({ settings: { theme: next.theme } }),
      });
      set({ status: 'ready', saving: false, config: normalizeSettings(body.settings), error: '' });
    } catch (error) {
      set({ config: previous, saving: false, error: errorMessage(error) });
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    save,
  };
}
