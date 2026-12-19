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
    var import_react = require("react");
    var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
    var import_jsx_runtime = require("react/jsx-runtime");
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
    var en = {
      cardTitle: "OS Notifications",
      turnEndLabel: "Turn finished",
      turnEndHint: "Any Session, when its turn ends.",
      approvalLabel: "Waiting for you",
      approvalHint: "A tool needs confirmation, a question arrived, or a plan needs review.",
      focusedLabel: "Notify even when the window is focused",
      focusedHint: "Off: stay quiet while you are looking at the app.",
      subagentsLabel: "Include subagent Sessions",
      subagentsHint: "Also notify for subagent and Agent Team work.",
      soundLabel: "Play the system sound",
      soundHint: "Use the notification sound of your operating system.",
      permissionDenied: "System notifications are blocked; allow them in the system settings.",
      permissionDefault: "System notifications are not allowed yet.",
      permissionUnsupported: "This window cannot show system notifications.",
      permissionNeeded: "Allow system notifications first.",
      requestPermission: "Allow notifications",
      test: "Send a test notification",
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
      retry: "Retry",
      fileLabel: "Settings file"
    };
    var zh = {
      cardTitle: "\u7CFB\u7EDF\u901A\u77E5",
      turnEndLabel: "\u56DE\u5408\u7ED3\u675F\u901A\u77E5",
      turnEndHint: "\u4EFB\u4E00\u4F1A\u8BDD\u7684\u56DE\u5408\u7ED3\u675F\u65F6\u63D0\u9192\u3002",
      approvalLabel: "\u7B49\u5F85\u4F60\u5904\u7406",
      approvalHint: "\u5DE5\u5177\u7B49\u5F85\u786E\u8BA4\u3001\u51FA\u73B0\u63D0\u95EE\uFF0C\u6216\u65B9\u6848\u7B49\u5F85\u5BA1\u9605\u65F6\u63D0\u9192\u3002",
      focusedLabel: "\u7A97\u53E3\u805A\u7126\u65F6\u4E5F\u63D0\u9192",
      focusedHint: "\u5173\u95ED\u65F6\uFF0C\u6B63\u5728\u67E5\u770B\u5E94\u7528\u65F6\u4E0D\u6253\u6270\u3002",
      subagentsLabel: "\u5305\u542B\u5B50\u4EE3\u7406\u4F1A\u8BDD",
      subagentsHint: "\u5B50\u4EE3\u7406\u4E0E Agent Team \u7684\u56DE\u5408\u4E5F\u63D0\u9192\u3002",
      soundLabel: "\u64AD\u653E\u7CFB\u7EDF\u63D0\u793A\u97F3",
      soundHint: "\u4F7F\u7528\u64CD\u4F5C\u7CFB\u7EDF\u81EA\u5E26\u7684\u901A\u77E5\u58F0\u97F3\u3002",
      permissionDenied: "\u7CFB\u7EDF\u901A\u77E5\u88AB\u963B\u6B62\uFF1B\u8BF7\u5728\u7CFB\u7EDF\u8BBE\u7F6E\u4E2D\u5141\u8BB8\u3002",
      permissionDefault: "\u7CFB\u7EDF\u901A\u77E5\u5C1A\u672A\u5141\u8BB8\u3002",
      permissionUnsupported: "\u5F53\u524D\u7A97\u53E3\u4E0D\u652F\u6301\u7CFB\u7EDF\u901A\u77E5\u3002",
      permissionNeeded: "\u8BF7\u5148\u5141\u8BB8\u7CFB\u7EDF\u901A\u77E5\u3002",
      requestPermission: "\u5141\u8BB8\u901A\u77E5",
      test: "\u53D1\u9001\u6D4B\u8BD5\u901A\u77E5",
      testTitle: "DeepSeek Harness",
      testBody: "\u7CFB\u7EDF\u901A\u77E5\u5DE5\u4F5C\u6B63\u5E38\u3002",
      testSent: "\u5DF2\u53D1\u9001\u6D4B\u8BD5\u901A\u77E5\u3002",
      turnEndBody: "\u56DE\u5408\u7ED3\u675F",
      waitingApproval: "\u7B49\u5F85\u4F60\u786E\u8BA4",
      waitingQuestion: "\u7B49\u5F85\u4F60\u56DE\u7B54",
      waitingPlan: "\u7B49\u5F85\u4F60\u5BA1\u9605\u65B9\u6848",
      waitingGeneric: "\u7B49\u5F85\u4F60\u5904\u7406",
      loadFailed: "\u65E0\u6CD5\u8BFB\u53D6\u8BBE\u7F6E",
      saveFailed: "\u65E0\u6CD5\u4FDD\u5B58\u8BBE\u7F6E",
      retry: "\u91CD\u8BD5",
      fileLabel: "\u8BBE\u7F6E\u6587\u4EF6"
    };
    var DICT = { en, zh };
    var TOGGLES = [
      { key: "turnEnd", label: "turnEndLabel", hint: "turnEndHint" },
      { key: "approval", label: "approvalLabel", hint: "approvalHint" },
      { key: "whenFocused", label: "focusedLabel", hint: "focusedHint" },
      { key: "includeSubagents", label: "subagentsLabel", hint: "subagentsHint" },
      { key: "sound", label: "soundLabel", hint: "soundHint" }
    ];
    var STYLES = [
      // One expandable card, shaped like a General Settings card: 16px side
      // padding, a heading row that folds the rest, and 16px-padded rows.
      ".dsh-plugin-os-notify-card{box-sizing:border-box;width:100%;min-width:0;padding:0 16px;border:.5px solid var(--dsw-alias-settings-card-stroke,rgba(128,128,128,.32));border-radius:var(--dsw-radius-xl,14px);background:var(--dsw-alias-settings-card-fill,transparent);overflow:hidden;}",
      // A button keeps its intrinsic width even when laid out as a flex block, so
      // the heading states its width: full-bleed through the card's 16px padding,
      // with the title and chevron landing on the same edges as the rows.
      ".dsh-plugin-os-notify-cardHead{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:calc(100% + 32px);margin:0 -16px;padding:16px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;}",
      ".dsh-plugin-os-notify-cardHead:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.08));}",
      ".dsh-plugin-os-notify-cardHead:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#4a7dff));outline-offset:-2px;}",
      ".dsh-plugin-os-notify-cardTitle{flex:1;min-width:0;font-size:14px;line-height:20px;font-weight:500;}",
      ".dsh-plugin-os-notify-chevron{display:inline-flex;flex:none;color:var(--dsw-alias-label-tertiary,#6b7280);}",
      // The heading's hover band runs edge to edge, so the divider under it must
      // too: negative side margins widen the body to the card's padding box while
      // its padding keeps the rows on the same 16px inset as the heading text.
      ".dsh-plugin-os-notify-cardBody{display:flex;flex-direction:column;margin:0 -16px;padding:0 16px;border-top:.5px solid var(--dsw-alias-border-l2,rgba(128,128,128,.18));}",
      ".dsh-plugin-os-notify-cardBody[hidden]{display:none;}",
      // The card's settings: one ruled row each, like the shipped settings cards.
      ".dsh-plugin-os-notify-settings{display:flex;flex-direction:column;width:100%;min-width:0;font-size:14px;line-height:20px;color:var(--dsw-alias-label-primary,#111417);}",
      ".dsh-plugin-os-notify-settings>*{border-bottom:.5px solid var(--dsw-alias-border-l2,rgba(128,128,128,.18));}",
      ".dsh-plugin-os-notify-settings>*:last-child{border-bottom:none;}",
      ".dsh-plugin-os-notify-row{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:16px 0;}",
      ".dsh-plugin-os-notify-rowText{display:flex;flex-direction:column;min-width:0;}",
      ".dsh-plugin-os-notify-labelText{font-size:14px;line-height:20px;}",
      ".dsh-plugin-os-notify-hint{margin-top:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563);}",
      ".dsh-plugin-os-notify-statusText{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563);}",
      ".dsh-plugin-os-notify-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#6b7280);}",
      ".dsh-plugin-os-notify-error{font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary,#e5484d);}",
      ".dsh-plugin-os-notify-footer{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:16px 0;}",
      ".dsh-plugin-os-notify-path{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#6b7280);overflow-wrap:anywhere;}"
    ].join("");
    function shortId(sessionId) {
      const text = String(sessionId);
      const parts = text.split("-");
      const tail = parts[parts.length - 1];
      return tail === void 0 || tail === "" ? text.slice(0, 8) : tail.slice(0, 8);
    }
    function errorMessage(error) {
      const record = error !== null && typeof error === "object" ? error : void 0;
      return String(record?.message ?? error);
    }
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
      let state = { status: "loading", saving: false, config: { ...DEFAULT_CONFIG }, file: "", error: "" };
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
            file: typeof body.file === "string" ? body.file : "",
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
            file: typeof body.file === "string" ? body.file : state.file,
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
              (next) => setPermission(next),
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
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-note", children: note }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { size: "sm", variant: "outline", onClick: test, children: t("test") })
          ] }),
          state.status === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-error", children: `${t("loadFailed")}: ${state.error}` }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { size: "sm", variant: "outline", onClick: () => void store.load(), children: t("retry") })
          ] }) : state.error === "" ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsh-plugin-os-notify-row", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-error", children: `${t("saveFailed")}: ${state.error}` }) }),
          state.file === "" ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-os-notify-footer", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-note", children: t("fileLabel") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsh-plugin-os-notify-path", children: state.file })
          ] })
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
    function installStyles() {
      const style = window.document.createElement("style");
      style.setAttribute("data-plugin", "dsh-plugin-os-notify");
      style.textContent = STYLES;
      window.document.head.append(style);
      return () => style.remove();
    }
    var inject = ["slots", "locale", "uiSession", "uiSession.sessionStatus", "sessions", "uiWorkspace"];
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, DICT), "os-notify: dictionaries");
      ctx.effect(installStyles, "os-notify: styles");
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
});
