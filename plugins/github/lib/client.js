// @generated from src/client.tsx by scripts/build-client.mjs — do not edit by hand.
window.__ModuleLoader__.load({
  id: "dsh-plugin-github",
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
    var import_jsx_runtime = require("react/jsx-runtime");
    var NS = "dsh-plugin-github";
    var PANEL_ID = "github";
    var ROUTES = Object.freeze({
      state: "api/dsh-plugin-github/state",
      settings: "api/dsh-plugin-github/settings",
      items: "api/dsh-plugin-github/items",
      detail: "api/dsh-plugin-github/detail"
    });
    var C = (name) => `dsh-plugin-github-${name}`;
    var BLOCKED_TAGS = /* @__PURE__ */ new Set([
      "script",
      "style",
      "iframe",
      "frame",
      "frameset",
      "object",
      "embed",
      "form",
      "input",
      "button",
      "textarea",
      "select",
      "option",
      "link",
      "meta",
      "base",
      "svg",
      "math",
      "video",
      "audio",
      "source",
      "track",
      "canvas",
      "template",
      "noscript"
    ]);
    var ALLOWED_ATTRIBUTES = /* @__PURE__ */ new Set([
      "href",
      "src",
      "alt",
      "title",
      "colspan",
      "rowspan",
      "start",
      "align",
      "lang",
      "dir",
      "width",
      "height"
    ]);
    var GITHUB_MARK_PATH = "M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656";
    var en = {
      panel: "GitHub",
      title: "GitHub",
      refresh: "Refresh",
      refreshing: "Refreshing\u2026",
      settings: "Settings",
      retry: "Retry",
      loadingSettings: "Loading GitHub settings\u2026",
      setupTitle: "Connect GitHub",
      setupIntro: "Read issues and pull requests from selected repositories. This view is read-only for now.",
      tokenField: "Fine-grained token",
      tokenOptional: "Use a different token",
      tokenPlaceholder: "github_pat_\u2026",
      tokenStored: "A token is stored in DSH.",
      tokenFromGh: "Using the token from the signed-in GitHub CLI (gh).",
      tokenFromEnv: "The host environment provides a token:",
      tokenMissing: "No token is configured.",
      tokenStoreUnavailable: "DSH\u2019s credential store is unavailable, so a token can only come from GITHUB_TOKEN or GH_TOKEN in the host environment.",
      tokenHelp: "Use a fine-grained token with repository access to these repositories and Read-only access to Issues and Pull requests. GitHub adds Metadata access automatically.",
      createToken: "Create a fine-grained token",
      repositoriesField: "Repositories",
      repositoriesPlaceholder: "octocat/hello-world",
      repositoriesHelp: "One per line or comma-separated. GitHub URLs also work.",
      save: "Save",
      saving: "Saving\u2026",
      cancel: "Cancel",
      removeToken: "Remove stored token",
      needRepositories: "Add at least one repository.",
      needToken: "Add a token.",
      scopeGroupLabel: "Scope",
      scopeAll: "All",
      scopeNeeds: "Needs me",
      scopeNeedsHint: "Assigned to you or awaiting your review",
      filterType: "Item type",
      kindAll: "All types",
      kindIssue: "Issues",
      kindPull: "Pull requests",
      filterState: "State",
      stateOpen: "Open",
      stateClosed: "Closed",
      stateMerged: "Merged",
      stateAll: "Open and closed",
      filterSearch: "Filter items",
      searchPlaceholder: "Filter by title, number, or author",
      listLabel: "Issues and pull requests",
      loadingItems: "Loading issues and pull requests\u2026",
      loadingDetail: "Loading the item\u2026",
      refreshed: "Refreshed",
      staleResults: "Showing the previous results.",
      emptyAllTitle: "No items to show",
      emptyAll: "No issues or pull requests match these filters.",
      emptyNeedsTitle: "Nothing needs you",
      emptyNeeds: "No assigned items or review requests match these filters.",
      emptyViewer: 'GitHub did not report the signed-in user, so "Needs me" cannot be checked.',
      selectItem: "Select an issue or pull request to read it.",
      openOnGitHub: "Open on GitHub",
      back: "Back to the list",
      noDescription: "No description.",
      comments: "Comments",
      noComments: "No comments.",
      commentsUnavailable: "Comments could not be loaded.",
      commentsTruncated: "Showing the first 100 comments. Open the item on GitHub for the full thread.",
      truncated: "Showing at most the 100 most recently updated issues and pull requests from each repository.",
      updated: "Updated",
      labels: "Labels",
      assignees: "Assignees",
      files: "files",
      draft: "Draft",
      reviewRequested: "Review requested",
      assigned: "Assigned",
      untitled: "Untitled",
      "error.token-missing": "Add a GitHub token in Settings.",
      "error.repositories-missing": "Add at least one repository in Settings.",
      "error.token-unauthenticated": "GitHub rejected the token. Check that it is valid and not expired.",
      "error.forbidden": "The token cannot access this repository. It needs Read-only access to Issues and Pull requests.",
      "error.not-found": "GitHub could not find that repository or item with this token. Check the name and the token\u2019s repository access.",
      "error.rate-limited": "GitHub\u2019s API rate limit was reached. Try again later.",
      rateLimitedUntil: "The limit resets at",
      "error.network": "Could not reach GitHub. Check the network connection.",
      "error.timeout": "GitHub took too long to answer. Try again.",
      "error.github-error": "GitHub returned an error.",
      "error.cancelled": "The request was cancelled.",
      "error.invalid-request": "The request was not valid.",
      "error.invalid-settings": "The settings request was not valid.",
      "error.invalid-repositories": "These repositories are not valid:",
      "error.invalid-token": "The token is empty or contains characters that cannot be used.",
      "error.invalid-repo": "That repository is not configured.",
      "error.invalid-number": "That item number is not valid.",
      "error.invalid-state": "That state filter is not valid.",
      "error.too-many-repositories": "At most 20 repositories are supported here.",
      "error.credentials-unavailable": "DSH\u2019s credential store is unavailable. Set GITHUB_TOKEN or GH_TOKEN in the host environment instead.",
      "error.credentials-error": "Could not read or write the DSH credential store.",
      "error.storage-error": "Could not read or write the plugin\u2019s settings file.",
      "error.internal": "Unexpected plugin error."
    };
    var zh = {
      panel: "GitHub",
      title: "GitHub",
      refresh: "\u5237\u65B0",
      refreshing: "\u5237\u65B0\u4E2D\u2026",
      settings: "\u8BBE\u7F6E",
      retry: "\u91CD\u8BD5",
      loadingSettings: "\u6B63\u5728\u52A0\u8F7D GitHub \u8BBE\u7F6E\u2026",
      setupTitle: "\u8FDE\u63A5 GitHub",
      setupIntro: "\u67E5\u770B\u6240\u9009\u4ED3\u5E93\u4E2D\u7684 Issue \u548C Pull request\u3002\u76EE\u524D\u4E3A\u53EA\u8BFB\u89C6\u56FE\u3002",
      tokenField: "\u7EC6\u7C92\u5EA6\u4EE4\u724C",
      tokenOptional: "\u4F7F\u7528\u5176\u4ED6\u4EE4\u724C",
      tokenPlaceholder: "github_pat_\u2026",
      tokenStored: "\u4EE4\u724C\u5DF2\u4FDD\u5B58\u5728 DSH \u4E2D\u3002",
      tokenFromGh: "\u6B63\u5728\u4F7F\u7528\u5DF2\u767B\u5F55\u7684 GitHub CLI\uFF08gh\uFF09\u63D0\u4F9B\u7684\u4EE4\u724C\u3002",
      tokenFromEnv: "\u4E3B\u673A\u73AF\u5883\u53D8\u91CF\u63D0\u4F9B\u4E86\u4EE4\u724C\uFF1A",
      tokenMissing: "\u5C1A\u672A\u914D\u7F6E\u4EE4\u724C\u3002",
      tokenStoreUnavailable: "DSH \u7684\u51ED\u636E\u5B58\u50A8\u4E0D\u53EF\u7528\uFF0C\u53EA\u80FD\u4F7F\u7528\u4E3B\u673A\u73AF\u5883\u4E2D\u7684 GITHUB_TOKEN \u6216 GH_TOKEN\u3002",
      tokenHelp: "\u4F7F\u7528\u4E00\u4E2A\u53EF\u8BBF\u95EE\u8FD9\u4E9B\u4ED3\u5E93\u3001\u5E76\u62E5\u6709 Issue \u548C Pull request \u53EA\u8BFB\u6743\u9650\u7684\u7EC6\u7C92\u5EA6\u4EE4\u724C\u3002GitHub \u4F1A\u81EA\u52A8\u9644\u5E26 Metadata \u6743\u9650\u3002",
      createToken: "\u521B\u5EFA\u7EC6\u7C92\u5EA6\u4EE4\u724C",
      repositoriesField: "\u4ED3\u5E93",
      repositoriesPlaceholder: "octocat/hello-world",
      repositoriesHelp: "\u6BCF\u884C\u4E00\u4E2A\u6216\u7528\u9017\u53F7\u5206\u9694\uFF0C\u4E5F\u53EF\u4EE5\u586B\u5199 GitHub \u5730\u5740\u3002",
      save: "\u4FDD\u5B58",
      saving: "\u4FDD\u5B58\u4E2D\u2026",
      cancel: "\u53D6\u6D88",
      removeToken: "\u79FB\u9664\u5DF2\u4FDD\u5B58\u7684\u4EE4\u724C",
      needRepositories: "\u81F3\u5C11\u6DFB\u52A0\u4E00\u4E2A\u4ED3\u5E93\u3002",
      needToken: "\u8BF7\u586B\u5199\u4EE4\u724C\u3002",
      scopeGroupLabel: "\u8303\u56F4",
      scopeAll: "\u5168\u90E8",
      scopeNeeds: "\u9700\u8981\u6211\u5904\u7406",
      scopeNeedsHint: "\u5206\u914D\u7ED9\u4F60\u6216\u6B63\u5728\u7B49\u5F85\u4F60\u8BC4\u5BA1",
      filterType: "\u6761\u76EE\u7C7B\u578B",
      kindAll: "\u5168\u90E8\u7C7B\u578B",
      kindIssue: "Issue",
      kindPull: "Pull request",
      filterState: "\u72B6\u6001",
      stateOpen: "\u5F00\u542F",
      stateClosed: "\u5DF2\u5173\u95ED",
      stateMerged: "\u5DF2\u5408\u5E76",
      stateAll: "\u5F00\u542F\u548C\u5DF2\u5173\u95ED",
      filterSearch: "\u7B5B\u9009\u6761\u76EE",
      searchPlaceholder: "\u6309\u6807\u9898\u3001\u7F16\u53F7\u6216\u4F5C\u8005\u7B5B\u9009",
      listLabel: "Issue \u548C Pull request",
      loadingItems: "\u6B63\u5728\u52A0\u8F7D Issue \u548C Pull request\u2026",
      loadingDetail: "\u6B63\u5728\u52A0\u8F7D\u6761\u76EE\u2026",
      refreshed: "\u5DF2\u5237\u65B0",
      staleResults: "\u6B63\u5728\u663E\u793A\u4E0A\u4E00\u6B21\u7684\u7ED3\u679C\u3002",
      emptyAllTitle: "\u6CA1\u6709\u53EF\u663E\u793A\u7684\u6761\u76EE",
      emptyAll: "\u6CA1\u6709\u7B26\u5408\u7B5B\u9009\u6761\u4EF6\u7684 Issue \u6216 Pull request\u3002",
      emptyNeedsTitle: "\u6CA1\u6709\u9700\u8981\u4F60\u5904\u7406\u7684\u6761\u76EE",
      emptyNeeds: "\u6CA1\u6709\u7B26\u5408\u7B5B\u9009\u6761\u4EF6\u7684\u6307\u6D3E\u6761\u76EE\u6216\u8BC4\u5BA1\u8BF7\u6C42\u3002",
      emptyViewer: "GitHub \u6CA1\u6709\u8FD4\u56DE\u5F53\u524D\u767B\u5F55\u7528\u6237\uFF0C\u65E0\u6CD5\u5224\u65AD\u201C\u9700\u8981\u6211\u5904\u7406\u201D\u3002",
      selectItem: "\u9009\u62E9\u4E00\u6761 Issue \u6216 Pull request \u6765\u9605\u8BFB\u3002",
      openOnGitHub: "\u5728 GitHub \u4E0A\u6253\u5F00",
      back: "\u8FD4\u56DE\u5217\u8868",
      noDescription: "\u6CA1\u6709\u63CF\u8FF0\u3002",
      comments: "\u8BC4\u8BBA",
      noComments: "\u6682\u65E0\u8BC4\u8BBA\u3002",
      commentsUnavailable: "\u65E0\u6CD5\u52A0\u8F7D\u8BC4\u8BBA\u3002",
      commentsTruncated: "\u4EC5\u663E\u793A\u524D 100 \u6761\u8BC4\u8BBA\u3002\u8BF7\u5230 GitHub \u67E5\u770B\u5B8C\u6574\u8BA8\u8BBA\u3002",
      truncated: "\u6BCF\u4E2A\u4ED3\u5E93\u6700\u591A\u663E\u793A\u6700\u8FD1\u66F4\u65B0\u7684 100 \u6761 Issue \u548C Pull request\u3002",
      updated: "\u66F4\u65B0\u4E8E",
      labels: "\u6807\u7B7E",
      assignees: "\u8D1F\u8D23\u4EBA",
      files: "\u4E2A\u6587\u4EF6",
      draft: "\u8349\u7A3F",
      reviewRequested: "\u7B49\u5F85\u8BC4\u5BA1",
      assigned: "\u5DF2\u5206\u914D",
      untitled: "\u65E0\u6807\u9898",
      "error.token-missing": "\u8BF7\u5728\u8BBE\u7F6E\u4E2D\u6DFB\u52A0 GitHub \u4EE4\u724C\u3002",
      "error.repositories-missing": "\u8BF7\u5728\u8BBE\u7F6E\u4E2D\u81F3\u5C11\u6DFB\u52A0\u4E00\u4E2A\u4ED3\u5E93\u3002",
      "error.token-unauthenticated": "GitHub \u62D2\u7EDD\u4E86\u8FD9\u4E2A\u4EE4\u724C\u3002\u8BF7\u68C0\u67E5\u4EE4\u724C\u662F\u5426\u6709\u6548\u3001\u662F\u5426\u5DF2\u8FC7\u671F\u3002",
      "error.forbidden": "\u8BE5\u4EE4\u724C\u65E0\u6CD5\u8BBF\u95EE\u8FD9\u4E2A\u4ED3\u5E93\u3002\u5B83\u9700\u8981 Issue \u548C Pull request \u7684\u53EA\u8BFB\u6743\u9650\u3002",
      "error.not-found": "\u4F7F\u7528\u8BE5\u4EE4\u724C\u627E\u4E0D\u5230\u8FD9\u4E2A\u4ED3\u5E93\u6216\u6761\u76EE\u3002\u8BF7\u68C0\u67E5\u540D\u79F0\u548C\u4EE4\u724C\u7684\u4ED3\u5E93\u8BBF\u95EE\u8303\u56F4\u3002",
      "error.rate-limited": "\u5DF2\u8FBE\u5230 GitHub API \u901F\u7387\u9650\u5236\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002",
      rateLimitedUntil: "\u9650\u5236\u91CD\u7F6E\u65F6\u95F4\uFF1A",
      "error.network": "\u65E0\u6CD5\u8FDE\u63A5 GitHub\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u3002",
      "error.timeout": "GitHub \u54CD\u5E94\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5\u3002",
      "error.github-error": "GitHub \u8FD4\u56DE\u4E86\u9519\u8BEF\u3002",
      "error.cancelled": "\u8BF7\u6C42\u5DF2\u53D6\u6D88\u3002",
      "error.invalid-request": "\u8BF7\u6C42\u65E0\u6548\u3002",
      "error.invalid-settings": "\u8BBE\u7F6E\u8BF7\u6C42\u65E0\u6548\u3002",
      "error.invalid-repositories": "\u4EE5\u4E0B\u4ED3\u5E93\u65E0\u6548\uFF1A",
      "error.invalid-token": "\u4EE4\u724C\u4E3A\u7A7A\uFF0C\u6216\u5305\u542B\u65E0\u6CD5\u4F7F\u7528\u7684\u5B57\u7B26\u3002",
      "error.invalid-repo": "\u8BE5\u4ED3\u5E93\u672A\u914D\u7F6E\u3002",
      "error.invalid-number": "\u6761\u76EE\u7F16\u53F7\u65E0\u6548\u3002",
      "error.invalid-state": "\u72B6\u6001\u7B5B\u9009\u503C\u65E0\u6548\u3002",
      "error.too-many-repositories": "\u8FD9\u91CC\u6700\u591A\u652F\u6301 20 \u4E2A\u4ED3\u5E93\u3002",
      "error.credentials-unavailable": "DSH \u7684\u51ED\u636E\u5B58\u50A8\u4E0D\u53EF\u7528\u3002\u8BF7\u5728\u4E3B\u673A\u73AF\u5883\u53D8\u91CF\u4E2D\u8BBE\u7F6E GITHUB_TOKEN \u6216 GH_TOKEN\u3002",
      "error.credentials-error": "\u65E0\u6CD5\u8BFB\u53D6\u6216\u5199\u5165 DSH \u7684\u51ED\u636E\u5B58\u50A8\u3002",
      "error.storage-error": "\u65E0\u6CD5\u8BFB\u53D6\u6216\u5199\u5165\u63D2\u4EF6\u7684\u8BBE\u7F6E\u6587\u4EF6\u3002",
      "error.internal": "\u63D2\u4EF6\u53D1\u751F\u4E86\u610F\u5916\u9519\u8BEF\u3002"
    };
    var STYLES = `
    .dsh-plugin-github-page{display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;box-sizing:border-box;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);}
    .dsh-plugin-github-header{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;box-sizing:border-box;padding:28px clamp(20px,4vw,48px) 14px;}
    html[data-platform='darwin'] .dsh-plugin-github-header{padding-top:calc(28px + var(--dsh-frame-top-clearance,0px));}
    .dsh-plugin-github-title{margin:0;font-size:20px;line-height:28px;font-weight:500;}
    .dsh-plugin-github-header-actions{display:flex;flex:none;align-items:center;gap:8px;}
    .dsh-plugin-github-button{flex:none;height:32px;padding:0 12px;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:6px;cursor:pointer;}
    .dsh-plugin-github-button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);}
    .dsh-plugin-github-button:disabled{opacity:.55;cursor:default;}
    .dsh-plugin-github-button-primary{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);}
    .dsh-plugin-github-button-quiet{margin-left:auto;color:var(--dsw-alias-label-secondary);background:transparent;border-color:transparent;}
    .dsh-plugin-github-button:focus-visible,.dsh-plugin-github-icon-button:focus-visible,.dsh-plugin-github-segmented button:focus-visible,.dsh-plugin-github-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}
    .dsh-plugin-github-icon-button{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;font:inherit;font-size:18px;line-height:1;color:var(--dsw-alias-label-primary);background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;cursor:pointer;}
    .dsh-plugin-github-icon-button:hover{background:var(--dsw-alias-bg-layer-1);}
    .dsh-plugin-github-back{display:none;}
    .dsh-plugin-github-content{flex:1;min-height:0;overflow-y:auto;box-sizing:border-box;padding:8px clamp(20px,4vw,48px) 48px;}
    .dsh-plugin-github-setup{display:flex;flex-direction:column;gap:18px;width:100%;max-width:680px;margin:0 auto;}
    .dsh-plugin-github-setup-title{margin:0;font-size:18px;line-height:26px;font-weight:500;}
    .dsh-plugin-github-setup-intro{margin:0;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-field{display:flex;flex-direction:column;gap:6px;min-width:0;}
    .dsh-plugin-github-field-label{font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-primary);}
    .dsh-plugin-github-input,.dsh-plugin-github-textarea,.dsh-plugin-github-select{box-sizing:border-box;width:100%;min-height:32px;padding:6px 10px;font:inherit;font-size:13px;line-height:18px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;}
    .dsh-plugin-github-textarea{min-height:88px;resize:vertical;line-height:1.5;}
    .dsh-plugin-github-input:focus,.dsh-plugin-github-textarea:focus,.dsh-plugin-github-select:focus,.dsh-plugin-github-search:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:0;border-color:var(--dsw-alias-brand-primary);}
    .dsh-plugin-github-input:disabled,.dsh-plugin-github-textarea:disabled,.dsh-plugin-github-select:disabled,.dsh-plugin-github-search:disabled{opacity:.6;cursor:default;}
    .dsh-plugin-github-input::placeholder,.dsh-plugin-github-textarea::placeholder,.dsh-plugin-github-search::placeholder{color:var(--dsw-alias-label-secondary);opacity:.75;}
    .dsh-plugin-github-hint{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-token-status{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-code{display:inline-block;max-width:100%;padding:1px 5px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;overflow-wrap:anywhere;}
    .dsh-plugin-github-form-error{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-state-error-primary);}
    .dsh-plugin-github-form-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
    .dsh-plugin-github-state{flex:1;display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:0;padding:32px;}
    .dsh-plugin-github-state-card{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:520px;font-size:13px;line-height:1.6;text-align:center;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-state-card p{margin:0;}
    .dsh-plugin-github-toolbar{flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;box-sizing:border-box;padding:0 clamp(20px,4vw,48px) 14px;}
    .dsh-plugin-github-toolbar-group{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;}
    .dsh-plugin-github-toolbar-filters{flex:1 1 420px;justify-content:flex-end;}
    .dsh-plugin-github-segmented{display:inline-flex;align-items:center;gap:2px;padding:2px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;}
    .dsh-plugin-github-segmented button{height:26px;padding:0 10px;font:inherit;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);background:transparent;border:1px solid transparent;border-radius:6px;cursor:pointer;}
    .dsh-plugin-github-segmented button[aria-pressed='true']{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2);}
    .dsh-plugin-github-select{width:auto;min-height:30px;padding:4px 8px;font-size:12px;}
    .dsh-plugin-github-search{box-sizing:border-box;flex:1 1 200px;min-width:160px;max-width:340px;height:30px;padding:4px 10px;font:inherit;font-size:12px;line-height:20px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;}
    .dsh-plugin-github-layout{flex:1;display:grid;grid-template-columns:minmax(280px,360px) minmax(0,1fr);min-height:0;border-top:1px solid var(--dsw-alias-border-l1);}
    .dsh-plugin-github-list-pane{display:flex;flex-direction:column;min-width:0;min-height:0;overflow-y:auto;border-right:1px solid var(--dsw-alias-border-l1);}
    .dsh-plugin-github-detail-pane{box-sizing:border-box;min-width:0;min-height:0;overflow-y:auto;padding:22px clamp(20px,3vw,40px) 48px;}
    .dsh-plugin-github-list{list-style:none;display:flex;flex-direction:column;gap:2px;margin:0;padding:8px;}
    .dsh-plugin-github-notices{display:flex;flex-direction:column;gap:6px;}
    .dsh-plugin-github-list-notices{padding:8px 8px 0;}
    .dsh-plugin-github-inline-block{display:flex;flex-direction:column;gap:10px;padding:16px 8px;}
    .dsh-plugin-github-notice{padding:8px 10px;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;overflow-wrap:anywhere;}
    .dsh-plugin-github-notice-error{border-color:var(--dsw-alias-state-error-primary);}
    .dsh-plugin-github-notice-warn{border-color:var(--dsw-alias-state-warn-primary);}
    .dsh-plugin-github-notice-repo{font-weight:600;}
    .dsh-plugin-github-empty{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:28px 20px;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-empty-title{font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);}
    .dsh-plugin-github-empty-text{margin:0;}
    .dsh-plugin-github-list-status{margin:0;padding:8px 14px 0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-footer-note{margin:0;padding:6px 14px 14px;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-row{box-sizing:border-box;display:grid;grid-template-columns:18px minmax(0,1fr);gap:9px;align-items:start;width:100%;padding:9px 10px;color:inherit;font:inherit;text-align:left;background:transparent;border:1px solid transparent;border-radius:8px;cursor:pointer;}
    .dsh-plugin-github-row:hover{background:var(--dsw-alias-bg-layer-1);}
    .dsh-plugin-github-row[aria-current='true']{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1);}
    .dsh-plugin-github-row-icon{display:inline-flex;align-items:center;justify-content:center;height:21px;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-row-main{display:flex;flex-direction:column;gap:4px;min-width:0;}
    .dsh-plugin-github-row-title{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2;font-size:13px;line-height:1.45;font-weight:500;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}
    .dsh-plugin-github-row-meta{font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;}
    .dsh-plugin-github-row-badges{display:flex;flex-wrap:wrap;align-items:center;gap:5px;}
    .dsh-plugin-github-pill{display:inline-flex;align-items:center;padding:1px 7px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:999px;white-space:nowrap;}
    .dsh-plugin-github-state-badge{display:inline-flex;align-items:center;gap:5px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap;}
    .dsh-plugin-github-state-dot{width:8px;height:8px;flex:none;border-radius:50%;background:var(--dsw-alias-state-idle-primary);}
    .dsh-plugin-github-state-badge[data-state='open'] .dsh-plugin-github-state-dot{background:var(--dsw-alias-state-success-primary);}
    .dsh-plugin-github-state-badge[data-state='merged'] .dsh-plugin-github-state-dot{background:var(--dsw-alias-brand-primary);}
    .dsh-plugin-github-detail{display:flex;flex-direction:column;gap:16px;min-width:0;}
    .dsh-plugin-github-detail-top{display:flex;flex-wrap:wrap;align-items:flex-start;gap:10px;}
    .dsh-plugin-github-detail-heading{display:flex;flex:1 1 300px;flex-direction:column;gap:6px;min-width:0;}
    .dsh-plugin-github-detail-title{margin:0;font-size:18px;line-height:26px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}
    .dsh-plugin-github-detail-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-detail-actions{display:flex;flex:none;align-items:center;gap:8px;}
    .dsh-plugin-github-link{font-size:12px;line-height:18px;color:var(--dsw-alias-brand-primary);text-decoration:none;white-space:nowrap;}
    .dsh-plugin-github-link:hover{text-decoration:underline;}
    .dsh-plugin-github-facts{display:flex;flex-direction:column;gap:8px;}
    .dsh-plugin-github-fact{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;line-height:18px;}
    .dsh-plugin-github-fact-label{color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-pills{display:flex;flex-wrap:wrap;gap:5px;}
    .dsh-plugin-github-pull-facts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-detail-section{display:flex;flex-direction:column;gap:10px;}
    .dsh-plugin-github-detail-section-title{margin:0;font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);}
    .dsh-plugin-github-comment{display:flex;flex-direction:column;gap:8px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1);}
    .dsh-plugin-github-comment-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-comment-author{font-weight:600;color:var(--dsw-alias-label-primary);}
    .dsh-plugin-github-muted{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);}
    .dsh-plugin-github-markdown{min-width:0;font-size:13.5px;line-height:1.6;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}
    .dsh-plugin-github-markdown > :first-child{margin-top:0;}
    .dsh-plugin-github-markdown > :last-child{margin-bottom:0;}
    .dsh-plugin-github-markdown h1,.dsh-plugin-github-markdown h2,.dsh-plugin-github-markdown h3,.dsh-plugin-github-markdown h4,.dsh-plugin-github-markdown h5,.dsh-plugin-github-markdown h6{margin:1.1em 0 .5em;font-weight:600;line-height:1.3;}
    .dsh-plugin-github-markdown h1{font-size:1.5em;}
    .dsh-plugin-github-markdown h2{font-size:1.3em;}
    .dsh-plugin-github-markdown h3{font-size:1.15em;}
    .dsh-plugin-github-markdown h4,.dsh-plugin-github-markdown h5,.dsh-plugin-github-markdown h6{font-size:1em;}
    .dsh-plugin-github-markdown p,.dsh-plugin-github-markdown ul,.dsh-plugin-github-markdown ol,.dsh-plugin-github-markdown blockquote,.dsh-plugin-github-markdown pre,.dsh-plugin-github-markdown table,.dsh-plugin-github-markdown details{margin:0 0 .85em;}
    .dsh-plugin-github-markdown ul,.dsh-plugin-github-markdown ol{padding-left:1.5em;}
    .dsh-plugin-github-markdown li+li{margin-top:.2em;}
    .dsh-plugin-github-markdown blockquote{padding-left:12px;color:var(--dsw-alias-label-secondary);border-left:3px solid var(--dsw-alias-border-l1);}
    .dsh-plugin-github-markdown code{padding:1px 4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em;background:var(--dsw-alias-bg-layer-2);border-radius:4px;}
    .dsh-plugin-github-markdown pre{overflow:auto;padding:10px 12px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;}
    .dsh-plugin-github-markdown pre code{padding:0;font-size:12.5px;background:transparent;}
    .dsh-plugin-github-markdown a{color:var(--dsw-alias-brand-primary);}
    .dsh-plugin-github-markdown img{max-width:100%;height:auto;border-radius:4px;}
    .dsh-plugin-github-markdown table{display:block;max-width:100%;overflow:auto;border-collapse:collapse;}
    .dsh-plugin-github-markdown th,.dsh-plugin-github-markdown td{padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);}
    .dsh-plugin-github-markdown th{font-weight:600;background:var(--dsw-alias-bg-layer-1);}
    .dsh-plugin-github-markdown hr{margin:1em 0;border:0;border-top:1px solid var(--dsw-alias-border-l1);}
    .dsh-plugin-github-plain{margin:0;font:inherit;font-size:13.5px;line-height:1.6;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere;}
    @media (max-width:900px){
      .dsh-plugin-github-toolbar-filters{flex-basis:100%;justify-content:flex-start;}
      .dsh-plugin-github-search{max-width:none;}
      .dsh-plugin-github-layout{grid-template-columns:minmax(0,1fr);}
      .dsh-plugin-github-list-pane{border-right:0;}
      .dsh-plugin-github-detail-pane{padding:18px 20px 40px;}
      .dsh-plugin-github-layout[data-detail-open='true'] .dsh-plugin-github-list-pane{display:none;}
      .dsh-plugin-github-layout:not([data-detail-open='true']) .dsh-plugin-github-detail-pane{display:none;}
      .dsh-plugin-github-back{display:inline-flex;}
    }
    @media (pointer:coarse){
      .dsh-plugin-github-input,.dsh-plugin-github-textarea,.dsh-plugin-github-select,.dsh-plugin-github-search{font-size:16px;}
    }
    `;
    function asObject(value) {
      return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
    }
    function hasOwn(object, key) {
      return Object.prototype.hasOwnProperty.call(object, key);
    }
    function errorPayload(error) {
      const record = asObject(error);
      return {
        code: typeof record.code === "string" ? record.code : void 0,
        message: typeof record.message === "string" ? record.message : void 0,
        invalid: Array.isArray(record.invalid) ? record.invalid.filter((value) => typeof value === "string") : void 0,
        status: typeof record.status === "number" ? record.status : void 0,
        resetAt: typeof record.resetAt === "string" ? record.resetAt : void 0
      };
    }
    function describeError(error, t) {
      const info = errorPayload(error);
      const code = info.code ?? "";
      const key = `error.${code}`;
      if (code !== "" && hasOwn(en, key)) {
        if (code === "invalid-repositories" && Array.isArray(info.invalid) && info.invalid.length > 0) {
          return `${t(key)} ${info.invalid.join(", ")}`;
        }
        if (code === "rate-limited" && formatDateTime(info.resetAt) !== "") {
          return `${t(key)} ${t("rateLimitedUntil")} ${formatDateTime(info.resetAt)}`;
        }
        return t(key);
      }
      if (typeof info.message === "string" && info.message.trim() !== "") return info.message;
      return t("error.internal");
    }
    function errorNotice(error, tone = "error") {
      return { tone, ...errorPayload(error) };
    }
    function normalizeState(body) {
      const record = asObject(body);
      const token = asObject(record.token);
      return {
        configured: record.configured === true,
        repositories: Array.isArray(record.repositories) ? record.repositories.filter((repository) => typeof repository === "string") : [],
        token: {
          configured: token.configured === true,
          source: typeof token.source === "string" ? token.source : null,
          canStore: token.canStore === true
        }
      };
    }
    var TIMEOUT_AVAILABLE = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function";
    var RequestError = class extends Error {
      code;
      invalid;
      status;
      resetAt;
    };
    async function apiRequest(path, init) {
      let response;
      try {
        response = await fetch(path, {
          cache: "no-store",
          ...TIMEOUT_AVAILABLE ? { signal: AbortSignal.timeout(3e5) } : {},
          ...init,
          headers: {
            accept: "application/json",
            ...init?.body === void 0 ? {} : { "content-type": "application/json" },
            ...init?.headers
          }
        });
      } catch (error) {
        const details = asObject(error);
        const wrapped = new RequestError(String(details.message ?? error));
        wrapped.code = details.name === "TimeoutError" || details.name === "AbortError" ? "timeout" : "network";
        throw wrapped;
      }
      let body;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      const record = asObject(body);
      if (body === null || record.ok !== true) {
        const info = asObject(record.error);
        const error = new RequestError(
          typeof info.message === "string" && info.message !== "" ? info.message : `HTTP ${response.status}`
        );
        if (typeof info.code === "string") error.code = info.code;
        if (Array.isArray(info.invalid)) {
          error.invalid = info.invalid.filter((value) => typeof value === "string");
        }
        if (typeof info.status === "number") error.status = info.status;
        if (typeof info.resetAt === "string") error.resetAt = info.resetAt;
        throw error;
      }
      return body;
    }
    function parseDate(value) {
      if (typeof value !== "string" || value === "") return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    function formatShortDate(value) {
      const date = parseDate(value);
      if (date === null) return "";
      const sameYear = date.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear();
      return new Intl.DateTimeFormat(
        void 0,
        sameYear ? { month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" }
      ).format(date);
    }
    function formatDateTime(value) {
      const date = parseDate(value);
      if (date === null) return "";
      return new Intl.DateTimeFormat(void 0, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }).format(date);
    }
    function sanitizeGitHubHtml(html, baseUrl = "https://github.com") {
      if (typeof html !== "string" || html.trim() === "") return "";
      if (typeof window.DOMParser !== "function") return "";
      const parsed = new window.DOMParser().parseFromString(html, "text/html");
      const clean = (parent) => {
        for (const child of Array.from(parent.children)) {
          const tag = child.tagName.toLowerCase();
          if (BLOCKED_TAGS.has(tag)) {
            child.remove();
            continue;
          }
          for (const attribute of Array.from(child.attributes)) {
            const name = attribute.name.toLowerCase();
            if (!ALLOWED_ATTRIBUTES.has(name)) {
              child.removeAttribute(attribute.name);
              continue;
            }
            if (name === "href" || name === "src") {
              let url;
              try {
                url = new URL(attribute.value.trim(), baseUrl);
              } catch {
                child.removeAttribute(attribute.name);
                continue;
              }
              if (url.protocol !== "https:" && url.protocol !== "http:") {
                child.removeAttribute(attribute.name);
                continue;
              }
              child.setAttribute(attribute.name, url.href);
            }
          }
          if (tag === "a" && child.hasAttribute("href")) {
            child.setAttribute("target", "_blank");
            child.setAttribute("rel", "noopener noreferrer");
          }
          clean(child);
        }
      };
      clean(parsed.body);
      return parsed.body.innerHTML;
    }
    function useNarrowLayout() {
      const query = "(max-width: 900px)";
      const read = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches;
      const [narrow, setNarrow] = (0, import_react.useState)(read);
      (0, import_react.useEffect)(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") return void 0;
        const media = window.matchMedia(query);
        const update = () => setNarrow(media.matches);
        if (typeof media.addEventListener === "function") media.addEventListener("change", update);
        else if (typeof media.addListener === "function") media.addListener(update);
        update();
        return () => {
          if (typeof media.removeEventListener === "function") media.removeEventListener("change", update);
          else if (typeof media.removeListener === "function") media.removeListener(update);
        };
      }, []);
      return narrow;
    }
    function KindIcon({ kind, size = 14 }) {
      const edge = typeof size === "number" ? size : 14;
      if (kind === "pull") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "svg",
          {
            width: edge,
            height: edge,
            viewBox: "0 0 16 16",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 1.5,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            "aria-hidden": "true",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: 4, cy: 3.2, r: 1.6, fill: "currentColor", stroke: "none" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: 4, cy: 12.8, r: 1.6, fill: "currentColor", stroke: "none" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: 12, cy: 3.2, r: 1.6, fill: "currentColor", stroke: "none" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 4.8v6.4" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 9.2h2a6 6 0 0 0 6-6" })
            ]
          }
        );
      }
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "svg",
        {
          width: edge,
          height: edge,
          viewBox: "0 0 16 16",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          "aria-hidden": "true",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: 8, cy: 8, r: 6 }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: 8, cy: 8, r: 1.5, fill: "currentColor", stroke: "none" })
          ]
        }
      );
    }
    function GitHubPanelIcon({ size }) {
      const edge = typeof size === "number" ? size : 16;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: edge, height: edge, viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": "true", focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: GITHUB_MARK_PATH }) });
    }
    function PageHeader({ t, actions }) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { className: C("header"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", { className: C("title"), children: t("title") }),
        Array.isArray(actions) && actions.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("header-actions"), children: actions }) : null
      ] });
    }
    function Notices({ t, notices }) {
      if (!Array.isArray(notices) || notices.length === 0) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("notices"), children: notices.map((notice, index) => {
        const { tone, repo, ...error } = notice;
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `${C("notice")} ${C("notice-" + (tone === "warn" ? "warn" : "error"))}`, children: [
          repo ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("notice-repo"), children: `${repo} \u2014 ` }) : null,
          describeError(error, t)
        ] }, index);
      }) });
    }
    function StateBadge({ state, t }) {
      const label = state === "merged" ? t("stateMerged") : state === "closed" ? t("stateClosed") : t("stateOpen");
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: C("state-badge"), "data-state": state, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("state-dot"), "aria-hidden": "true" }),
        label
      ] });
    }
    function RichText({
      html,
      text,
      baseUrl
    }) {
      const clean = (0, import_react.useMemo)(() => sanitizeGitHubHtml(html, baseUrl), [html, baseUrl]);
      if (clean !== "") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("markdown"), dangerouslySetInnerHTML: { __html: clean } });
      }
      if (typeof text === "string" && text.trim() !== "") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: C("plain"), children: text });
      }
      return null;
    }
    function SettingsForm({
      t,
      state,
      onSave,
      onCancel,
      onClearToken
    }) {
      const [repositoriesText, setRepositoriesText] = (0, import_react.useState)(() => state.repositories.join("\n"));
      const [token, setToken] = (0, import_react.useState)("");
      const [busy, setBusy] = (0, import_react.useState)(null);
      const [error, setError] = (0, import_react.useState)(null);
      const tokenConfigured = state.token.configured === true;
      const canStore = state.token.canStore === true;
      const source = typeof state.token.source === "string" ? state.token.source : null;
      const sourceKey = source === "stored" ? "tokenStored" : source === "gh" ? "tokenFromGh" : source !== null ? "tokenFromEnv" : "tokenMissing";
      const sourceCode = source !== null && source !== "stored" && source !== "gh" ? source : null;
      const cannotSave = busy !== null || !tokenConfigured && !canStore;
      const submit = async (event) => {
        event.preventDefault();
        if (busy !== null) return;
        if (repositoriesText.trim() === "") {
          setError(t("needRepositories"));
          return;
        }
        if (!tokenConfigured && !canStore) {
          setError(t("error.credentials-unavailable"));
          return;
        }
        const trimmedToken = token.trim();
        if (!tokenConfigured && trimmedToken === "") {
          setError(t("needToken"));
          return;
        }
        if (trimmedToken !== "" && !canStore) {
          setError(t("error.credentials-unavailable"));
          return;
        }
        setBusy("save");
        setError(null);
        try {
          await onSave({
            repositories: repositoriesText,
            ...trimmedToken !== "" ? { token: trimmedToken } : {}
          });
          setToken("");
        } catch (failure) {
          setError(describeError(failure, t));
        } finally {
          setBusy(null);
        }
      };
      const remove = async () => {
        if (busy !== null || typeof onClearToken !== "function") return;
        setBusy("clear");
        setError(null);
        try {
          await onClearToken();
          setToken("");
        } catch (failure) {
          setError(describeError(failure, t));
        } finally {
          setBusy(null);
        }
      };
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { className: C("setup"), onSubmit: submit, "aria-busy": busy !== null ? "true" : void 0, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: C("setup-title"), children: t("setupTitle") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("setup-intro"), children: t("setupIntro") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("token-status"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t(sourceKey) }),
          sourceCode !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: C("code"), children: sourceCode }) : null,
          !canStore ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("tokenStoreUnavailable") }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("field"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: C("field-label"), htmlFor: "dsh-plugin-github-token", children: tokenConfigured ? t("tokenOptional") : t("tokenField") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "input",
            {
              id: "dsh-plugin-github-token",
              className: C("input"),
              type: "password",
              name: "token",
              value: token,
              placeholder: t("tokenPlaceholder"),
              autoComplete: "off",
              spellCheck: false,
              disabled: busy !== null || !canStore,
              onChange: (event) => setToken(event.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { className: C("hint"), children: [
            t("tokenHelp"),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "a",
              {
                className: C("link"),
                href: "https://github.com/settings/personal-access-tokens/new",
                target: "_blank",
                rel: "noopener noreferrer",
                children: t("createToken")
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("field"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: C("field-label"), htmlFor: "dsh-plugin-github-repositories", children: t("repositoriesField") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "textarea",
            {
              id: "dsh-plugin-github-repositories",
              className: C("textarea"),
              name: "repositories",
              rows: 4,
              value: repositoriesText,
              placeholder: t("repositoriesPlaceholder"),
              spellCheck: false,
              disabled: busy !== null,
              onChange: (event) => setRepositoriesText(event.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("hint"), children: t("repositoriesHelp") })
        ] }),
        error !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("form-error"), role: "alert", children: error }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("form-actions"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", className: `${C("button")} ${C("button-primary")}`, disabled: cannotSave, children: busy === "save" ? t("saving") : t("save") }),
          onCancel ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("button"), disabled: busy !== null, onClick: onCancel, children: t("cancel") }) : null,
          source === "stored" && typeof onClearToken === "function" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "button",
            {
              type: "button",
              className: `${C("button")} ${C("button-quiet")}`,
              disabled: busy !== null,
              onClick: remove,
              children: t("removeToken")
            }
          ) : null
        ] })
      ] });
    }
    function ItemRow({
      t,
      item,
      selected,
      onSelect
    }) {
      const badges = [];
      if (item.draft) {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("pill"), children: t("draft") }, "draft")
        );
      }
      if (item.state === "closed" || item.state === "merged") {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StateBadge, { state: item.state, t }) }, "state")
        );
      }
      const reasons = Array.isArray(item.needsMe) ? item.needsMe : [];
      if (reasons.includes("review")) {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("pill"), children: t("reviewRequested") }, "review")
        );
      }
      if (reasons.includes("assigned")) {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("pill"), children: t("assigned") }, "assigned")
        );
      }
      const meta = [`${item.repo}#${item.number}`, `@${item.author}`, formatShortDate(item.updatedAt)].filter((part) => part !== "").join(" \xB7 ");
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "button",
        {
          type: "button",
          className: C("row"),
          "aria-current": selected ? "true" : void 0,
          onClick: (event) => onSelect(item, event.currentTarget),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("row-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KindIcon, { kind: item.kind }) }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: C("row-main"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("row-title"), children: item.title || t("untitled") }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("row-meta"), title: formatDateTime(item.updatedAt), children: meta }),
              badges.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("row-badges"), children: badges }) : null
            ] })
          ]
        }
      ) });
    }
    function DetailPane({
      t,
      selected,
      detail,
      onBack,
      onRetry,
      headingRef
    }) {
      if (selected === null) {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("empty"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("empty-text"), children: t("selectItem") }) });
      }
      const back = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "button",
        {
          type: "button",
          className: `${C("icon-button")} ${C("back")}`,
          "aria-label": t("back"),
          title: t("back"),
          onClick: onBack,
          children: "\u2190"
        }
      );
      const fallbackTitle = selected.title || t("untitled");
      const fallbackLink = typeof selected.url === "string" && selected.url !== "" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { className: C("link"), href: selected.url, target: "_blank", rel: "noopener noreferrer", children: t("openOnGitHub") }) : null;
      if (detail === null || detail.status === "loading") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("detail"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("detail-top"), children: [
          back,
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("detail-heading"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { ref: headingRef, tabIndex: -1, className: C("detail-title"), children: fallbackTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("muted"), role: "status", children: t("loadingDetail") })
          ] }),
          fallbackLink ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("detail-actions"), children: fallbackLink }) : null
        ] }) });
      }
      if (detail.status === "error") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("detail"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("detail-top"), children: [
            back,
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("detail-heading"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { ref: headingRef, tabIndex: -1, className: C("detail-title"), children: fallbackTitle }) }),
            fallbackLink ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("detail-actions"), children: fallbackLink }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notices, { t, notices: [errorNotice(detail.error)] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("form-actions"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("button"), onClick: onRetry, children: t("retry") }) })
        ] });
      }
      const data = detail.data;
      const issue = data.issue;
      const pull = data.pull;
      const comments = Array.isArray(data.comments) ? data.comments : [];
      const commentsTotal = Number.isFinite(data.commentsTotal) ? data.commentsTotal : comments.length;
      const warnings = Array.isArray(data.warnings) ? data.warnings.map((warning) => ({ ...warning, tone: "warn" })) : [];
      const title = issue.title || fallbackTitle;
      const url = issue.url || selected.url;
      const link = typeof url === "string" && url !== "" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { className: C("link"), href: url, target: "_blank", rel: "noopener noreferrer", children: t("openOnGitHub") }) : null;
      const labels = Array.isArray(issue.labels) ? issue.labels : [];
      const assignees = Array.isArray(issue.assignees) ? issue.assignees : [];
      const hasBody = typeof issue.bodyHtml === "string" && issue.bodyHtml.trim() !== "" || typeof issue.body === "string" && issue.body.trim() !== "";
      const metaItems = [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StateBadge, { state: issue.state ?? selected.state ?? "open", t }, "state"),
        issue.draft ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("pill"), children: t("draft") }, "draft") : null,
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: `${issue.repo ?? selected.repo}#${issue.number ?? selected.number}` }, "number"),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: `@${issue.author ?? "ghost"}` }, "author"),
        issue.updatedAt ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: `${t("updated")} ${formatDateTime(issue.updatedAt)}` }, "updated") : null
      ].filter((item) => item !== null);
      const facts = [];
      if (labels.length > 0) {
        facts.push(
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("fact"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("fact-label"), children: t("labels") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("pills"), children: labels.map((label, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("pill"), children: label.name ?? "" }, `${label.name ?? "label"}-${index}`)) })
          ] }, "labels")
        );
      }
      if (assignees.length > 0) {
        facts.push(
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("fact"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("fact-label"), children: t("assignees") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("pills"), children: assignees.map((login, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("pill"), children: `@${login}` }, `${login}-${index}`)) })
          ] }, "assignees")
        );
      }
      const pullFacts = [];
      if (pull !== null) {
        if (pull.headRef && pull.baseRef) {
          pullFacts.push(
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: C("code"), children: `${pull.headRef} \u2192 ${pull.baseRef}` }, "branches")
          );
        }
        if (pull.changedFiles !== null && pull.changedFiles !== void 0) {
          pullFacts.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: `${pull.changedFiles} ${t("files")}` }, "files"));
        }
        if (pull.additions !== null || pull.deletions !== null) {
          pullFacts.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: `+${pull.additions ?? 0} \u2212${pull.deletions ?? 0}` }, "lines"));
        }
      }
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", { className: C("detail"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("detail-top"), children: [
          back,
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("detail-heading"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { ref: headingRef, tabIndex: -1, className: C("detail-title"), children: title }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("detail-meta"), children: metaItems })
          ] }),
          link ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("detail-actions"), children: link }) : null
        ] }),
        warnings.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notices, { t, notices: warnings }) : null,
        facts.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("facts"), children: facts }) : null,
        pullFacts.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("pull-facts"), children: pullFacts }) : null,
        hasBody ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RichText, { html: issue.bodyHtml, text: issue.body, baseUrl: url || "https://github.com" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("muted"), children: t("noDescription") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: C("detail-section"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: C("detail-section-title"), children: `${t("comments")}${commentsTotal > 0 ? ` (${commentsTotal})` : ""}` }),
          data.commentsLoaded === false ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("muted"), children: t("commentsUnavailable") }) : comments.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("muted"), children: t("noComments") }) : comments.map((comment, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("comment"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("comment-head"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("comment-author"), children: `@${comment.author ?? "ghost"}` }),
              comment.createdAt ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatDateTime(comment.createdAt) }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              RichText,
              {
                html: comment.bodyHtml,
                text: comment.body,
                baseUrl: comment.url || url || "https://github.com"
              }
            )
          ] }, comment.id ?? index)),
          data.commentsLoaded !== false && data.commentsTruncated === true ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("muted"), children: t("commentsTruncated") }) : null
        ] })
      ] });
    }
    function GitHubPanel({ t }) {
      const tr = typeof t === "function" ? t : (key) => en[key] ?? key;
      const [phase, setPhase] = (0, import_react.useState)("loading");
      const [state, setState] = (0, import_react.useState)(null);
      const [stateError, setStateError] = (0, import_react.useState)(null);
      const [showSettings, setShowSettings] = (0, import_react.useState)(false);
      const [list, setList] = (0, import_react.useState)(null);
      const [listLoading, setListLoading] = (0, import_react.useState)(false);
      const [listError, setListError] = (0, import_react.useState)(null);
      const [listState, setListState] = (0, import_react.useState)("open");
      const [scope, setScope] = (0, import_react.useState)("all");
      const [kind, setKind] = (0, import_react.useState)("all");
      const [search, setSearch] = (0, import_react.useState)("");
      const [selected, setSelected] = (0, import_react.useState)(null);
      const [detail, setDetail] = (0, import_react.useState)(null);
      const [refreshTick, setRefreshTick] = (0, import_react.useState)(0);
      const stateRequest = (0, import_react.useRef)(0);
      const listRequest = (0, import_react.useRef)(0);
      const detailRequest = (0, import_react.useRef)(0);
      const detailPane = (0, import_react.useRef)(null);
      const detailHeading = (0, import_react.useRef)(null);
      const returnFocusTo = (0, import_react.useRef)(null);
      const restoreFocus = (0, import_react.useRef)(false);
      const narrow = useNarrowLayout();
      const configured = state?.configured === true;
      const applyState = (0, import_react.useCallback)((body) => {
        const next = normalizeState(body);
        setState(next);
        setStateError(null);
        setPhase("ready");
        setShowSettings(next.configured !== true);
      }, []);
      const loadState = (0, import_react.useCallback)(async () => {
        const id = ++stateRequest.current;
        setPhase("loading");
        setStateError(null);
        try {
          const body = await apiRequest(ROUTES.state);
          if (id !== stateRequest.current) return;
          applyState(body);
        } catch (error) {
          if (id !== stateRequest.current) return;
          setStateError(error);
          setPhase("error");
        }
      }, [applyState]);
      (0, import_react.useEffect)(() => {
        loadState();
      }, [loadState]);
      const loadList = (0, import_react.useCallback)(async () => {
        const id = ++listRequest.current;
        setListLoading(true);
        setListError(null);
        try {
          const body = await apiRequest(`${ROUTES.items}?state=${encodeURIComponent(listState)}`);
          if (id !== listRequest.current) return;
          setList({
            items: Array.isArray(body.items) ? body.items : [],
            viewer: typeof body.viewer === "string" ? body.viewer : null,
            errors: Array.isArray(body.errors) ? body.errors : [],
            warnings: Array.isArray(body.warnings) ? body.warnings : [],
            truncated: body.truncated === true,
            fetchedAt: typeof body.fetchedAt === "string" ? body.fetchedAt : null
          });
        } catch (error) {
          if (id !== listRequest.current) return;
          setListError(error);
        } finally {
          if (id === listRequest.current) setListLoading(false);
        }
      }, [listState]);
      (0, import_react.useEffect)(() => {
        if (phase !== "ready" || !configured || showSettings) return;
        loadList();
      }, [phase, configured, showSettings, listState, refreshTick, loadList]);
      (0, import_react.useEffect)(() => {
        if (selected === null) {
          detailRequest.current += 1;
          setDetail(null);
          return void 0;
        }
        const id = ++detailRequest.current;
        setDetail({ status: "loading", data: null, error: null });
        let active = true;
        apiRequest(
          `${ROUTES.detail}?repo=${encodeURIComponent(selected.repo)}&number=${encodeURIComponent(selected.number)}`
        ).then((body) => {
          if (!active || id !== detailRequest.current) return;
          setDetail({ status: "ready", data: body, error: null });
        }).catch((error) => {
          if (!active || id !== detailRequest.current) return;
          setDetail({ status: "error", data: null, error });
        });
        return () => {
          active = false;
        };
      }, [selected, refreshTick]);
      (0, import_react.useEffect)(() => {
        if (selected !== null && detailPane.current !== null) detailPane.current.scrollTop = 0;
      }, [selected]);
      const selectItem = (0, import_react.useCallback)((item, trigger) => {
        returnFocusTo.current = trigger ?? null;
        setSelected(item);
      }, []);
      const goBack = (0, import_react.useCallback)(() => {
        if (narrow) restoreFocus.current = true;
        setSelected(null);
      }, [narrow]);
      (0, import_react.useEffect)(() => {
        if (!narrow || selected === null) return;
        const heading = detailHeading.current;
        if (heading !== null && typeof heading.focus === "function") heading.focus();
      }, [narrow, selected]);
      (0, import_react.useEffect)(() => {
        if (selected !== null || !restoreFocus.current) return;
        restoreFocus.current = false;
        if (!narrow) return;
        const row = returnFocusTo.current;
        if (row !== null && row.isConnected !== false && typeof row.focus === "function") row.focus();
      }, [narrow, selected]);
      const changeListState = (0, import_react.useCallback)(
        (value) => {
          if (value === listState) return;
          setListState(value);
          setList(null);
          setListError(null);
          setSelected(null);
        },
        [listState]
      );
      const refresh = (0, import_react.useCallback)(() => {
        setRefreshTick((tick) => tick + 1);
      }, []);
      const saveSettings = (0, import_react.useCallback)(
        async (payload) => {
          const body = await apiRequest(ROUTES.settings, { method: "POST", body: JSON.stringify(payload) });
          applyState(body);
          setRefreshTick((tick) => tick + 1);
        },
        [applyState]
      );
      const clearStoredToken = (0, import_react.useCallback)(async () => {
        const body = await apiRequest(ROUTES.settings, {
          method: "POST",
          body: JSON.stringify({ repositories: state?.repositories ?? [], clearToken: true })
        });
        applyState(body);
        setRefreshTick((tick) => tick + 1);
      }, [applyState, state]);
      const openSettings = (0, import_react.useCallback)(() => setShowSettings(true), []);
      const closeSettings = (0, import_react.useCallback)(() => setShowSettings(false), []);
      const listNotices = (0, import_react.useMemo)(() => {
        const notices = [];
        if (listError !== null) notices.push(errorNotice(listError));
        if (list !== null) {
          for (const error of list.errors) notices.push({ tone: "error", ...error });
          for (const warning of list.warnings) notices.push({ tone: "warn", ...warning });
        }
        return notices;
      }, [list, listError]);
      const visibleItems = (0, import_react.useMemo)(() => {
        const items = list?.items ?? [];
        const query = search.trim().toLowerCase();
        return items.filter((item) => {
          if (scope === "needs" && !(Array.isArray(item.needsMe) && item.needsMe.length > 0)) return false;
          if (kind !== "all" && item.kind !== kind) return false;
          if (query === "") return true;
          const haystack = `${item.repo ?? ""}#${item.number ?? ""} ${item.title ?? ""} ${item.author ?? ""}`.toLowerCase();
          return haystack.includes(query);
        });
      }, [list, scope, kind, search]);
      const headerActions = phase === "ready" && configured && !showSettings ? [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("button"), disabled: listLoading, onClick: refresh, children: listLoading ? tr("refreshing") : tr("refresh") }, "refresh"),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("button"), onClick: openSettings, children: tr("settings") }, "settings")
      ] : null;
      let content;
      if (phase === "loading") {
        content = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("state"), role: "status", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("state-card"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: tr("loadingSettings") }) }) });
      } else if (phase === "error") {
        content = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("state"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("state-card"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { role: "alert", children: describeError(stateError, tr) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("button"), onClick: loadState, children: tr("retry") })
        ] }) });
      } else if (showSettings || !configured) {
        content = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("content"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          SettingsForm,
          {
            t: tr,
            state: state ?? normalizeState({}),
            onSave: saveSettings,
            onCancel: configured ? closeSettings : void 0,
            onClearToken: clearStoredToken
          }
        ) });
      } else {
        const listChildren = [];
        if (list === null) {
          if (listError !== null) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("inline-block"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notices, { t: tr, notices: listNotices }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("form-actions"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: `${C("button")} ${C("button-primary")}`, onClick: refresh, children: tr("retry") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("button"), onClick: openSettings, children: tr("settings") })
                ] })
              ] }, "load-error")
            );
          } else {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("state"), role: "status", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("state-card"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: tr("loadingItems") }) }) }, "loading")
            );
          }
        } else {
          if (listLoading) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("list-status"), role: "status", "aria-live": "polite", children: tr("refreshing") }, "refreshing")
            );
          }
          if (listNotices.length > 0) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("list-notices"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notices, { t: tr, notices: listNotices }) }, "notices")
            );
          }
          if (listError !== null) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("list-status"), children: tr("staleResults") }, "stale")
            );
          }
          if (visibleItems.length > 0) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { className: C("list"), children: visibleItems.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                ItemRow,
                {
                  t: tr,
                  item,
                  selected: selected !== null && selected.key === item.key,
                  onSelect: selectItem
                },
                item.key
              )) }, "list")
            );
          } else if (list.items.length > 0 || listNotices.length === 0) {
            const needs = scope === "needs";
            let text = needs ? tr("emptyNeeds") : tr("emptyAll");
            if (needs && list.viewer === null) text = tr("emptyViewer");
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("empty"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("empty-title"), children: needs ? tr("emptyNeedsTitle") : tr("emptyAllTitle") }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("empty-text"), children: text })
              ] }, "empty")
            );
          }
          if (list.truncated) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("footer-note"), children: tr("truncated") }, "truncated")
            );
          }
          if (typeof list.fetchedAt === "string" && formatDateTime(list.fetchedAt) !== "") {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: C("footer-note"), children: `${tr("refreshed")} ${formatDateTime(list.fetchedAt)}` }, "refreshed")
            );
          }
        }
        const toolbar = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("toolbar"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("toolbar-group"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("segmented"), role: "group", "aria-label": tr("scopeGroupLabel"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": scope === "all" ? "true" : "false", onClick: () => setScope("all"), children: tr("scopeAll") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "button",
              {
                type: "button",
                "aria-pressed": scope === "needs" ? "true" : "false",
                "aria-label": `${tr("scopeNeeds")} \u2014 ${tr("scopeNeedsHint")}`,
                title: tr("scopeNeedsHint"),
                onClick: () => setScope("needs"),
                children: tr("scopeNeeds")
              }
            )
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `${C("toolbar-group")} ${C("toolbar-filters")}`, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "select",
              {
                className: C("select"),
                "aria-label": tr("filterType"),
                value: kind,
                onChange: (event) => setKind(event.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "all", children: tr("kindAll") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "issue", children: tr("kindIssue") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "pull", children: tr("kindPull") })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "select",
              {
                className: C("select"),
                "aria-label": tr("filterState"),
                value: listState,
                onChange: (event) => changeListState(event.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "open", children: tr("stateOpen") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "closed", children: tr("stateClosed") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "all", children: tr("stateAll") })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "input",
              {
                className: C("search"),
                type: "search",
                value: search,
                "aria-label": tr("filterSearch"),
                placeholder: tr("searchPlaceholder"),
                onChange: (event) => setSearch(event.target.value)
              }
            )
          ] })
        ] }, "toolbar");
        const layout = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("layout"), "data-detail-open": selected !== null ? "true" : "false", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", { className: C("list-pane"), "aria-label": tr("listLabel"), "aria-busy": listLoading ? "true" : void 0, children: listChildren }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", { className: C("detail-pane"), ref: detailPane, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            DetailPane,
            {
              t: tr,
              selected,
              detail,
              headingRef: detailHeading,
              onBack: goBack,
              onRetry: refresh
            }
          ) })
        ] }, "layout");
        content = [toolbar, layout];
      }
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, { t: tr, actions: headerActions }),
        content
      ] });
    }
    function installStyles() {
      const style = window.document.createElement("style");
      style.setAttribute("data-plugin", "dsh-plugin-github");
      style.textContent = STYLES;
      window.document.head.append(style);
      return () => style.remove();
    }
    var inject = ["slots", "locale"];
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), "github: dictionaries");
      ctx.effect(installStyles, "github: styles");
      const t = ctx.locale.bind(NS);
      ctx.slots.inject(
        "main",
        () => ctx.slots.register(
          {
            name: "main",
            key: PANEL_ID,
            locale: NS
          },
          GitHubPanel
        )
      );
      ctx.slots.inject(
        "sidebar.panellist",
        () => ctx.slots.register(
          {
            name: "sidebar.panellist",
            id: PANEL_ID,
            order: 20,
            locale: NS,
            label: () => t("panel")
          },
          GitHubPanelIcon
        )
      );
    }
    return module.exports;
  },
});
