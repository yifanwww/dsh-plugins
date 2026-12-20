window.__ModuleLoader__.load({
  id: "dsh-plugin-composer-focus",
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
    var TYPING_SURFACES = [
      "input",
      "textarea",
      "select",
      '[contenteditable]:not([contenteditable="false"])',
      '[role="textbox"]',
      '[role="combobox"]',
      '[role="listbox"]',
      '[role="menu"]',
      '[role="tree"]',
      '[role="grid"]',
      ".xterm"
    ].join(", ");
    var MODAL_LAYERS = '[data-shortcut-modal], [aria-modal="true"]';
    function startsTyping(event) {
      if (event.key === "Process" || event.keyCode === 229) return true;
      return typeof event.key === "string" && event.key.length === 1 && event.key !== " ";
    }
    function hasClosest(node) {
      return node != null && "closest" in node && typeof node.closest === "function";
    }
    function eventElement(event) {
      const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
      return path.find(hasClosest) ?? null;
    }
    function focusInput(input) {
      try {
        input.focus();
      } catch (error) {
        console.error("composer-focus: focusing the message input failed", error);
      }
    }
    function mainSessionInput(ctx) {
      const binding = ctx.uiSession.adapter.current.getSnapshot();
      if (binding.ctx === void 0) return void 0;
      return ctx.conversation.input.for(binding.ctx);
    }
    function focusWhenTyping(ctx, event) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!startsTyping(event)) return;
      const target = eventElement(event);
      if (target !== null && target.closest(TYPING_SURFACES) !== null) return;
      const document = window.document;
      if (typeof document?.querySelector === "function" && document.querySelector(MODAL_LAYERS) !== null) return;
      const layout = ctx.get("layout");
      const panel = layout?.panelInfo?.getSnapshot?.()?.activePanelId;
      if (panel !== void 0 && panel !== null) return;
      let input;
      try {
        input = mainSessionInput(ctx);
      } catch (error) {
        console.error("composer-focus: cannot resolve the message input", error);
        return;
      }
      if (input !== void 0) focusInput(input);
    }
    var inject = ["conversation", "uiSession"];
    function apply(ctx) {
      ctx.effect(() => {
        const onKeyDown = (event) => {
          focusWhenTyping(ctx, event);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
      }, "composer-focus: type to focus");
    }
    return module.exports;
  },
});
