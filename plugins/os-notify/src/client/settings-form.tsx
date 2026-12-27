import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { Button, Switch } from '@deepseek-ai/dsh-client-ui-primitives';
import { SettingsError, SettingsPanel, SettingsRow } from '@dshai/settings';
import { TOGGLES } from './constants.js';
import { errorMessage } from './errors.js';
import { focusWindowFromNotification } from './notifications.js';
import styles from './settings-form.module.css';
import type {
  ConfigKey,
  NotificationPermissionState,
  SettingsPatch,
  SettingsStore,
  SlotProps,
  Translate,
} from './types.js';

/** Read the browser's current permission without assuming the API exists. */
function readNotificationPermission(): NotificationPermissionState {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/** Localized explanation for a permission state that is not granted. */
function permissionMessage(permission: NotificationPermissionState, t: Translate): string {
  switch (permission) {
    case 'denied':
      return t('permissionDenied');
    case 'default':
      return t('permissionDefault');
    default:
      return t('permissionUnsupported');
  }
}

/** Send a test notification and return the status to show in the form. */
function sendTestNotification(permission: NotificationPermissionState, sound: boolean, t: Translate): string {
  if (permission === 'unsupported') return t('permissionUnsupported');
  if (permission === 'denied') return t('permissionDenied');
  if (permission !== 'granted') return t('permissionNeeded');
  try {
    const notification = new Notification(t('testTitle'), {
      body: t('testBody'),
      silent: !sound,
      tag: `dsh-plugin-os-notify-test-${Date.now().toString(36)}`,
    });
    notification.onclick = () => {
      focusWindowFromNotification();
      notification.close();
    };
    return t('testSent');
  } catch (error) {
    return errorMessage(error);
  }
}

interface PermissionSettingsRowProps {
  readonly permission: NotificationPermissionState;
  readonly requesting: boolean;
  readonly t: Translate;
  readonly onRequest: () => void;
}

/** The permission status row, hidden once the browser already grants access. */
function PermissionSettingsRow({ permission, requesting, t, onRequest }: PermissionSettingsRowProps): ReactNode {
  if (permission === 'granted') return null;
  return (
    <SettingsRow description={<span className={styles.statusText}>{permissionMessage(permission, t)}</span>}>
      {permission === 'default' ? (
        <Button size="sm" variant="primary" disabled={requesting} onClick={onRequest}>
          {t('requestPermission')}
        </Button>
      ) : null}
    </SettingsRow>
  );
}

export interface OsNotificationsSettingsProps extends SlotProps {
  readonly store: SettingsStore;
  readonly fallbackT: Translate;
}

/**
 * The settings shown on the OS Notifications page under Plugins.
 *
 * The permission row matters because the browser surface cannot show a
 * notification before a user gesture asks for it; on Desktop Electron
 * grants the window up front, so the row just confirms access.
 */
export function OsNotificationsSettings({
  store,
  fallbackT,
  t: providedTranslate,
}: OsNotificationsSettingsProps): ReactNode {
  const t = typeof providedTranslate === 'function' ? providedTranslate : fallbackT;
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [permission, setPermission] = useState<NotificationPermissionState>(readNotificationPermission);
  const [note, setNote] = useState('');
  const [requestingPermission, setRequestingPermission] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Permission can change in the browser's site settings while this page is
  // open. Re-read it when the window regains focus, just as the shared
  // settings store refreshes preferences saved by another window.
  useEffect(() => {
    const refreshPermission = () => {
      const next = readNotificationPermission();
      setPermission(next);
      if (permission !== 'granted' && next === 'granted') setNote('');
    };
    window.addEventListener('focus', refreshPermission);
    return () => window.removeEventListener('focus', refreshPermission);
  }, [permission]);

  const requestPermission = async () => {
    if (requestingPermission || typeof Notification === 'undefined') return;
    setRequestingPermission(true);
    try {
      const next = await Notification.requestPermission();
      if (!mounted.current) return;
      setPermission(next);
      if (next === 'granted') setNote('');
    } catch (error) {
      if (mounted.current) setNote(errorMessage(error));
    } finally {
      if (mounted.current) setRequestingPermission(false);
    }
  };

  const test = () => {
    const currentPermission = readNotificationPermission();
    setPermission(currentPermission);
    setNote(sendTestNotification(currentPermission, state.config.sound === true, t));
  };

  const saveToggle = (key: ConfigKey, value: boolean) => {
    const patch: SettingsPatch = { [key]: value };
    void store.save(patch);
  };

  const settingsError =
    state.status === 'error' ? (
      <SettingsError
        message={`${t('loadFailed')}: ${state.error}`}
        retry={{ label: t('retry'), onClick: () => void store.load() }}
      />
    ) : state.error === '' ? null : (
      <SettingsError message={`${t('saveFailed')}: ${state.error}`} />
    );

  return (
    <SettingsPanel>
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
      <PermissionSettingsRow
        permission={permission}
        requesting={requestingPermission}
        t={t}
        onRequest={() => void requestPermission()}
      />
      <SettingsRow
        title={t('testLabel')}
        description={t('testHint')}
        feedback={note === '' ? null : <span role="status">{note}</span>}
      >
        <Button size="sm" variant="outline" onClick={test}>
          {t('test')}
        </Button>
      </SettingsRow>
      {settingsError}
    </SettingsPanel>
  );
}

/**
 * Adapt the settings component to the slot API, which supplies only slot
 * props. The named wrapper keeps the plugin's store and fallback translator
 * private while giving React DevTools a stable component name.
 */
export function createSettingsForm(store: SettingsStore, fallbackT: Translate): ComponentType<SlotProps> {
  return function OsNotificationsSettingsSlot({ t }: SlotProps): ReactNode {
    return <OsNotificationsSettings store={store} fallbackT={fallbackT} t={t} />;
  };
}
