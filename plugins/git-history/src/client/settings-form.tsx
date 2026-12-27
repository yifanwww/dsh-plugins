import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { IconCheckOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives';
import { SettingsError, SettingsPanel, SettingsRow } from '@dshai/settings';
import { apiRequest, normalizeSettings } from './api.js';
import { DEFAULT_SETTINGS, ROUTES, SETTINGS_LIMITS } from './constants.js';
import { asObject, describeError } from './errors.js';
import { en } from './locales.js';
import { announceSettings } from './settings-events.js';
import styles from './settings-form.module.css';
import type { Settings, SlotProps, Translate } from './types.js';

type CountSettingKey = 'initialLoadSize' | 'loadMoreSize';
type Confirmations = Record<CountSettingKey, boolean>;
const CONFIRMATION_DURATION_MS = 3000;

function parseCount(text: string, key: CountSettingKey): number | null {
  const trimmed = text.trim();
  const value = Number(trimmed);
  const limit = SETTINGS_LIMITS[key];
  if (!/^[0-9]+$/.test(trimmed) || !Number.isInteger(value) || value < limit.min || value > limit.max) {
    return null;
  }
  return value;
}

function settingsKey(settings: Settings): string {
  return `${settings.initialLoadSize}:${settings.loadMoreSize}`;
}

interface CountSettingRowProps {
  readonly id: string;
  readonly descriptionId: string;
  readonly errorId: string;
  readonly title: string;
  readonly description: string;
  readonly invalidMessage: string;
  readonly savedLabel: string;
  readonly value: string;
  readonly valid: boolean;
  readonly confirmed: boolean;
  readonly min: number;
  readonly max: number;
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
}

function CountSettingRow({
  id,
  descriptionId,
  errorId,
  title,
  description,
  invalidMessage,
  savedLabel,
  value,
  valid,
  confirmed,
  min,
  max,
  onChange,
  onBlur,
}: CountSettingRowProps): ReactNode {
  return (
    <SettingsRow
      title={title}
      htmlFor={id}
      description={description}
      descriptionId={descriptionId}
      feedback={
        valid ? null : (
          <span id={errorId} role="alert">
            {invalidMessage}
          </span>
        )
      }
      feedbackTone="error"
    >
      <span
        className={styles.settingsConfirm}
        role={confirmed ? 'status' : undefined}
        aria-label={confirmed ? savedLabel : undefined}
      >
        {confirmed ? <IconCheckOutlineMedium size={16} /> : null}
      </span>
      <input
        id={id}
        className={styles.input}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-invalid={valid ? undefined : true}
        aria-describedby={valid ? descriptionId : `${descriptionId} ${errorId}`}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
    </SettingsRow>
  );
}

/** The settings shown on the Git History page under Plugins. */
export function GitHistorySettingsForm(props: SlotProps): ReactNode {
  const t: Translate = typeof props.t === 'function' ? props.t : (key) => en[key] ?? key;
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [initialLoadSize, setInitialLoadSize] = useState(String(DEFAULT_SETTINGS.initialLoadSize));
  const [loadMoreSize, setLoadMoreSize] = useState(String(DEFAULT_SETTINGS.loadMoreSize));
  const [confirmations, setConfirmations] = useState<Confirmations>({
    initialLoadSize: false,
    loadMoreSize: false,
  });
  const [saveError, setSaveError] = useState<unknown>(null);
  const request = useRef(0);
  const alive = useRef(true);
  const savingRef = useRef(false);
  const failedKey = useRef<string | null>(null);
  const persistedRef = useRef<Settings>({ ...DEFAULT_SETTINGS });
  const pendingSave = useRef<Settings | null>(null);
  const confirmationTimers = useRef<Partial<Record<CountSettingKey, number>>>({});
  const latestValues = useRef({
    initialLoadSize: String(DEFAULT_SETTINGS.initialLoadSize),
    loadMoreSize: String(DEFAULT_SETTINGS.loadMoreSize),
  });
  const initialLoadId = useId();
  const initialLoadHintId = useId();
  const initialLoadErrorId = useId();
  const loadMoreId = useId();
  const loadMoreHintId = useId();
  const loadMoreErrorId = useId();

  const setValues = useCallback((next: { initialLoadSize: string; loadMoreSize: string }) => {
    latestValues.current = next;
    setInitialLoadSize(next.initialLoadSize);
    setLoadMoreSize(next.loadMoreSize);
  }, []);

  const load = useCallback(async () => {
    const id = ++request.current;
    setPhase('loading');
    setLoadError(null);
    try {
      const body = asObject(await apiRequest<unknown>(ROUTES.settings));
      if (id !== request.current) return;
      const settings = normalizeSettings(body.settings);
      setValues({
        initialLoadSize: String(settings.initialLoadSize),
        loadMoreSize: String(settings.loadMoreSize),
      });
      persistedRef.current = settings;
      pendingSave.current = null;
      setSaveError(null);
      failedKey.current = null;
      setPhase('ready');
    } catch (error) {
      if (id !== request.current) return;
      setLoadError(error);
      setPhase('error');
    }
  }, [setValues]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
      request.current += 1;
      for (const timer of Object.values(confirmationTimers.current)) {
        if (timer !== undefined) window.clearTimeout(timer);
      }
      confirmationTimers.current = {};
    };
  }, [load]);

  const persist = useCallback(
    async (candidate: Settings, key: string): Promise<void> => {
      if (!alive.current || savingRef.current) return;
      savingRef.current = true;
      setSaveError(null);
      try {
        const body = asObject(
          await apiRequest<unknown>(ROUTES.settings, {
            method: 'POST',
            body: JSON.stringify({ settings: candidate }),
          }),
        );
        const settings = normalizeSettings(body.settings);
        if (!alive.current) return;
        const latest = latestValues.current;
        if (
          parseCount(latest.initialLoadSize, 'initialLoadSize') === candidate.initialLoadSize &&
          parseCount(latest.loadMoreSize, 'loadMoreSize') === candidate.loadMoreSize
        ) {
          setValues({
            initialLoadSize: String(settings.initialLoadSize),
            loadMoreSize: String(settings.loadMoreSize),
          });
        }
        const previous = persistedRef.current;
        failedKey.current = null;
        persistedRef.current = settings;
        announceSettings(settings);
        const savedFields: CountSettingKey[] = [];
        if (settings.initialLoadSize !== previous.initialLoadSize) savedFields.push('initialLoadSize');
        if (settings.loadMoreSize !== previous.loadMoreSize) savedFields.push('loadMoreSize');
        if (savedFields.length > 0) {
          setConfirmations((current) => {
            const next = { ...current };
            for (const field of savedFields) next[field] = true;
            return next;
          });
          for (const field of savedFields) {
            const timer = confirmationTimers.current[field];
            if (timer !== undefined) window.clearTimeout(timer);
            confirmationTimers.current[field] = window.setTimeout(() => {
              delete confirmationTimers.current[field];
              if (!alive.current) return;
              setConfirmations((current) => (current[field] ? { ...current, [field]: false } : current));
            }, CONFIRMATION_DURATION_MS);
          }
        }
      } catch (error) {
        if (!alive.current) return;
        failedKey.current = key;
        setSaveError(error);
      } finally {
        savingRef.current = false;
        if (alive.current) {
          const next = pendingSave.current;
          pendingSave.current = null;
          const latest = latestValues.current;
          if (
            next !== null &&
            settingsKey(next) !== settingsKey(persistedRef.current) &&
            parseCount(latest.initialLoadSize, 'initialLoadSize') === next.initialLoadSize &&
            parseCount(latest.loadMoreSize, 'loadMoreSize') === next.loadMoreSize
          ) {
            void persist(next, settingsKey(next));
          }
        }
      }
    },
    [setValues],
  );

  // Saving happens on blur, Enter, or Retry — not while the user is typing.
  const saveNow = () => {
    const initialLoadNumber = parseCount(initialLoadSize, 'initialLoadSize');
    const loadMoreNumber = parseCount(loadMoreSize, 'loadMoreSize');
    if (initialLoadNumber === null || loadMoreNumber === null) return;
    const candidate: Settings = { initialLoadSize: initialLoadNumber, loadMoreSize: loadMoreNumber };
    if (savingRef.current) {
      pendingSave.current = candidate;
      return;
    }
    if (settingsKey(candidate) === settingsKey(persistedRef.current)) {
      return;
    }
    failedKey.current = null;
    void persist(candidate, settingsKey(candidate));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveNow();
  };

  const changeValue = (key: CountSettingKey, value: string) => {
    failedKey.current = null;
    setSaveError(null);
    const timer = confirmationTimers.current[key];
    if (timer !== undefined) {
      window.clearTimeout(timer);
      delete confirmationTimers.current[key];
    }
    setConfirmations((current) => (current[key] ? { ...current, [key]: false } : current));
    setValues({
      initialLoadSize: key === 'initialLoadSize' ? value : latestValues.current.initialLoadSize,
      loadMoreSize: key === 'loadMoreSize' ? value : latestValues.current.loadMoreSize,
    });
  };

  const retry = () => {
    failedKey.current = null;
    setSaveError(null);
    saveNow();
  };

  const initialLoadNumber = parseCount(initialLoadSize, 'initialLoadSize');
  const loadMoreNumber = parseCount(loadMoreSize, 'loadMoreSize');

  return (
    <SettingsPanel>
      {phase === 'loading' ? (
        <p className={styles.settingsNote} role="status">
          {t('loadingSettings')}
        </p>
      ) : null}
      {phase === 'error' ? (
        <SettingsError
          message={describeError(loadError, t)}
          retry={{ label: t('retry'), onClick: () => void load() }}
        />
      ) : null}
      {phase === 'ready' ? (
        <form onSubmit={submit} noValidate>
          <CountSettingRow
            id={initialLoadId}
            descriptionId={initialLoadHintId}
            errorId={initialLoadErrorId}
            title={t('initialLoadSizeLabel')}
            description={t('initialLoadSizeHint')}
            invalidMessage={t('invalidLoadSize')}
            savedLabel={t('saved')}
            value={initialLoadSize}
            valid={initialLoadNumber !== null}
            confirmed={confirmations.initialLoadSize}
            min={SETTINGS_LIMITS.initialLoadSize.min}
            max={SETTINGS_LIMITS.initialLoadSize.max}
            onChange={(value) => changeValue('initialLoadSize', value)}
            onBlur={saveNow}
          />
          <CountSettingRow
            id={loadMoreId}
            descriptionId={loadMoreHintId}
            errorId={loadMoreErrorId}
            title={t('loadMoreSizeLabel')}
            description={t('loadMoreSizeHint')}
            invalidMessage={t('invalidLoadSize')}
            savedLabel={t('saved')}
            value={loadMoreSize}
            valid={loadMoreNumber !== null}
            confirmed={confirmations.loadMoreSize}
            min={SETTINGS_LIMITS.loadMoreSize.min}
            max={SETTINGS_LIMITS.loadMoreSize.max}
            onChange={(value) => changeValue('loadMoreSize', value)}
            onBlur={saveNow}
          />
          {saveError !== null ? (
            <SettingsError message={describeError(saveError, t)} retry={{ label: t('retry'), onClick: retry }} />
          ) : null}
        </form>
      ) : null}
    </SettingsPanel>
  );
}
