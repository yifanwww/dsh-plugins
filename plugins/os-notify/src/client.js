/**
 * Browser half of dsh-plugin-os-notify.
 *
 * Two contributions, both in this one module:
 *
 *   - `settings.section` — the **Plugins** page of the Settings panel. It hosts
 *     one expandable card per plugin, and this module contributes the **OS
 *     Notifications** card: five toggles, a permission line, and a test
 *     notification. It saves through the Host's single authenticated route, so
 *     the file is shared by Web and Desktop.
 *   - a notification engine — watches the Session status map and fires one
 *     operating-system notification when a turn finishes or a Session starts
 *     waiting for the user.
 *
 * The engine keeps no timer and no polling: `uiSession.sessionStatus` is an
 * observable snapshot, and one `subscribe` covers every Session. The first
 * snapshot only records state, so opening the page never replays old turns.
 *
 * Only module-table entries may be required here: React and the shared UI
 * primitives, so the card uses the same controls as the shipped settings pages.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-os-notify',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const {
      Button,
      IconChevronDownOutlineRegular,
      IconChevronRightOutlineRegular,
      IconCordisPluginOutlineMedium,
      Switch,
    } = require('@deepseek-ai/dsh-client-ui-primitives');

    const NS = 'os-notify';
    const ROUTE = '/api/dsh-plugin-os-notify/config';
    /** The Settings section this module owns; its cards live in the child slot below it. */
    const SECTION = 'plugin-settings';
    /** The list of expandable cards on the Plugins settings page. */
    const CARD_SLOT = 'settings.plugins.card';

    /** Mirrors the Host defaults; the engine still runs before the file loads. */
    const DEFAULT_CONFIG = {
      turnEnd: true,
      approval: true,
      onlyWhenUnfocused: true,
      includeSubagents: false,
      sound: true,
    };

    const DICT = {
      en: {
        pluginsNav: 'Plugins',
        cardTitle: 'OS Notifications',
        turnEndLabel: 'Turn finished',
        turnEndHint: 'Any Session, when its turn ends.',
        approvalLabel: 'Waiting for you',
        approvalHint: 'A tool needs confirmation, a question arrived, or a plan needs review.',
        unfocusedLabel: 'Only when the window is not focused',
        unfocusedHint: 'Stay quiet while you are looking at the app.',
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
      },
      zh: {
        pluginsNav: '插件',
        cardTitle: '系统通知',
        turnEndLabel: '回合结束通知',
        turnEndHint: '任一会话的回合结束时提醒。',
        approvalLabel: '等待你处理',
        approvalHint: '工具等待确认、出现提问，或方案等待审阅时提醒。',
        unfocusedLabel: '仅在窗口未聚焦时提醒',
        unfocusedHint: '正在查看应用时不打扰。',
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
      },
    };

    const TOGGLES = [
      { key: 'turnEnd', label: 'turnEndLabel', hint: 'turnEndHint' },
      { key: 'approval', label: 'approvalLabel', hint: 'approvalHint' },
      { key: 'onlyWhenUnfocused', label: 'unfocusedLabel', hint: 'unfocusedHint' },
      { key: 'includeSubagents', label: 'subagentsLabel', hint: 'subagentsHint' },
      { key: 'sound', label: 'soundLabel', hint: 'soundHint' },
    ];

    const STYLES = [
      // Settings → Plugins: the page and its list of cards.
      '.dsh-plugin-os-notify-section{display:flex;flex-direction:column;gap:28px;width:100%;max-width:720px;min-width:0;padding:8px 0;color:var(--dsw-alias-label-primary,#111417);}',
      '.dsh-plugin-os-notify-pageTitle{margin:0 0 -4px;font-size:18px;line-height:28px;font-weight:500;}',
      '.dsh-plugin-os-notify-cards{display:flex;flex-direction:column;gap:12px;width:100%;min-width:0;}',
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
    function shortId(sessionId) {
      const text = String(sessionId);
      const parts = text.split('-');
      const tail = parts[parts.length - 1];
      return tail === undefined || tail === '' ? text.slice(0, 8) : tail.slice(0, 8);
    }

    /** Coerce one stored or loaded value into complete settings. */
    function normalizeConfig(value) {
      const source = value !== null && typeof value === 'object' ? value : {};
      const settings = {};
      for (const [key, fallback] of Object.entries(DEFAULT_CONFIG)) {
        settings[key] = typeof source[key] === 'boolean' ? source[key] : fallback;
      }
      return settings;
    }

    /**
     * Settings state shared by the page and the engine.
     *
     * Writes are optimistic — the checkbox flips immediately, then the Host
     * confirms — and roll back to the previous settings when the write fails,
     * so the UI never claims a value the file does not hold.
     */
    function createStore() {
      let state = { status: 'loading', saving: false, config: { ...DEFAULT_CONFIG }, file: '', error: '' };
      const listeners = new Set();

      const set = (patch) => {
        state = { ...state, ...patch };
        for (const listener of listeners) listener();
      };

      const request = async (init) => {
        const response = await fetch(ROUTE, {
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
          ...init,
          headers: { accept: 'application/json', ...init?.headers },
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || body === null || body.ok !== true) {
          throw new Error(
            typeof body?.error === 'string' && body.error !== '' ? body.error : `HTTP ${response.status}`,
          );
        }
        return body;
      };

      async function load() {
        if (state.saving) return;
        try {
          const body = await request(undefined);
          set({
            status: 'ready',
            config: normalizeConfig(body.config),
            file: typeof body.file === 'string' ? body.file : '',
            error: '',
          });
        } catch (error) {
          set({ status: 'error', error: String(error?.message ?? error) });
        }
      }

      async function save(patch) {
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
          set({ config: previous, saving: false, error: String(error?.message ?? error) });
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
    function isAway() {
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
    function showNotification(title, body, sessionId, config, ctx) {
      if (typeof Notification === 'undefined') return;
      if (Notification.permission === 'denied') return;
      let notification;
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
        } catch (error) {
          // A window hidden to the tray may refuse focus; the notification
          // still opened the Session below.
        }
        if (typeof sessionId === 'string' && sessionId !== '') {
          try {
            ctx.uiWorkspace?.openSession?.(sessionId);
          } catch (error) {
            // The Session may have been archived or removed.
          }
        }
        notification.close();
      };
    }

    /** Localized body for one pending interaction. */
    function waitingBody(interaction, t) {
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
    function createEngine(ctx, store, t) {
      const status = ctx.uiSession.sessionStatus;
      const previous = new Map();

      const tick = () => {
        const config = store.getSnapshot().config;
        const rows = ctx.sessions.list.getSnapshot().byId;
        const seen = new Set();
        for (const [sessionId, entry] of status.getSnapshot()) {
          seen.add(sessionId);
          const row = rows[sessionId];
          if (row === undefined) continue;
          const before = previous.get(sessionId);
          const pendingKey =
            typeof entry.pendingInteraction?.key === 'string' ? entry.pendingInteraction.key : undefined;
          previous.set(sessionId, { running: entry.running === true, pending: pendingKey });
          if (before === undefined) continue;
          if (row.origin === 'subagent' && config.includeSubagents !== true) continue;
          if (config.onlyWhenUnfocused === true && !isAway()) continue;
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
    function ToggleRow(props) {
      return h(
        'div',
        { className: 'dsh-plugin-os-notify-row' },
        h(
          'div',
          { className: 'dsh-plugin-os-notify-rowText' },
          h('span', { className: 'dsh-plugin-os-notify-labelText' }, props.label),
          h('span', { className: 'dsh-plugin-os-notify-hint' }, props.hint),
        ),
        h(Switch, {
          checked: props.checked,
          label: props.label,
          disabled: props.disabled,
          onChange: (value) => props.onChange(value),
        }),
      );
    }

    /**
     * The settings inside the OS Notifications card.
     *
     * The permission line matters because the browser surface cannot show a
     * notification before a user gesture asks for it; on Desktop Electron
     * grants the window up front, so the line just confirms it.
     */
    function createSettingsBody(store, fallbackT) {
      return function OsNotificationsSettings(props) {
        const t = typeof props.t === 'function' ? props.t : fallbackT;
        const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
        const [permission, setPermission] = React.useState(() =>
          typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
        );
        const [note, setNote] = React.useState('');

        const requestPermission = () => {
          try {
            Promise.resolve(Notification.requestPermission()).then(
              (next) => setPermission(next),
              (error) => setNote(String(error?.message ?? error)),
            );
          } catch (error) {
            setNote(String(error?.message ?? error));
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
            setNote(String(error?.message ?? error));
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

        return h(
          'div',
          { className: 'dsh-plugin-os-notify-settings' },
          TOGGLES.map((toggle) =>
            h(ToggleRow, {
              key: toggle.key,
              label: t(toggle.label),
              hint: t(toggle.hint),
              checked: state.config[toggle.key] === true,
              disabled: state.saving,
              onChange: (value) => store.save({ [toggle.key]: value }),
            }),
          ),
          permission === 'granted'
            ? null
            : h(
                'div',
                { className: 'dsh-plugin-os-notify-row' },
                h('span', { className: 'dsh-plugin-os-notify-statusText' }, permissionText),
                permission === 'default'
                  ? h(Button, { size: 'sm', variant: 'primary', onClick: requestPermission }, t('requestPermission'))
                  : null,
              ),
          h(
            'div',
            { className: 'dsh-plugin-os-notify-row' },
            h('span', { className: 'dsh-plugin-os-notify-note' }, note),
            h(Button, { size: 'sm', variant: 'outline', onClick: test }, t('test')),
          ),
          state.status === 'error'
            ? h(
                'div',
                { className: 'dsh-plugin-os-notify-row' },
                h('span', { className: 'dsh-plugin-os-notify-error' }, `${t('loadFailed')}: ${state.error}`),
                h(Button, { size: 'sm', variant: 'outline', onClick: () => store.load() }, t('retry')),
              )
            : state.error === ''
              ? null
              : h(
                  'div',
                  { className: 'dsh-plugin-os-notify-row' },
                  h('span', { className: 'dsh-plugin-os-notify-error' }, `${t('saveFailed')}: ${state.error}`),
                ),
          state.file === ''
            ? null
            : h(
                'div',
                { className: 'dsh-plugin-os-notify-footer' },
                h('span', { className: 'dsh-plugin-os-notify-note' }, t('fileLabel')),
                h('span', { className: 'dsh-plugin-os-notify-path' }, state.file),
              ),
        );
      };
    }

    /** The Plugins navigation glyph beside the Settings rail entry. */
    function PluginsIcon(props) {
      return h(IconCordisPluginOutlineMedium, { size: typeof props.size === 'number' ? props.size : 16 });
    }

    /**
     * One expandable settings card: its heading folds the settings, which stay
     * mounted while folded so a permission request or a test notice survives.
     */
    function createSettingsCard(store, fallbackT) {
      const SettingsBody = createSettingsBody(store, fallbackT);
      return function OsNotificationsCard(props) {
        const t = typeof props.t === 'function' ? props.t : fallbackT;
        const [open, setOpen] = React.useState(false);
        const bodyId = React.useId();
        return h(
          'section',
          { className: 'dsh-plugin-os-notify-card', 'aria-label': t('cardTitle') },
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-plugin-os-notify-cardHead',
              'aria-expanded': open,
              'aria-controls': bodyId,
              onClick: () => setOpen((value) => !value),
            },
            h('span', { className: 'dsh-plugin-os-notify-cardTitle' }, t('cardTitle')),
            h(
              'span',
              { className: 'dsh-plugin-os-notify-chevron', 'aria-hidden': 'true' },
              h(open ? IconChevronDownOutlineRegular : IconChevronRightOutlineRegular, { size: 16 }),
            ),
          ),
          h('div', { id: bodyId, className: 'dsh-plugin-os-notify-cardBody', hidden: !open }, h(SettingsBody, { t })),
        );
      };
    }

    /**
     * The Settings → Plugins page: every card registered into the child slot,
     * in registration order. Other plugins may contribute their own cards.
     */
    function PluginsSection(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key;
      return h(
        'div',
        { className: 'dsh-plugin-os-notify-section' },
        h('h2', { className: 'dsh-plugin-os-notify-pageTitle' }, t('pluginsNav')),
        h('div', { className: 'dsh-plugin-os-notify-cards' }, props.renderSlot(CARD_SLOT, {})),
      );
    }

    /** Install the card stylesheet for the lifetime of this module. */
    function installStyles() {
      const style = window.document.createElement('style');
      style.setAttribute('data-plugin', 'dsh-plugin-os-notify');
      style.textContent = STYLES;
      window.document.head.append(style);
      return () => style.remove();
    }

    return {
      /** Services this module needs before it is applied. */
      inject: ['slots', 'locale', 'uiSession', 'uiSession.sessionStatus', 'sessions', 'uiWorkspace'],
      apply(ctx) {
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

        // Settings gains a Plugins section that hosts one expandable card per
        // plugin; this module contributes the OS Notifications card.
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            {
              name: 'settings.section',
              id: SECTION,
              order: 30,
              locale: NS,
              label: () => t('pluginsNav'),
              children: { [CARD_SLOT]: { kind: 'list', scope: 'root' } },
            },
            PluginsSection,
          ),
        );
        ctx.slots.inject(CARD_SLOT, () =>
          ctx.slots.register(
            { name: CARD_SLOT, id: 'os-notify', locale: NS, label: () => t('cardTitle') },
            createSettingsCard(store, t),
          ),
        );
        ctx.slots.inject('settings.section.icon', () =>
          ctx.slots.register({ name: 'settings.section.icon', id: SECTION }, PluginsIcon),
        );
      },
    };
  },
});
