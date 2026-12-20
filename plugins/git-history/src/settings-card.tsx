import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { apiRequest, normalizeSettings } from './api';
import { C, DEFAULT_SETTINGS, ROUTES, SETTINGS_LIMITS } from './constants';
import { asObject, describeError } from './errors';
import { ChevronIcon } from './icons';
import { en } from './locales';
import { announceSettings } from './settings-events';
import type { SlotProps, Translate } from './types';

export function GitHistorySettingsCard(props: SlotProps) {
  const t: Translate = typeof props.t === 'function' ? props.t : (key) => en[key] ?? key;
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [pageSize, setPageSize] = useState(String(DEFAULT_SETTINGS.pageSize));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const request = useRef(0);
  const bodyId = useId();
  const pageSizeId = useId();
  const pageSizeHintId = useId();
  const formErrorId = useId();

  const load = useCallback(async () => {
    const id = ++request.current;
    setPhase('loading');
    setLoadError(null);
    try {
      const body = asObject(await apiRequest<unknown>(ROUTES.settings));
      if (id !== request.current) return;
      const settings = normalizeSettings(body.settings);
      setPageSize(String(settings.pageSize));
      setFormError(null);
      setSaveError(null);
      setSaved(false);
      setPhase('ready');
    } catch (error) {
      if (id !== request.current) return;
      setLoadError(error);
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      request.current += 1;
    };
  }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setFormError(null);
    setSaveError(null);
    setSaved(false);

    const pageSizeText = pageSize.trim();
    const pageSizeNumber = Number(pageSizeText);
    const pageSizeLimits = SETTINGS_LIMITS.pageSize;

    if (
      !/^[0-9]+$/.test(pageSizeText) ||
      !Number.isInteger(pageSizeNumber) ||
      pageSizeNumber < pageSizeLimits.min ||
      pageSizeNumber > pageSizeLimits.max
    ) {
      setFormError(t('invalidPageSize'));
      return;
    }

    setSaving(true);
    try {
      const body = asObject(
        await apiRequest<unknown>(ROUTES.settings, {
          method: 'POST',
          body: JSON.stringify({ settings: { pageSize: pageSizeNumber } }),
        }),
      );
      const settings = normalizeSettings(body.settings);
      setPageSize(String(settings.pageSize));
      announceSettings(settings);
      setSaved(true);
    } catch (error) {
      setSaveError(error);
    } finally {
      setSaving(false);
    }
  };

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
          <ChevronIcon open={open} />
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
          <form className={C('settings')} onSubmit={(event) => void submit(event)} noValidate>
            <p className={C('settings-intro')}>{t('settingsIntro')}</p>
            <div className={C('settings-row')}>
              <div className={C('settings-row-text')}>
                <label className={C('settings-label')} htmlFor={pageSizeId}>
                  {t('pageSizeLabel')}
                </label>
                <span id={pageSizeHintId} className={C('settings-hint')}>
                  {t('pageSizeHint')}
                </span>
                {formError !== null ? (
                  <span id={formErrorId} className={C('settings-error')} role="alert">
                    {formError}
                  </span>
                ) : null}
              </div>
              <input
                id={pageSizeId}
                className={C('input')}
                type="number"
                inputMode="numeric"
                min={SETTINGS_LIMITS.pageSize.min}
                max={SETTINGS_LIMITS.pageSize.max}
                step={1}
                value={pageSize}
                disabled={saving}
                aria-invalid={formError !== null ? true : undefined}
                aria-describedby={formError !== null ? `${pageSizeHintId} ${formErrorId}` : pageSizeHintId}
                onChange={(event) => {
                  setPageSize(event.target.value);
                  setSaved(false);
                  if (formError !== null) setFormError(null);
                }}
              />
            </div>
            <div className={C('settings-actions')}>
              <button type="submit" className={`${C('button')} ${C('button-primary')}`} disabled={saving}>
                {saving ? t('saving') : t('save')}
              </button>
              {saveError !== null ? (
                <span className={C('settings-error')} role="alert">
                  {describeError(saveError, t)}
                </span>
              ) : null}
              {saved && formError === null && saveError === null ? (
                <span className={C('settings-success')} role="status">
                  {t('saved')}
                </span>
              ) : null}
            </div>
          </form>
        ) : null}
      </div>
    </section>
  );
}
