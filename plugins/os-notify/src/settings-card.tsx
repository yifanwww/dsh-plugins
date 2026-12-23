import { useId, useState, useSyncExternalStore, type ComponentType } from 'react';
import {
  Button,
  IconChevronDownOutlineRegular,
  IconChevronRightOutlineRegular,
  Switch,
} from '@deepseek-ai/dsh-client-ui-primitives';
import { TOGGLES } from './constants';
import { errorMessage } from './errors';
import { focusWindowFromNotification } from './notifications';
import type {
  ConfigKey,
  NotificationPermissionState,
  SettingsPatch,
  SettingsStore,
  SlotProps,
  Translate,
} from './types';

/** One row of the settings list. */
function ToggleRow(props: {
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="dsh-plugin-os-notify-row">
      <div className="dsh-plugin-os-notify-rowText">
        <span className="dsh-plugin-os-notify-labelText">{props.label}</span>
        <span className="dsh-plugin-os-notify-hint">{props.hint}</span>
      </div>
      <Switch
        checked={props.checked}
        label={props.label}
        disabled={props.disabled}
        onChange={(value) => props.onChange(value)}
      />
    </div>
  );
}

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
        const notification = new Notification(t('testTitle'), {
          body: t('testBody'),
          silent: state.config.sound !== true,
          tag: `dsh-plugin-os-notify-test-${Date.now().toString(36)}`,
        });
        notification.onclick = () => {
          focusWindowFromNotification();
          notification.close();
        };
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
          <ToggleRow
            key={toggle.key}
            label={t(toggle.label)}
            hint={t(toggle.hint)}
            checked={state.config[toggle.key] === true}
            disabled={state.saving}
            onChange={(value) => saveToggle(toggle.key, value)}
          />
        ))}
        {permission === 'granted' ? null : (
          <div className="dsh-plugin-os-notify-row">
            <span className="dsh-plugin-os-notify-statusText">{permissionText}</span>
            {permission === 'default' ? (
              <Button size="sm" variant="primary" onClick={requestPermission}>
                {t('requestPermission')}
              </Button>
            ) : null}
          </div>
        )}
        <div className="dsh-plugin-os-notify-row">
          <div className="dsh-plugin-os-notify-rowText">
            <span className="dsh-plugin-os-notify-labelText">{t('testLabel')}</span>
            <span className="dsh-plugin-os-notify-hint">{t('testHint')}</span>
            {note === '' ? null : (
              <span className="dsh-plugin-os-notify-note" role="status">
                {note}
              </span>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={test}>
            {t('test')}
          </Button>
        </div>
        {state.status === 'error' ? (
          <div className="dsh-plugin-os-notify-row">
            <span className="dsh-plugin-os-notify-error">{`${t('loadFailed')}: ${state.error}`}</span>
            <Button size="sm" variant="outline" onClick={() => void store.load()}>
              {t('retry')}
            </Button>
          </div>
        ) : state.error === '' ? null : (
          <div className="dsh-plugin-os-notify-row">
            <span className="dsh-plugin-os-notify-error">{`${t('saveFailed')}: ${state.error}`}</span>
          </div>
        )}
      </div>
    );
  };
}

/**
 * One expandable settings card: its heading folds the settings, which stay
 * mounted while folded so a permission request or a test notice survives.
 */
export function createSettingsCard(store: SettingsStore, fallbackT: Translate): ComponentType<SlotProps> {
  const SettingsBody = createSettingsBody(store, fallbackT);
  return function OsNotificationsCard(props: SlotProps) {
    const t = typeof props.t === 'function' ? props.t : fallbackT;
    const [open, setOpen] = useState(false);
    const bodyId = useId();
    return (
      <section className="dsh-plugin-os-notify-card" aria-label={t('cardTitle')}>
        <button
          type="button"
          className="dsh-plugin-os-notify-cardHead"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="dsh-plugin-os-notify-cardTitle">{t('cardTitle')}</span>
          <span className="dsh-plugin-os-notify-chevron" aria-hidden="true">
            {open ? <IconChevronDownOutlineRegular size={16} /> : <IconChevronRightOutlineRegular size={16} />}
          </span>
        </button>
        <div id={bodyId} className="dsh-plugin-os-notify-cardBody" hidden={!open}>
          <SettingsBody t={t} />
        </div>
      </section>
    );
  };
}
