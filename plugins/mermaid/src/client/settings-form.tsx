import { useId, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { SettingsError, SettingsPanel, SettingsRow } from '@dshai/settings';

import { isThemePreset, THEME_PRESET_IDS, type ThemePreset } from '../shared/theme.js';
import { en, type MessageKey } from './messages.js';
import styles from './settings-form.module.css';
import type { SettingsStore } from './settings.js';

export type Translate = (key: MessageKey) => string;

const THEME_LABEL_KEYS: Readonly<Record<ThemePreset, MessageKey>> = {
  default: 'themeDefault',
  neo: 'themeNeo',
  redux: 'themeRedux',
  'redux-color': 'themeReduxColor',
  classic: 'themeClassic',
  forest: 'themeForest',
  neutral: 'themeNeutral',
  base: 'themeBase',
};

export interface MermaidSettingsFormProps {
  readonly store: SettingsStore;
  readonly t: Translate;
}

/**
 * The settings shown on the Mermaid diagrams page under Plugins.
 * @param props - shared settings store and translator.
 * @returns the theme selector row and any load or save error.
 */
export function MermaidSettingsForm({ store, t }: MermaidSettingsFormProps): ReactNode {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const selectId = useId();
  const hintId = useId();

  const settingsError =
    state.status === 'error' ? (
      <SettingsError
        message={`${t('loadSettingsFailed')}: ${state.error}`}
        retry={{ label: t('retry'), onClick: () => void store.load() }}
      />
    ) : state.error === '' ? null : (
      <SettingsError message={`${t('saveSettingsFailed')}: ${state.error}`} />
    );

  return (
    <SettingsPanel>
      <SettingsRow title={t('themeLabel')} htmlFor={selectId} description={t('themeHint')} descriptionId={hintId}>
        <select
          id={selectId}
          className={styles.select}
          value={state.config.theme}
          disabled={state.saving || state.status === 'loading'}
          aria-describedby={hintId}
          onChange={(event) => {
            const theme = event.target.value;
            if (isThemePreset(theme)) void store.save({ theme });
          }}
        >
          {THEME_PRESET_IDS.map((preset) => (
            <option key={preset} value={preset}>
              {t(THEME_LABEL_KEYS[preset])}
            </option>
          ))}
        </select>
      </SettingsRow>
      {settingsError}
    </SettingsPanel>
  );
}

export interface MermaidSettingsSlotProps {
  readonly t?: (key: MessageKey) => string;
}

/**
 * Adapt the settings component to the slot API, which supplies only slot
 * props. The named wrapper keeps the shared store private while giving React
 * DevTools a stable component name.
 * @param store - settings store shared with the fence layers.
 * @returns the component registered in the Plugins bundle settings slot.
 */
export function createSettingsForm(store: SettingsStore): ComponentType<MermaidSettingsSlotProps> {
  return function MermaidSettingsSlot({ t }: MermaidSettingsSlotProps): ReactNode {
    const translate: Translate = typeof t === 'function' ? t : (key) => en[key];
    return <MermaidSettingsForm store={store} t={translate} />;
  };
}
