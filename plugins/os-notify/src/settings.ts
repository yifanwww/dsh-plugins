import { DEFAULT_CONFIG, ROUTE } from './constants.js';
import { errorMessage } from './errors.js';
import type { NotificationConfig, SettingsPatch, SettingsState, SettingsStore } from './types.js';

/** Coerce one stored or loaded value into complete settings. */
function normalizeConfig(value: unknown): NotificationConfig {
  const source =
    value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const flag = (key: string, fallback: boolean): boolean =>
    typeof source[key] === 'boolean' ? (source[key] as boolean) : fallback;
  const settings: NotificationConfig = {
    turnEnd: flag('turnEnd', DEFAULT_CONFIG.turnEnd),
    approval: flag('approval', DEFAULT_CONFIG.approval),
    whenFocused: flag('whenFocused', DEFAULT_CONFIG.whenFocused),
    includeSubagents: flag('includeSubagents', DEFAULT_CONFIG.includeSubagents),
    sound: flag('sound', DEFAULT_CONFIG.sound),
  };
  // A Host that has not restarted yet still answers with the retired switch,
  // which stored the opposite; keep the saved choice until the Host half runs
  // its migration.
  if (typeof source.whenFocused !== 'boolean' && typeof source.onlyWhenUnfocused === 'boolean') {
    settings.whenFocused = !source.onlyWhenUnfocused;
  }
  return settings;
}

/**
 * Settings state shared by the page and the engine.
 *
 * Writes are optimistic — the checkbox flips immediately, then the Host
 * confirms — and roll back to the previous settings when the write fails, so
 * the UI never claims a value the file does not hold.
 */
export function createStore(): SettingsStore {
  let state: SettingsState = { status: 'loading', saving: false, config: { ...DEFAULT_CONFIG }, error: '' };
  const listeners = new Set<() => void>();

  const set = (patch: Partial<SettingsState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };

  const request = async (init?: RequestInit): Promise<Record<string, unknown>> => {
    const response = await fetch(ROUTE, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      ...init,
      headers: { accept: 'application/json', ...(init?.headers as Record<string, string> | undefined) },
    });
    const body = (await response.json().catch(() => null)) as unknown;
    const record = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : undefined;
    if (!response.ok || record === undefined || record.ok !== true) {
      const message = record?.error;
      throw new Error(typeof message === 'string' && message !== '' ? message : `HTTP ${response.status}`);
    }
    return record;
  };

  async function load(): Promise<void> {
    if (state.saving) return;
    try {
      const body = await request();
      set({
        status: 'ready',
        config: normalizeConfig(body.config),
        error: '',
      });
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
    }
  }

  async function save(patch: SettingsPatch): Promise<void> {
    const previous = state.config;
    const next = normalizeConfig({ ...previous, ...patch });
    set({ config: next, saving: true, error: '' });
    try {
      const body = await request({
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ config: next }),
      });
      set({
        status: 'ready',
        saving: false,
        config: normalizeConfig(body.config),
        error: '',
      });
    } catch (error) {
      set({ config: previous, saving: false, error: errorMessage(error) });
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load,
    save,
  };
}
