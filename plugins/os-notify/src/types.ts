import type { ComponentType } from 'react';

export type Translate = (key: string) => string;
export type ConfigKey = keyof NotificationConfig;
export type NotificationPermissionState = NotificationPermission | 'unsupported';

export interface NotificationConfig {
  turnEnd: boolean;
  approval: boolean;
  whenFocused: boolean;
  includeSubagents: boolean;
  sound: boolean;
}

export type SettingsPatch = Partial<NotificationConfig>;

export interface SettingsState {
  status: 'loading' | 'ready' | 'error';
  saving: boolean;
  config: NotificationConfig;
  error: string;
}

export interface SettingsStore {
  getSnapshot(): SettingsState;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  save(patch: SettingsPatch): Promise<void>;
}

export interface PendingInteraction {
  key?: string;
  kind?: string;
}

export interface SessionStatusEntry {
  running?: boolean;
  pendingInteraction?: PendingInteraction | null;
}

export interface SessionRow {
  displayTitle?: string;
  origin?: string;
}

export interface SnapshotStore<T> {
  getSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

export interface PluginSettingsService {
  contribute(): () => void;
}

export interface SlotRegistrationOptions {
  name: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

export interface SlotProps {
  t?: Translate;
}

export interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;
  inject(
    names: readonly string[],
    callback: (scope: ClientContext & { pluginSettings: PluginSettingsService }) => void,
  ): () => void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<SlotProps>): () => void;
  };
  sessions: {
    list: SnapshotStore<{ byId: Record<string, SessionRow | undefined> }>;
  };
  uiSession: {
    sessionStatus: SnapshotStore<ReadonlyMap<string, SessionStatusEntry>>;
  };
  uiWorkspace?: {
    openSession?: (sessionId: string) => void;
  };
}

export interface ToggleDefinition {
  key: ConfigKey;
  label: string;
  hint: string;
}
