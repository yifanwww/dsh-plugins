/**
 * Browser half of dsh-plugin-os-notify.
 *
 * Two contributions, both in this one module:
 *
 *   - a card on the **Plugins** page of the Settings panel — five toggles, a
 *     permission line, and a test notification. The page belongs to
 *     `dsh-plugin-settings-plugins`; this module registers the **OS
 *     Notifications** card into the `settings.plugins.card` slot that page
 *     declares, and claims the page through the hub's `pluginSettings` service
 *     so the Settings entry exists only while this plugin is enabled. Without
 *     that bundle the settings are not shown, and the notification engine below
 *     still runs.
 *   - a notification engine — watches the Session status map and fires one
 *     operating-system notification when a turn finishes or a Session starts
 *     waiting for the user.
 *
 * The engine keeps no timer and no polling: `uiSession.sessionStatus` is an
 * observable snapshot, and one `subscribe` covers every Session. The first
 * snapshot only records state, so opening the page never replays old turns.
 *
 * React and the shared UI primitives come from the page's module table; the
 * build keeps them external so they stay `require()` calls.
 */
import { useId, useState, useSyncExternalStore, type ComponentType } from 'react';
import {
  Button,
  IconChevronDownOutlineRegular,
  IconChevronRightOutlineRegular,
  Switch,
} from '@deepseek-ai/dsh-client-ui-primitives';

type Translate = (key: string) => string;
type ConfigKey = keyof NotificationConfig;
type NotificationPermissionState = NotificationPermission | 'unsupported';

interface NotificationConfig {
  turnEnd: boolean;
  approval: boolean;
  whenFocused: boolean;
  includeSubagents: boolean;
  sound: boolean;
}

type SettingsPatch = Partial<NotificationConfig>;

interface SettingsState {
  status: 'loading' | 'ready' | 'error';
  saving: boolean;
  config: NotificationConfig;
  file: string;
  error: string;
}

interface SettingsStore {
  getSnapshot(): SettingsState;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  save(patch: SettingsPatch): Promise<void>;
}

interface PendingInteraction {
  key?: string;
  kind?: string;
}

interface SessionStatusEntry {
  running?: boolean;
  pendingInteraction?: PendingInteraction | null;
}

interface SessionRow {
  displayTitle?: string;
  origin?: string;
}

