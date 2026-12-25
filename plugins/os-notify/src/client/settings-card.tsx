import { useState, useSyncExternalStore, type ComponentType } from 'react';
import { Button, Switch } from '@deepseek-ai/dsh-client-ui-primitives';
import { SettingsCard, SettingsError, SettingsRow } from '@dshai/settings';
import { TOGGLES } from './constants.js';
import { errorMessage } from './errors.js';
import type {
  ConfigKey,
  NotificationPermissionState,
  SettingsPatch,
  SettingsStore,
  SlotProps,
  Translate,
} from './types.js';

/**
 * The settings inside the OS Notifications card.
 *
 * The permission line matters because the browser surface cannot show a
 * notification before a user gesture asks for it; on Desktop Electron
 * grants the window up front, so the line just confirms it.
 */
function createSettingsBody(store: SettingsStore, fallbackT: Translate): ComponentType<SlotProps> {
  return function OsNotificationsSettings(props: SlotProps) {
    const t = typeof props.t === 'function' ? props.t : fallbackT;
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const [permission, setPermission] = useState<NotificationPermissionState>(() =>
      typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
    );
    const [note, setNote] = useState('');

    const requestPermission = () => {
      try {
        Promise.resolve(Notification.requestPermission()).then(
          (next) => {
            setPermission(next);
            if (next === 'granted') setNote('');
          },
          (error: unknown) => setNote(errorMessage(error)),
        );
      } catch (error) {
        setNote(errorMessage(error));
      }
    };

    const test = () => {
      if (typeof Notification === 'undefined') {
        setNote(t('permissionUnsupported'));
        return;
      }
      if (Notification.permission === 'denied') {
        setNote(t('permissionDenied'));
        return;
      }
      if (Notification.permission !== 'granted') {
        setNote(t('permissionNeeded'));
        return;
      }
      try {
        new Notification(t('testTitle'), {
          body: t('testBody'),
          silent: state.config.sound !== true,
          tag: `dsh-plugin-os-notify-test-${Date.now().toString(36)}`,
        });
        setNote(t('testSent'));
      } catch (error) {
        setNote(errorMessage(error));
      }
    };

    // The row stays hidden while the window already holds permission: on
    // Desktop that is always the case, and a status the user cannot act on
    // is just noise. Any unexpected value reads as unsupported.
    const permissionText =
      permission === 'denied'
        ? t('permissionDenied')
        : permission === 'default'
          ? t('permissionDefault')
          : t('permissionUnsupported');

    const saveToggle = (key: ConfigKey, value: boolean) => {
      const patch: SettingsPatch = {};
      patch[key] = value;
      void store.save(patch);
    };

    return (
      <div className="dsh-plugin-os-notify-settings">
        {TOGGLES.map((toggle) => (
          <SettingsRow key={toggle.key} title={t(toggle.label)} description={t(toggle.hint)}>
            <Switch
              checked={state.config[toggle.key] === true}
              label={t(toggle.label)}
              disabled={state.saving}
              onChange={(value) => saveToggle(toggle.key, value)}
            />
          </SettingsRow>
        ))}
        {permission === 'granted' ? null : (
          <SettingsRow description={<span className="dsh-plugin-os-notify-statusText">{permissionText}</span>}>
            {permission === 'default' ? (
              <Button size="sm" variant="primary" onClick={requestPermission}>
                {t('requestPermission')}
              </Button>
            ) : null}
          </SettingsRow>
        )}
        <SettingsRow
          title={t('testLabel')}
          description={t('testHint')}
          feedback={note === '' ? null : <span role="status">{note}</span>}
        >
          <Button size="sm" variant="outline" onClick={test}>
            {t('test')}
          </Button>
        </SettingsRow>
        {state.status === 'error' ? (
          <SettingsError
            message={`${t('loadFailed')}: ${state.error}`}
            retry={{ label: t('retry'), onClick: () => void store.load() }}
          />
        ) : state.error === '' ? null : (
          <SettingsError message={`${t('saveFailed')}: ${state.error}`} />
        )}
      </div>
    );
  };
}

/**
 * One expandable settings card. The shared shell keeps the body mounted while
 * folded, so a permission request or a test notice survives.
 */
export function createSettingsCard(store: SettingsStore, fallbackT: Translate): ComponentType<SlotProps> {
  const SettingsBody = createSettingsBody(store, fallbackT);
  return function OsNotificationsCard(props: SlotProps) {
    const t = typeof props.t === 'function' ? props.t : fallbackT;
    return (
      <SettingsCard title={t('cardTitle')}>
        <SettingsBody t={t} />
      </SettingsCard>
    );
  };
}
