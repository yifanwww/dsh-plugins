import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check as CheckIcon } from 'lucide-react';
import { IconChevronDownOutlineRegular, IconChevronRightOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { apiRequest, normalizeSettings } from './api.js';
import { C, DEFAULT_SETTINGS, ROUTES, SETTINGS_LIMITS } from './constants.js';
import { asObject, describeError } from './errors.js';
import { en } from './locales.js';
import { announceSettings } from './settings-events.js';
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

export function GitHistorySettingsCard(props: SlotProps) {
  const t: Translate = typeof props.t === 'function' ? props.t : (key) => en[key] ?? key;
  const [open, setOpen] = useState(false);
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
  const latestValues = useRef({ initialLoadSize, loadMoreSize });
  latestValues.current = { initialLoadSize, loadMoreSize };
  const bodyId = useId();
  const initialLoadId = useId();
  const initialLoadHintId = useId();
  const initialLoadErrorId = useId();
  const loadMoreId = useId();
  const loadMoreHintId = useId();
  const loadMoreErrorId = useId();

  const load = useCallback(async () => {
    const id = ++request.current;
    setPhase('loading');
    setLoadError(null);
    try {
      const body = asObject(await apiRequest<unknown>(ROUTES.settings));
      if (id !== request.current) return;
      const settings = normalizeSettings(body.settings);
      setInitialLoadSize(String(settings.initialLoadSize));
      setLoadMoreSize(String(settings.loadMoreSize));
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
  }, []);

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

  const persist = useCallback(async (candidate: Settings, key: string): Promise<void> => {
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
        setInitialLoadSize(String(settings.initialLoadSize));
        setLoadMoreSize(String(settings.loadMoreSize));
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
  }, []);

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
    if (key === 'initialLoadSize') setInitialLoadSize(value);
    else setLoadMoreSize(value);
  };

  const retry = () => {
    failedKey.current = null;
    setSaveError(null);
    saveNow();
  };

  const initialLoadNumber = parseCount(initialLoadSize, 'initialLoadSize');
  const loadMoreNumber = parseCount(loadMoreSize, 'loadMoreSize');

  return (
    <section className={C('card')} aria-label={t('cardTitle')}>
      <button
        type="button"
        className={C('card-head')}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={C('card-title')}>{t('cardTitle')}</span>
        <span className={C('card-chevron')} aria-hidden="true">
          {open ? <IconChevronDownOutlineRegular size={16} /> : <IconChevronRightOutlineRegular size={16} />}
        </span>
      </button>
      <div id={bodyId} className={C('card-body')} hidden={!open}>
        {phase === 'loading' ? (
          <p className={C('settings-note')} role="status">
            {t('loadingSettings')}
          </p>
        ) : null}
        {phase === 'error' ? (
          <div className={C('settings-load-error')}>
            <p role="alert">{describeError(loadError, t)}</p>
            <button type="button" className={C('button')} onClick={() => void load()}>
              {t('retry')}
            </button>
          </div>
        ) : null}
        {phase === 'ready' ? (
          <form className={C('settings')} onSubmit={submit} noValidate>
            <div className={C('settings-row')}>
              <div className={C('settings-row-text')}>
                <label className={C('settings-label')} htmlFor={initialLoadId}>
                  {t('initialLoadSizeLabel')}
                </label>
                <span id={initialLoadHintId} className={C('settings-hint')}>
                  {t('initialLoadSizeHint')}
                </span>
                {initialLoadNumber === null ? (
                  <span id={initialLoadErrorId} className={C('settings-error')} role="alert">
                    {t('invalidLoadSize')}
                  </span>
                ) : null}
              </div>
              <div className={C('settings-control')}>
                <span
                  className={C('settings-confirm')}
                  role={confirmations.initialLoadSize ? 'status' : undefined}
                  aria-label={confirmations.initialLoadSize ? t('saved') : undefined}
                >
                  {confirmations.initialLoadSize ? <CheckIcon size={16} aria-hidden="true" /> : null}
                </span>
                <input
                  id={initialLoadId}
                  className={C('input')}
                  type="number"
                  inputMode="numeric"
                  min={SETTINGS_LIMITS.initialLoadSize.min}
                  max={SETTINGS_LIMITS.initialLoadSize.max}
                  step={1}
                  value={initialLoadSize}
                  aria-invalid={initialLoadNumber === null ? true : undefined}
                  aria-describedby={
                    initialLoadNumber === null ? `${initialLoadHintId} ${initialLoadErrorId}` : initialLoadHintId
                  }
                  onChange={(event) => changeValue('initialLoadSize', event.target.value)}
                  onBlur={saveNow}
                />
              </div>
            </div>
            <div className={C('settings-row')}>
              <div className={C('settings-row-text')}>
                <label className={C('settings-label')} htmlFor={loadMoreId}>
                  {t('loadMoreSizeLabel')}
                </label>
                <span id={loadMoreHintId} className={C('settings-hint')}>
                  {t('loadMoreSizeHint')}
                </span>
                {loadMoreNumber === null ? (
                  <span id={loadMoreErrorId} className={C('settings-error')} role="alert">
                    {t('invalidLoadSize')}
                  </span>
                ) : null}
              </div>
              <div className={C('settings-control')}>
                <span
                  className={C('settings-confirm')}
                  role={confirmations.loadMoreSize ? 'status' : undefined}
                  aria-label={confirmations.loadMoreSize ? t('saved') : undefined}
                >
                  {confirmations.loadMoreSize ? <CheckIcon size={16} aria-hidden="true" /> : null}
                </span>
                <input
                  id={loadMoreId}
                  className={C('input')}
                  type="number"
                  inputMode="numeric"
                  min={SETTINGS_LIMITS.loadMoreSize.min}
                  max={SETTINGS_LIMITS.loadMoreSize.max}
                  step={1}
                  value={loadMoreSize}
                  aria-invalid={loadMoreNumber === null ? true : undefined}
                  aria-describedby={loadMoreNumber === null ? `${loadMoreHintId} ${loadMoreErrorId}` : loadMoreHintId}
                  onChange={(event) => changeValue('loadMoreSize', event.target.value)}
                  onBlur={saveNow}
                />
              </div>
            </div>
            {saveError !== null ? (
              <div className={C('settings-actions')}>
                <span className={C('settings-error')} role="alert">
                  {describeError(saveError, t)}
                </span>
                <button type="button" className={C('button')} onClick={retry}>
                  {t('retry')}
                </button>
              </div>
            ) : null}
          </form>
        ) : null}
      </div>
    </section>
  );
}