interface SnapshotStore<T> {
  getSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

interface PluginSettingsService {
  contribute(): () => void;
}

interface SlotRegistrationOptions {
  name: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

interface SlotProps {
  t?: Translate;
}

interface ClientContext {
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

const NS = 'os-notify';
const ROUTE = '/api/dsh-plugin-os-notify/config';
/** The list of cards that the Plugins settings page (`dsh-plugin-settings-plugins`) declares. */
const CARD_SLOT = 'settings.plugins.card';

/** Mirrors the Host defaults; the engine still runs before the file loads. */
const DEFAULT_CONFIG: Readonly<NotificationConfig> = Object.freeze({
  turnEnd: true,
  approval: true,
  whenFocused: false,
  includeSubagents: false,
  sound: true,
});

const en: Record<string, string> = {
  cardTitle: 'OS Notifications',
  turnEndLabel: 'Turn finished',
  turnEndHint: 'Any Session, when its turn ends.',
  approvalLabel: 'Waiting for you',
  approvalHint: 'A tool needs confirmation, a question arrived, or a plan needs review.',
  focusedLabel: 'Notify even when the window is focused',
  focusedHint: 'Off: stay quiet while you are looking at the app.',
  subagentsLabel: 'Include subagent Sessions',
  subagentsHint: 'Also notify for subagent and Agent Team work.',
  soundLabel: 'Play the system sound',
  soundHint: 'Use the notification sound of your operating system.',
  permissionDenied: 'System notifications are blocked; allow them in the system settings.',
  permissionDefault: 'System notifications are not allowed yet.',
  permissionUnsupported: 'This window cannot show system notifications.',
  permissionNeeded: 'Allow system notifications first.',
  requestPermission: 'Allow notifications',
  test: 'Send a test notification',
  testTitle: 'DeepSeek Harness',
  testBody: 'System notifications are working.',
  testSent: 'Test notification sent.',
  turnEndBody: 'Turn finished',
  waitingApproval: 'Waiting for your confirmation',
  waitingQuestion: 'Waiting for your answer',
  waitingPlan: 'Waiting for your plan review',
  waitingGeneric: 'Waiting for you',
  loadFailed: 'Could not load the settings',
  saveFailed: 'Could not save the setting',
  retry: 'Retry',
  fileLabel: 'Settings file',
};

const zh: Record<string, string> = {
  cardTitle: '系统通知',
  turnEndLabel: '回合结束通知',
  turnEndHint: '任一会话的回合结束时提醒。',
  approvalLabel: '等待你处理',
  approvalHint: '工具等待确认、出现提问，或方案等待审阅时提醒。',
  focusedLabel: '窗口聚焦时也提醒',
  focusedHint: '关闭时，正在查看应用时不打扰。',
  subagentsLabel: '包含子代理会话',
  subagentsHint: '子代理与 Agent Team 的回合也提醒。',
  soundLabel: '播放系统提示音',
  soundHint: '使用操作系统自带的通知声音。',
  permissionDenied: '系统通知被阻止；请在系统设置中允许。',
  permissionDefault: '系统通知尚未允许。',
  permissionUnsupported: '当前窗口不支持系统通知。',
  permissionNeeded: '请先允许系统通知。',
  requestPermission: '允许通知',
  test: '发送测试通知',
  testTitle: 'DeepSeek Harness',
  testBody: '系统通知工作正常。',
  testSent: '已发送测试通知。',
  turnEndBody: '回合结束',
  waitingApproval: '等待你确认',
  waitingQuestion: '等待你回答',
  waitingPlan: '等待你审阅方案',
  waitingGeneric: '等待你处理',
  loadFailed: '无法读取设置',
  saveFailed: '无法保存设置',
  retry: '重试',
  fileLabel: '设置文件',
};

const DICT = { en, zh };

interface ToggleDefinition {
  key: ConfigKey;
  label: string;
  hint: string;
}

const TOGGLES: readonly ToggleDefinition[] = [
  { key: 'turnEnd', label: 'turnEndLabel', hint: 'turnEndHint' },
  { key: 'approval', label: 'approvalLabel', hint: 'approvalHint' },
  { key: 'whenFocused', label: 'focusedLabel', hint: 'focusedHint' },
  { key: 'includeSubagents', label: 'subagentsLabel', hint: 'subagentsHint' },
  { key: 'sound', label: 'soundLabel', hint: 'soundHint' },
];

const STYLES = [
  // One expandable card, shaped like a General Settings card: 16px side
  // padding, a heading row that folds the rest, and 16px-padded rows.
  '.dsh-plugin-os-notify-card{box-sizing:border-box;width:100%;min-width:0;padding:0 16px;border:.5px solid var(--dsw-alias-settings-card-stroke,rgba(128,128,128,.32));border-radius:var(--dsw-radius-xl,14px);background:var(--dsw-alias-settings-card-fill,transparent);overflow:hidden;}',
  // A button keeps its intrinsic width even when laid out as a flex block, so
  // the heading states its width: full-bleed through the card's 16px padding,
  // with the title and chevron landing on the same edges as the rows.
  '.dsh-plugin-os-notify-cardHead{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:calc(100% + 32px);margin:0 -16px;padding:16px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;}',
  '.dsh-plugin-os-notify-cardHead:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.08));}',
  '.dsh-plugin-os-notify-cardHead:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#4a7dff));outline-offset:-2px;}',
  '.dsh-plugin-os-notify-cardTitle{flex:1;min-width:0;font-size:14px;line-height:20px;font-weight:500;}',
  '.dsh-plugin-os-notify-chevron{display:inline-flex;flex:none;color:var(--dsw-alias-label-tertiary,#6b7280);}',
  // The heading's hover band runs edge to edge, so the divider under it must
  // too: negative side margins widen the body to the card's padding box while
  // its padding keeps the rows on the same 16px inset as the heading text.
  '.dsh-plugin-os-notify-cardBody{display:flex;flex-direction:column;margin:0 -16px;padding:0 16px;border-top:.5px solid var(--dsw-alias-border-l2,rgba(128,128,128,.18));}',
  '.dsh-plugin-os-notify-cardBody[hidden]{display:none;}',
  // The card's settings: one ruled row each, like the shipped settings cards.
  '.dsh-plugin-os-notify-settings{display:flex;flex-direction:column;width:100%;min-width:0;font-size:14px;line-height:20px;color:var(--dsw-alias-label-primary,#111417);}',
  '.dsh-plugin-os-notify-settings>*{border-bottom:.5px solid var(--dsw-alias-border-l2,rgba(128,128,128,.18));}',
  '.dsh-plugin-os-notify-settings>*:last-child{border-bottom:none;}',
  '.dsh-plugin-os-notify-row{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:16px 0;}',
  '.dsh-plugin-os-notify-rowText{display:flex;flex-direction:column;min-width:0;}',
  '.dsh-plugin-os-notify-labelText{font-size:14px;line-height:20px;}',
  '.dsh-plugin-os-notify-hint{margin-top:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563);}',
  '.dsh-plugin-os-notify-statusText{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563);}',
  '.dsh-plugin-os-notify-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#6b7280);}',
  '.dsh-plugin-os-notify-error{font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary,#e5484d);}',
  '.dsh-plugin-os-notify-footer{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:16px 0;}',
  '.dsh-plugin-os-notify-path{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#6b7280);overflow-wrap:anywhere;}',
].join('');

/** `abcd1234` for a Session id whose title is missing. */
function shortId(sessionId: string): string {
  const text = String(sessionId);
  const parts = text.split('-');
  const tail = parts[parts.length - 1];
  return tail === undefined || tail === '' ? text.slice(0, 8) : tail.slice(0, 8);
}

/** The message of a thrown value, matching `String(error?.message ?? error)`. */
function errorMessage(error: unknown): string {
  const record = error !== null && typeof error === 'object' ? (error as { message?: unknown }) : undefined;
  return String(record?.message ?? error);
}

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
function createStore(): SettingsStore {
  let state: SettingsState = { status: 'loading', saving: false, config: { ...DEFAULT_CONFIG }, file: '', error: '' };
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
        file: typeof body.file === 'string' ? body.file : '',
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
        file: typeof body.file === 'string' ? body.file : state.file,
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

/**
 * Whether the user is away from the window.
 *
 * `visibilityState` covers a hidden or minimized window; `hasFocus` covers
 * the window still on screen while another application owns the keyboard.
 */
function isAway(): boolean {
  const document = window.document;
  if (document.visibilityState === 'hidden') return true;
  return typeof document.hasFocus === 'function' && !document.hasFocus();
}

/**
 * Fire one operating-system notification.
 *
 * The tag carries a counter so Windows and macOS show a new toast per event
 * instead of replacing the previous one.
 */
function showNotification(
  title: string,
  body: string,
  sessionId: string,
  config: NotificationConfig,
  ctx: ClientContext,
): void {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'denied') return;
  let notification: Notification;
  try {
    notification = new Notification(title, {
      body,
      silent: config.sound !== true,
      tag: `dsh-plugin-os-notify-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    });
  } catch (error) {
    console.error('os-notify: showing a system notification failed', error);
    return;
  }
  notification.onclick = () => {
    try {
      window.focus();
    } catch {
      // A window hidden to the tray may refuse focus; the notification
      // still opened the Session below.
    }
    if (typeof sessionId === 'string' && sessionId !== '') {
      try {
        ctx.uiWorkspace?.openSession?.(sessionId);
      } catch {
        // The Session may have been archived or removed.
      }
    }
    notification.close();
  };
}

/** Localized body for one pending interaction. */
function waitingBody(interaction: PendingInteraction | null | undefined, t: Translate): string {
  switch (interaction?.kind) {
    case 'approval':
      return t('waitingApproval');
    case 'question':
      return t('waitingQuestion');
    case 'plan-review':
      return t('waitingPlan');
    default:
      return t('waitingGeneric');
  }
}

/**
 * Watch every Session's running and pending state.
 *
 * `uiSession.sessionStatus` reports `{running, pendingInteraction}` per
 * Session id, including Sessions the main view is not showing. One pass
 * compares it with the previous snapshot: a running→idle transition is a
 * finished turn, and a new `pendingInteraction.key` is new waiting work.
 *
 * @returns the disposer that stops watching.
 */
function createEngine(ctx: ClientContext, store: SettingsStore, t: Translate): () => void {
  const status = ctx.uiSession.sessionStatus;
  const previous = new Map<string, { running: boolean; pending: string | undefined }>();

  const tick = () => {
    const config = store.getSnapshot().config;
    const rows = ctx.sessions.list.getSnapshot().byId;
    const seen = new Set<string>();
    for (const [sessionId, entry] of status.getSnapshot()) {
      seen.add(sessionId);
      const row = rows[sessionId];
      if (row === undefined) continue;
      const before = previous.get(sessionId);
      const pendingKey = typeof entry.pendingInteraction?.key === 'string' ? entry.pendingInteraction.key : undefined;
      previous.set(sessionId, { running: entry.running === true, pending: pendingKey });
      if (before === undefined) continue;
      if (row.origin === 'subagent' && config.includeSubagents !== true) continue;
      if (config.whenFocused !== true && !isAway()) continue;
      const title =
        typeof row.displayTitle === 'string' && row.displayTitle !== '' ? row.displayTitle : shortId(sessionId);
      if (before.running === true && entry.running !== true && config.turnEnd === true) {
        showNotification(title, t('turnEndBody'), sessionId, config, ctx);
      }
      if (pendingKey !== undefined && pendingKey !== before.pending && config.approval === true) {
        showNotification(title, waitingBody(entry.pendingInteraction, t), sessionId, config, ctx);
      }
    }
    for (const sessionId of [...previous.keys()]) if (!seen.has(sessionId)) previous.delete(sessionId);
  };

  const unsubscribe = status.subscribe(tick);
  tick();
  return unsubscribe;
}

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
          (next) => setPermission(next),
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
          <span className="dsh-plugin-os-notify-note">{note}</span>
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
        {state.file === '' ? null : (
          <div className="dsh-plugin-os-notify-footer">
            <span className="dsh-plugin-os-notify-note">{t('fileLabel')}</span>
            <span className="dsh-plugin-os-notify-path">{state.file}</span>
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
function createSettingsCard(store: SettingsStore, fallbackT: Translate): ComponentType<SlotProps> {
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

/** Install the card stylesheet for the lifetime of this module. */
function installStyles(): () => void {
  const style = window.document.createElement('style');
  style.setAttribute('data-plugin', 'dsh-plugin-os-notify');
  style.textContent = STYLES;
  window.document.head.append(style);
  return () => style.remove();
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'uiSession', 'uiSession.sessionStatus', 'sessions', 'uiWorkspace'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, DICT), 'os-notify: dictionaries');
  ctx.effect(installStyles, 'os-notify: styles');

  const store = createStore();
  const t = ctx.locale.bind(NS);
  void store.load();

  // A settings file edited on another machine or in another window is
  // re-read when this window regains focus.
  ctx.effect(() => {
    const refresh = () => void store.load();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, 'os-notify: settings refresh');

  ctx.effect(() => createEngine(ctx, store, t), 'os-notify: session notifications');

  // The Plugins settings page owns the section and appears only while a
  // plugin claims it; claim it here so the entry follows this plugin.
  // Without `dsh-plugin-settings-plugins` this inject never runs and the
  // plugin simply shows no settings.
  ctx.inject(['pluginSettings'], (scope) => {
    scope.effect(() => scope.pluginSettings.contribute(), 'os-notify: settings page claim');
  });

  // The page declares the card slot; this module adds one card to it.
  ctx.slots.inject(CARD_SLOT, () =>
    ctx.slots.register(
      { name: CARD_SLOT, id: 'os-notify', order: 10, locale: NS, label: () => t('cardTitle') },
      createSettingsCard(store, t),
    ),
  );
}
