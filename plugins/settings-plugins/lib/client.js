window.__ModuleLoader__.load({
  id: "dsh-plugin-settings-plugins",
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
    var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
    var import_jsx_runtime = require("react/jsx-runtime");
    var NS = "settings-plugins";
    var SECTION = "plugin-settings";
    var CARD_SLOT = "settings.plugins.card";
    var DICT = {
      en: { nav: "Plugins" },
      zh: { nav: "插件" }
    };
    function PluginsSection(props) {
      const t = typeof props.t === "function" ? props.t : (key) => key;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-plugin-settings-plugins-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: "dsh-plugin-settings-plugins-pageTitle", children: t("nav") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsh-plugin-settings-plugins-cards", children: props.renderSlot(CARD_SLOT, {}) })
      ] });
    }
    function PluginsIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconCordisPluginOutlineMedium, { size: typeof props.size === "number" ? props.size : 16 });
    }
    var inject = ["slots", "locale"];
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, DICT), "settings-plugins: dictionaries");
      const t = ctx.locale.bind(NS);
      let contributors = 0;
      let sectionInjection;
      const show = () => {
        if (contributors === 0 || sectionInjection !== void 0) return;
        sectionInjection = ctx.slots.inject(
          "settings.section",
          () => ctx.slots.register(
            {
              name: "settings.section",
              id: SECTION,
              order: 30,
              locale: NS,
              label: () => t("nav"),
              children: { [CARD_SLOT]: { kind: "list", scope: "root" } }
            },
            PluginsSection
          )
        );
      };
      const hide = () => {
        if (contributors > 0 || sectionInjection === void 0) return;
        sectionInjection();
        sectionInjection = void 0;
      };
      ctx.provide("pluginSettings", {
        /**
         * Claim the Plugins page for one contributing plugin.
         * @returns the disposer that withdraws this claim.
         */
        contribute() {
          contributors += 1;
          show();
          let withdrawn = false;
          return () => {
            if (withdrawn) return;
            withdrawn = true;
            contributors -= 1;
            hide();
          };
        }
      });
      ctx.slots.inject(
        "settings.section.icon",
        () => ctx.slots.register({ name: "settings.section.icon", id: SECTION }, PluginsIcon)
      );
    }
    return module.exports;
  },
  meta: () => ({
    stylesheets: {
      "client.css": {
        text: () => "/* src/client.css */\n.dsh-plugin-settings-plugins-section {\n  display: flex;\n  flex-direction: column;\n  gap: 28px;\n  width: 100%;\n  max-width: 720px;\n  min-width: 0;\n  padding: 8px 0;\n  color: var(--dsw-alias-label-primary, #111417);\n}\n.dsh-plugin-settings-plugins-pageTitle {\n  margin: 0 0 -4px;\n  font-size: 18px;\n  line-height: 28px;\n  font-weight: 500;\n}\n.dsh-plugin-settings-plugins-cards {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  width: 100%;\n  min-width: 0;\n}\n",
      },
    },
  }),
});
