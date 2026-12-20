window.__ModuleLoader__.load({
  id: "dsh-plugin-os-notify",
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

    // src/client.tsx
    var client_exports = {};
    __export(client_exports, {
      apply: () => apply,
      inject: () => inject
    });
    module.exports = __toCommonJS(client_exports);

    // src/constants.ts
    var NS = "os-notify";
    var ROUTE = "/api/dsh-plugin-os-notify/config";
    var CARD_SLOT = "settings.plugins.card";
    var DEFAULT_CONFIG = Object.freeze({
      turnEnd: true,
      approval: true,
      whenFocused: false,
      includeSubagents: false,
      sound: true
    });
    var TOGGLES = [
      { key: "turnEnd", label: "turnEndLabel", hint: "turnEndHint" },
      { key: "approval", label: "approvalLabel", hint: "approvalHint" },
      { key: "whenFocused", label: "focusedLabel", hint: "focusedHint" },
      { key: "includeSubagents", label: "subagentsLabel", hint: "subagentsHint" },
      { key: "sound", label: "soundLabel", hint: "soundHint" }
    ];

    // src/locales.ts
    var en = {
      cardTitle: "OS Notifications",
      turnEndLabel: "Enable Turn completion notifications",
      turnEndHint: "Any Session, when its turn ends.",
      approvalLabel: "Waiting for you",
      approvalHint: "A tool needs confirmation, a question arrived, or a plan needs review.",
      focusedLabel: "Notify when window is focused",
      focusedHint: "When on, notifications appear while you are looking at the app.",
      subagentsLabel: "Include subagent Sessions",
      subagentsHint: "Also notify for subagent and Agent Team work.",
      soundLabel: "Play the system sound",
      soundHint: "Use the notification sound of your operating system.",
      permissionDenied: "System notifications are blocked; allow them in the system settings.",
      permissionDefault: "System notifications are not allowed yet.",
      permissionUnsupported: "This window cannot show system notifications.",
      permissionNeeded: "Allow system notifications first.",
      requestPermission: "Allow notifications",
      testLabel: "Test notification",
      testHint: "Send one now to check that your system shows it.",
      test: "Send",
      testTitle: "DeepSeek Harness",
      testBody: "System notifications are working.",
      testSent: "Test notification sent.",
      turnEndBody: "Turn finished",
      waitingApproval: "Waiting for your confirmation",
      waitingQuestion: "Waiting for your answer",
      waitingPlan: "Waiting for your plan review",
      waitingGeneric: "Waiting for you",
      loadFailed: "Could not load the settings",
      saveFailed: "Could not save the setting",
      retry: "Retry"
    };
    var zh = {
      cardTitle: "系统通知",
      turnEndLabel: "启用回合完成通知",
      turnEndHint: "任一会话的回合结束时提醒。",
      approvalLabel: "等待你处理",
      approvalHint: "工具等待确认、出现提问，或方案等待审阅时提醒。",
      focusedLabel: "窗口聚焦时提醒",
      focusedHint: "开启时，正在查看应用时仍会提醒。",
      subagentsLabel: "包含子代理会话",
      subagentsHint: "子代理与 Agent Team 的回合也提醒。",
      soundLabel: "播放系统提示音",
      soundHint: "使用操作系统自带的通知声音。",
      permissionDenied: "系统通知被阻止；请在系统设置中允许。",
      permissionDefault: "系统通知尚未允许。",
      permissionUnsupported: "当前窗口不支持系统通知。",
      permissionNeeded: "请先允许系统通知。",
      requestPermission: "允许通知",
      testLabel: "测试通知",
      testHint: "立即发送一条，确认系统能够显示。",
      test: "发送",
      testTitle: "DeepSeek Harness",
      testBody: "系统通知工作正常。",
      testSent: "已发送测试通知。",
      turnEndBody: "回合结束",
      waitingApproval: "等待你确认",
      waitingQuestion: "等待你回答",
      waitingPlan: "等待你审阅方案",
      waitingGeneric: "等待你处理",
      loadFailed: "无法读取设置",
      saveFailed: "无法保存设置",
      retry: "重试"
    };

    // src/notifications.ts
    function shortId(sessionId) {
      const text = String(sessionId);
      const parts = text.split("-");
      const tail = parts[parts.length - 1];
      return tail === void 0 || tail === "" ? text.slice(0, 8) : tail.slice(0, 8);
    }
    function isAway() {
      const document = window.document;
      if (document.visibilityState === "hidden") return true;
      return typeof document.hasFocus === "function" && !document.hasFocus();
    }
    function showNotification(title, body, sessionId, config, ctx) {
      if (typeof Notification === "undefined") return;
      if (Notification.permission === "denied") return;
      let notification;
      try {
        notification = new Notification(title, {
          body,
          silent: config.sound !== true,
          tag: `dsh-plugin-os-notify-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        });
      } catch (error) {
        console.error("os-notify: showing a system notification failed", error);
        return;
      }
      notification.onclick = () => {
        try {
          window.focus();
        } catch {
        }
        if (typeof sessionId === "string" && sessionId !== "") {
          try {
            ctx.uiWorkspace?.openSession?.(sessionId);
          } catch {
          }
        }
        notification.close();
      };
    }
    function waitingBody(interaction, t) {
      switch (interaction?.kind) {
        case "approval":
          return t("waitingApproval");
        case "question":
          return t("waitingQuestion");
        case "plan-review":
          return t("waitingPlan");
        default:
          return t("waitingGeneric");
      }
    }
    function createEngine(ctx, store, t) {
      const status = ctx.uiSession.sessionStatus;
      const previous = /* @__PURE__ */ new Map();
      const tick = () => {
        const config = store.getSnapshot().config;
        const rows = ctx.sessions.list.getSnapshot().byId;
        const seen = /* @__PURE__ */ new Set();
        for (const [sessionId, entry] of status.getSnapshot()) {
          seen.add(sessionId);
          const row = rows[sessionId];
          if (row === void 0) continue;
          const before = previous.get(sessionId);
          const pendingKey = typeof entry.pendingInteraction?.key === "string" ? entry.pendingInteraction.key : void 0;
          previous.set(sessionId, { running: entry.running === true, pending: pendingKey });
          if (before === void 0) continue;
          if (row.origin === "subagent" && config.includeSubagents !== true) continue;
          if (config.whenFocused !== true && !isAway()) continue;
          const title = typeof row.displayTitle === "string" && row.displayTitle !== "" ? row.displayTitle : shortId(sessionId);
          if (before.running === true && entry.running !== true && config.turnEnd === true) {
            showNotification(title, t("turnEndBody"), sessionId, config, ctx);
          }
          if (pendingKey !== void 0 && pendingKey !== before.pending && config.approval === true) {
            showNotification(title, waitingBody(entry.pendingInteraction, t), sessionId, config, ctx);
          }
        }
        for (const sessionId of [...previous.keys()]) if (!seen.has(sessionId)) previous.delete(sessionId);
      };
      const unsubscribe = status.subscribe(tick);
      tick();
      return unsubscribe;
    }

    // src/settings-card.tsx
    var import_react = require("react");
    var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

    // src/errors.ts
    function errorMessage(error) {
      const record = error !== null && typeof error === "object" ? error : void 0;
      return String(record?.message ?? error);
    }

    // src/settings-card.tsx
    var import_jsx_runtime = require("react/jsx-runtime");
    function ToggleRow(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-rowText", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-labelText", children: props.label }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-hint", children: props.hint })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          import_dsh_client_ui_primitives.Switch,
          {
            checked: props.checked,
            label: props.label,
            disabled: props.disabled,
            onChange: (value) => props.onChange(value)
          }
        )
      ] });
    }
    function createSettingsBody(store, fallbackT) {
      return function OsNotificationsSettings(props) {
        const t = typeof props.t === "function" ? props.t : fallbackT;
        const state = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot);
        const [permission, setPermission] = (0, import_react.useState)(
          () => typeof Notification === "undefined" ? "unsupported" : Notification.permission
        );
        const [note, setNote] = (0, import_react.useState)("");
        const requestPermission = () => {
          try {
            Promise.resolve(Notification.requestPermission()).then(
              (next) => {
                setPermission(next);
                if (next === "granted") setNote("");
              },
              (error) => setNote(errorMessage(error))
            );
          } catch (error) {
            setNote(errorMessage(error));
          }
        };
        const test = () => {
          if (typeof Notification === "undefined") {
            setNote(t("permissionUnsupported"));
            return;
          }
          if (Notification.permission === "denied") {
            setNote(t("permissionDenied"));
            return;
          }
          if (Notification.permission !== "granted") {
            setNote(t("permissionNeeded"));
            return;
          }
          try {
            new Notification(t("testTitle"), {
              body: t("testBody"),
              silent: state.config.sound !== true,
              tag: `dsh-plugin-os-notify-test-${Date.now().toString(36)}`
            });
            setNote(t("testSent"));
          } catch (error) {
            setNote(errorMessage(error));
          }
        };
        const permissionText = permission === "denied" ? t("permissionDenied") : permission === "default" ? t("permissionDefault") : t("permissionUnsupported");
        const saveToggle = (key, value) => {
          const patch = {};
          patch[key] = value;
          void store.save(patch);
        };
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-settings", children: [
          TOGGLES.map((toggle) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            ToggleRow,
            {
              label: t(toggle.label),
              hint: t(toggle.hint),
              checked: state.config[toggle.key] === true,
              disabled: state.saving,
              onChange: (value) => saveToggle(toggle.key, value)
            },
            toggle.key
          )),
          permission === "granted" ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-statusText", children: permissionText }),
            permission === "default" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { size: "sm", variant: "primary", onClick: requestPermission, children: t("requestPermission") }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-rowText", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-labelText", children: t("testLabel") }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-hint", children: t("testHint") }),
              note === "" ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-note", role: "status", children: note })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { size: "sm", variant: "outline", onClick: test, children: t("test") })
          ] }),
          state.status === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-error", children: `${t("loadFailed")}: ${state.error}` }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { size: "sm", variant: "outline", onClick: () => void store.load(), children: t("retry") })
          ] }) : state.error === "" ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsh-plugin-os-notify-row", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-error", children: `${t("saveFailed")}: ${state.error}` }) })
        ] });
      };
    }
    function createSettingsCard(store, fallbackT) {
      const SettingsBody = createSettingsBody(store, fallbackT);
      return function OsNotificationsCard(props) {
        const t = typeof props.t === "function" ? props.t : fallbackT;
        const [open, setOpen] = (0, import_react.useState)(false);
        const bodyId = (0, import_react.useId)();
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: "dsh-plugin-os-notify-card", "aria-label": t("cardTitle"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
            "button",
            {
              type: "button",
              className: "dsh-plugin-os-notify-cardHead",
              "aria-expanded": open,
              "aria-controls": bodyId,
              onClick: () => setOpen((value) => !value),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-cardTitle", children: t("cardTitle") }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-chevron", "aria-hidden": "true", children: open ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconChevronRightOutlineRegular, { size: 16 }) })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { id: bodyId, className: "dsh-plugin-os-notify-cardBody", hidden: !open, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SettingsBody, { t }) })
        ] });
      };
    }

    // src/settings.ts
    function normalizeConfig(value) {
      const source = value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
      const flag = (key, fallback) => typeof source[key] === "boolean" ? source[key] : fallback;
      const settings = {
        turnEnd: flag("turnEnd", DEFAULT_CONFIG.turnEnd),
        approval: flag("approval", DEFAULT_CONFIG.approval),
        whenFocused: flag("whenFocused", DEFAULT_CONFIG.whenFocused),
        includeSubagents: flag("includeSubagents", DEFAULT_CONFIG.includeSubagents),
        sound: flag("sound", DEFAULT_CONFIG.sound)
      };
      if (typeof source.whenFocused !== "boolean" && typeof source.onlyWhenUnfocused === "boolean") {
        settings.whenFocused = !source.onlyWhenUnfocused;
      }
      return settings;
    }
    function createStore() {
      let state = { status: "loading", saving: false, config: { ...DEFAULT_CONFIG }, error: "" };
      const listeners = /* @__PURE__ */ new Set();
      const set = (patch) => {
        state = { ...state, ...patch };
        for (const listener of listeners) listener();
      };
      const request = async (init) => {
        const response = await fetch(ROUTE, {
          cache: "no-store",
          signal: AbortSignal.timeout(8e3),
          ...init,
          headers: { accept: "application/json", ...init?.headers }
        });
        const body = await response.json().catch(() => null);
        const record = body !== null && typeof body === "object" ? body : void 0;
        if (!response.ok || record === void 0 || record.ok !== true) {
          const message = record?.error;
          throw new Error(typeof message === "string" && message !== "" ? message : `HTTP ${response.status}`);
        }
        return record;
      };
      async function load() {
        if (state.saving) return;
        try {
          const body = await request();
          set({
            status: "ready",
            config: normalizeConfig(body.config),
            error: ""
          });
        } catch (error) {
          set({ status: "error", error: errorMessage(error) });
        }
      }
      async function save(patch) {
        const previous = state.config;
        const next = normalizeConfig({ ...previous, ...patch });
        set({ config: next, saving: true, error: "" });
        try {
          const body = await request({
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ config: next })
          });
          set({
            status: "ready",
            saving: false,
            config: normalizeConfig(body.config),
            error: ""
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
        save
      };
    }

    // src/client.tsx
    var inject = ["slots", "locale", "uiSession", "uiSession.sessionStatus", "sessions", "uiWorkspace"];
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), "os-notify: dictionaries");
      const store = createStore();
      const t = ctx.locale.bind(NS);
      void store.load();
      ctx.effect(() => {
        const refresh = () => void store.load();
        window.addEventListener("focus", refresh);
        return () => window.removeEventListener("focus", refresh);
      }, "os-notify: settings refresh");
      ctx.effect(() => createEngine(ctx, store, t), "os-notify: session notifications");
      ctx.inject(["pluginSettings"], (scope) => {
        scope.effect(() => scope.pluginSettings.contribute(), "os-notify: settings page claim");
      });
      ctx.slots.inject(
        CARD_SLOT,
        () => ctx.slots.register(
          { name: CARD_SLOT, id: "os-notify", order: 10, locale: NS, label: () => t("cardTitle") },
          createSettingsCard(store, t)
        )
      );
    }
    return module.exports;
  },
  meta: () => ({
    stylesheets: {
      "client.css": {
        text: () => "/* src/client.css */\n.dsh-plugin-os-notify-card {\n  box-sizing: border-box;\n  width: 100%;\n  min-width: 0;\n  padding: 0 16px;\n  border: 0.5px solid var(--dsw-alias-settings-card-stroke, rgba(128, 128, 128, 0.32));\n  border-radius: var(--dsw-radius-xl, 14px);\n  background: var(--dsw-alias-settings-card-fill, transparent);\n  overflow: hidden;\n}\n.dsh-plugin-os-notify-cardHead {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  width: calc(100% + 32px);\n  margin: 0 -16px;\n  padding: 16px;\n  border: 0;\n  background: none;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.dsh-plugin-os-notify-cardHead:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.08));\n}\n.dsh-plugin-os-notify-cardHead:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4a7dff));\n  outline-offset: -2px;\n}\n.dsh-plugin-os-notify-cardTitle {\n  flex: 1;\n  min-width: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 500;\n}\n.dsh-plugin-os-notify-chevron {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-tertiary, #6b7280);\n}\n.dsh-plugin-os-notify-cardBody {\n  display: flex;\n  flex-direction: column;\n  margin: 0 -16px;\n  padding: 0 16px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-os-notify-cardBody[hidden] {\n  display: none;\n}\n.dsh-plugin-os-notify-settings {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  min-width: 0;\n  font-size: 14px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary, #111417);\n}\n.dsh-plugin-os-notify-settings > * {\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-os-notify-settings > *:last-child {\n  border-bottom: none;\n}\n.dsh-plugin-os-notify-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n  padding: 16px 0;\n}\n.dsh-plugin-os-notify-rowText {\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n}\n.dsh-plugin-os-notify-labelText {\n  font-size: 14px;\n  line-height: 20px;\n}\n.dsh-plugin-os-notify-hint {\n  margin-top: 4px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-os-notify-statusText {\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-os-notify-note {\n  margin-top: 4px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary, #6b7280);\n}\n.dsh-plugin-os-notify-error {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-error-primary, #e5484d);\n}\n",
      },
    },
  }),
});
