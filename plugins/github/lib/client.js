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

    // src/github-panel.tsx
    var import_react6 = require("react");

    // src/format.ts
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

    // src/locales.ts
    var en = {
      panel: "GitHub",
      title: "GitHub",
      refresh: "Refresh",
      refreshing: "Refreshing…",
      retry: "Retry",
      loadingSettings: "Loading GitHub…",
      homeTitle: "Welcome to GitHub",
      homeIntro: "Choose a repository to browse its issues and pull requests.",
      ghUnauthenticated: "The GitHub CLI (gh) is not signed in. Run this command on the host, then reopen the panel:",
      ghMissing: "The GitHub CLI (gh) is not installed on the host. Install it, then run gh auth login.",
      ghUnavailable: "The GitHub CLI (gh) could not be started.",
      storedRepositories: "Your repositories",
      addRepository: "Add repository",
      adding: "Adding…",
      add: "Add",
      repositoryField: "Repository",
      repositoryPlaceholder: "octocat/hello-world",
      repositoryHelp: "Enter owner/name or a GitHub URL.",
      repositoryExists: "That repository is already stored.",
      needRepository: "Enter a repository.",
      switchRepository: "Switch repository",
      removeRepository: "Remove",
      removing: "Removing…",
      noRepositoriesTitle: "No repositories yet",
      noRepositories: "Add your first repository to start browsing issues and pull requests.",
      cancel: "Cancel",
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
      loadingItems: "Loading issues and pull requests…",
      loadingDetail: "Loading the item…",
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
      "error.repositories-missing": "No repositories are stored. Add one from the GitHub page.",
      "error.gh-missing": "The GitHub CLI (gh) is not installed on the host, or it is not on PATH.",
      "error.gh-unavailable": "The GitHub CLI (gh) could not be started.",
      "error.gh-unauthenticated": "The GitHub CLI (gh) is not signed in. Run gh auth login on the host.",
      "error.gh-timeout": "The GitHub CLI did not finish in time. Try again.",
      "error.gh-output-too-large": "The GitHub CLI returned more data than the plugin can read.",
      "error.forbidden": "The signed-in GitHub CLI account cannot access this repository. It needs access to Issues and Pull requests.",
      "error.not-found": "GitHub could not find that repository or item for the signed-in GitHub CLI account. Check the name and the account’s repository access.",
      "error.rate-limited": "GitHub’s API rate limit was reached. Try again later.",
      rateLimitedUntil: "The limit resets at",
      "error.network": "Could not reach GitHub. Check the network connection.",
      "error.timeout": "GitHub took too long to answer. Try again.",
      "error.github-error": "GitHub returned an error.",
      "error.cancelled": "The request was cancelled.",
      "error.invalid-request": "The request was not valid.",
      "error.invalid-settings": "The settings request was not valid.",
      "error.invalid-repositories": "These repositories are not valid:",
      "error.invalid-repo": "That repository is not configured.",
      "error.invalid-number": "That item number is not valid.",
      "error.invalid-state": "That state filter is not valid.",
      "error.too-many-repositories": "At most 20 repositories are supported here.",
      "error.storage-error": "Could not read or write the plugin’s settings file.",
      "error.internal": "Unexpected plugin error."
    };
    var zh = {
      panel: "GitHub",
      title: "GitHub",
      refresh: "刷新",
      refreshing: "刷新中…",
      retry: "重试",
      loadingSettings: "正在加载 GitHub…",
      homeTitle: "欢迎使用 GitHub",
      homeIntro: "选择一个仓库，查看其中的 Issue 和 Pull request。",
      ghUnauthenticated: "GitHub CLI（gh）尚未登录。请在主机上运行以下命令，然后重新打开面板：",
      ghMissing: "主机上未安装 GitHub CLI（gh）。请先安装，再运行 gh auth login。",
      ghUnavailable: "无法启动 GitHub CLI（gh）。",
      storedRepositories: "你的仓库",
      addRepository: "添加仓库",
      adding: "添加中…",
      add: "添加",
      repositoryField: "仓库",
      repositoryPlaceholder: "octocat/hello-world",
      repositoryHelp: "输入 owner/name 或 GitHub 地址。",
      repositoryExists: "该仓库已在列表中。",
      needRepository: "请输入仓库。",
      switchRepository: "切换仓库",
      removeRepository: "移除",
      removing: "移除中…",
      noRepositoriesTitle: "还没有仓库",
      noRepositories: "添加你的第一个仓库，开始查看 Issue 和 Pull request。",
      cancel: "取消",
      scopeGroupLabel: "范围",
      scopeAll: "全部",
      scopeNeeds: "需要我处理",
      scopeNeedsHint: "分配给你或正在等待你评审",
      filterType: "条目类型",
      kindAll: "全部类型",
      kindIssue: "Issue",
      kindPull: "Pull request",
      filterState: "状态",
      stateOpen: "开启",
      stateClosed: "已关闭",
      stateMerged: "已合并",
      stateAll: "开启和已关闭",
      filterSearch: "筛选条目",
      searchPlaceholder: "按标题、编号或作者筛选",
      listLabel: "Issue 和 Pull request",
      loadingItems: "正在加载 Issue 和 Pull request…",
      loadingDetail: "正在加载条目…",
      refreshed: "已刷新",
      staleResults: "正在显示上一次的结果。",
      emptyAllTitle: "没有可显示的条目",
      emptyAll: "没有符合筛选条件的 Issue 或 Pull request。",
      emptyNeedsTitle: "没有需要你处理的条目",
      emptyNeeds: "没有符合筛选条件的指派条目或评审请求。",
      emptyViewer: "GitHub 没有返回当前登录用户，无法判断“需要我处理”。",
      selectItem: "选择一条 Issue 或 Pull request 来阅读。",
      openOnGitHub: "在 GitHub 上打开",
      back: "返回列表",
      noDescription: "没有描述。",
      comments: "评论",
      noComments: "暂无评论。",
      commentsUnavailable: "无法加载评论。",
      commentsTruncated: "仅显示前 100 条评论。请到 GitHub 查看完整讨论。",
      truncated: "每个仓库最多显示最近更新的 100 条 Issue 和 Pull request。",
      updated: "更新于",
      labels: "标签",
      assignees: "负责人",
      files: "个文件",
      draft: "草稿",
      reviewRequested: "等待评审",
      assigned: "已分配",
      untitled: "无标题",
      "error.repositories-missing": "还没有保存仓库，请在 GitHub 页面添加。",
      "error.gh-missing": "主机上未安装 GitHub CLI（gh），或它不在 PATH 中。",
      "error.gh-unavailable": "无法启动 GitHub CLI（gh）。",
      "error.gh-unauthenticated": "GitHub CLI（gh）尚未登录。请在主机上运行 gh auth login。",
      "error.gh-timeout": "GitHub CLI 响应超时，请重试。",
      "error.gh-output-too-large": "GitHub CLI 返回的数据超过了插件可读取的大小。",
      "error.forbidden": "已登录的 GitHub CLI 账号无法访问这个仓库。该账号需要 Issue 和 Pull request 的访问权限。",
      "error.not-found": "已登录的 GitHub CLI 账号找不到这个仓库或条目。请检查名称和该账号的仓库访问权限。",
      "error.rate-limited": "已达到 GitHub API 速率限制，请稍后再试。",
      rateLimitedUntil: "限制重置时间：",
      "error.network": "无法连接 GitHub，请检查网络。",
      "error.timeout": "GitHub 响应超时，请重试。",
      "error.github-error": "GitHub 返回了错误。",
      "error.cancelled": "请求已取消。",
      "error.invalid-request": "请求无效。",
      "error.invalid-settings": "设置请求无效。",
      "error.invalid-repositories": "以下仓库无效：",
      "error.invalid-repo": "该仓库未配置。",
      "error.invalid-number": "条目编号无效。",
      "error.invalid-state": "状态筛选值无效。",
      "error.too-many-repositories": "这里最多支持 20 个仓库。",
      "error.storage-error": "无法读取或写入插件的设置文件。",
      "error.internal": "插件发生了意外错误。"
    };

    // src/errors.ts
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

    // src/api.ts
    function normalizeState(body) {
      const record = asObject(body);
      const gh = asObject(record.gh);
      const status = gh.status;
      return {
        configured: record.configured === true,
        repositories: Array.isArray(record.repositories) ? record.repositories.filter((repository) => typeof repository === "string") : [],
        gh: {
          status: status === "ready" || status === "unauthenticated" || status === "missing" || status === "unavailable" ? status : "unavailable",
          message: typeof gh.message === "string" ? gh.message : null,
          signIn: typeof gh.signIn === "string" ? gh.signIn : null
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

    // src/constants.ts
    var NS = "dsh-plugin-github";
    var PANEL_ID = "github";
    var ROUTES = Object.freeze({
      state: "api/dsh-plugin-github/state",
      settings: "api/dsh-plugin-github/settings",
      items: "api/dsh-plugin-github/items",
      detail: "api/dsh-plugin-github/detail"
    });
    var C = (name) => `dsh-plugin-github-${name}`;

    // src/ui.tsx
    var import_react4 = require("react");

    // ../../node_modules/lucide-react/dist/esm/createLucideIcon.mjs
    var import_react3 = require("react");

    // ../../node_modules/lucide-react/dist/esm/shared/src/utils/toKebabCase.mjs
    var toKebabCase = (value) => (value.match(/\d+[xX]\d+|[A-Z]?[a-z]+|[A-Z]|\d+/g) ?? []).join("-").toLowerCase();

    // ../../node_modules/lucide-react/dist/esm/shared/src/utils/toLucideIconData.mjs
    function toLucideIconData(iconName, iconNode, aliases = []) {
      if (iconNode == null) {
        throw new Error("[lucide]: iconNode is required when icon name is used");
      }
      return {
        name: toKebabCase(iconName),
        size: 24,
        node: iconNode,
        ...aliases.length > 0 ? { aliases } : {}
      };
    }

    // ../../node_modules/lucide-react/dist/esm/shared/src/utils/toCamelCase.mjs
    var toCamelCase = (string) => {
      let out = "";
      let upperNext = false;
      for (const ch of string) {
        if (ch === "-" || ch === "_" || ch <= " ") {
          upperNext = out.length > 0;
          continue;
        }
        if (out.length === 0) {
          out += ch.toLowerCase();
        } else {
          out += upperNext ? ch.toUpperCase() : ch;
        }
        upperNext = false;
      }
      return out;
    };

    // ../../node_modules/lucide-react/dist/esm/shared/src/utils/toPascalCase.mjs
    var toPascalCase = (string) => {
      const camelCase = toCamelCase(string);
      return camelCase.charAt(0).toUpperCase() + camelCase.slice(1);
    };

    // ../../node_modules/lucide-react/dist/esm/Icon.mjs
    var import_react2 = require("react");

    // ../../node_modules/lucide-react/dist/esm/shared/src/utils/mergeClasses.mjs
    var mergeClasses = (...classes) => {
      const tokens = /* @__PURE__ */ new Set();
      for (const cls of classes) {
        if (typeof cls !== "string") continue;
        for (const token of cls.split(/\s+/)) {
          if (token) tokens.add(token);
        }
      }
      return [...tokens].join(" ");
    };

    // ../../node_modules/lucide-react/dist/esm/shared/src/build/defaultAttributes.mjs
    var defaultAttributes = {
      xmlns: "http://www.w3.org/2000/svg",
      width: 24,
      height: 24,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    };

    // ../../node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconNode.mjs
    function isDefined(value) {
      return value !== null && value !== void 0;
    }
    function buildLucideIconNode(icon, params = {}) {
      const attributeNames = params.attributeNames ?? {};
      const getAttributeName = (attributeName) => attributeNames[attributeName] ?? attributeName;
      const viewBoxWidth = icon.size ?? icon.width ?? defaultAttributes["width"];
      const viewBoxHeight = icon.size ?? icon.height ?? defaultAttributes["height"];
      const aliasClassNames = icon.aliases?.filter((alias) => typeof alias === "string" && alias.trim() !== "").map((alias) => `lucide-${alias}`) ?? [];
      const iconClassNames = [...icon.name ? [`lucide-${icon.name}`] : [], ...aliasClassNames];
      const classNamesFromClassName = params.className?.split(" ").filter(Boolean) ?? [];
      const className = params.includeDefaultClasses === false ? mergeClasses(...classNamesFromClassName) : mergeClasses("lucide", ...iconClassNames, ...classNamesFromClassName);
      let calculatedStrokeWidth = params.strokeWidth ?? defaultAttributes["stroke-width"];
      if (params.absoluteStrokeWidth) {
        const scaled = Number(calculatedStrokeWidth) * Number(icon.size ?? icon.width ?? defaultAttributes["width"]) / Number(params.size ?? params.width ?? defaultAttributes["width"]);
        if (Number.isFinite(scaled)) calculatedStrokeWidth = scaled;
      }
      const attributes = {
        ...Object.entries(defaultAttributes).reduce((attrs, [attrName, value]) => {
          attrs[getAttributeName(attrName)] = value;
          return attrs;
        }, {}),
        ..."color" in params && params.color && {
          [getAttributeName("stroke")]: params.color
        },
        ..."size" in params && isDefined(params.size) && {
          [getAttributeName("width")]: params.size,
          [getAttributeName("height")]: params.size
        },
        ..."width" in params && isDefined(params.width) && {
          [getAttributeName("width")]: params.width
        },
        ..."height" in params && isDefined(params.height) && {
          [getAttributeName("height")]: params.height
        },
        [getAttributeName("stroke-width")]: calculatedStrokeWidth,
        ...className && {
          [getAttributeName("class")]: className
        },
        [getAttributeName("viewBox")]: `0 0 ${viewBoxWidth} ${viewBoxHeight}`,
        ...params.hasA11yProp === false ? {
          [getAttributeName("aria-hidden")]: "true"
        } : {},
        ..."attributes" in params && params.attributes
      };
      return [
        "svg",
        attributes,
        icon.node.map((child) => {
          const [name, attrs, children] = child;
          const nextAttrs = params.nonScalingStroke ? { [getAttributeName("vector-effect")]: "non-scaling-stroke", ...attrs } : attrs;
          return children ? [name, nextAttrs, children] : [name, nextAttrs];
        })
      ];
    }

    // ../../node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconForReact.mjs
    function buildLucideIconForReact(icon, params = {}) {
      return buildLucideIconNode(icon, {
        ...params,
        attributeNames: {
          ...params.attributeNames,
          class: "className",
          "stroke-width": "strokeWidth",
          "stroke-linecap": "strokeLinecap",
          "stroke-linejoin": "strokeLinejoin",
          "vector-effect": "vectorEffect"
        }
      });
    }

    // ../../node_modules/lucide-react/dist/esm/shared/src/utils/hasA11yProp.mjs
    var hasA11yProp = (props) => {
      if (props == null || typeof props !== "object") {
        return false;
      }
      for (const prop in props) {
        if (Object.prototype.hasOwnProperty.call(props, prop) && (prop.startsWith("aria-") || prop === "role" || prop === "title") && props[prop] != null) {
          return true;
        }
      }
      return false;
    };

    // ../../node_modules/lucide-react/dist/esm/context.mjs
    var import_react = require("react");
    var LucideContext = (0, import_react.createContext)({});
    var useLucideContext = () => (0, import_react.useContext)(LucideContext);

    // ../../node_modules/lucide-react/dist/esm/Icon.mjs
    var Icon = (0, import_react2.forwardRef)(
      ({
        color,
        size,
        width,
        height,
        strokeWidth,
        absoluteStrokeWidth,
        nonScalingStroke,
        className = "",
        children,
        iconNode = [],
        icon = {
          node: iconNode,
          aliases: [],
          size: 24
        },
        ...rest
      }, ref) => {
        const {
          size: contextSize = 24,
          strokeWidth: contextStrokeWidth = 2,
          absoluteStrokeWidth: contextAbsoluteStrokeWidth = false,
          nonScalingStroke: contextNonScalingStroke = false,
          color: contextColor = "currentColor",
          className: contextClass = ""
        } = useLucideContext() ?? {};
        const hasAccessibleProp = hasA11yProp(rest);
        const [name, svgAttributes, builtIconNode = []] = buildLucideIconForReact(icon, {
          color: color ?? contextColor,
          width: width ?? size ?? contextSize,
          height: height ?? size ?? contextSize,
          strokeWidth: strokeWidth ?? contextStrokeWidth,
          absoluteStrokeWidth: absoluteStrokeWidth ?? contextAbsoluteStrokeWidth,
          nonScalingStroke: nonScalingStroke ?? contextNonScalingStroke,
          className: mergeClasses(contextClass, className),
          hasA11yProp: hasAccessibleProp,
          attributes: rest
        });
        return (0, import_react2.createElement)(
          name,
          {
            ref,
            ...svgAttributes
          },
          [
            ...builtIconNode.map(([tag, attrs]) => (0, import_react2.createElement)(tag, attrs)),
            ...Array.isArray(children) ? children : [children]
          ]
        );
      }
    );

    // ../../node_modules/lucide-react/dist/esm/createLucideIcon.mjs
    function createLucideIcon(iconDataOrName, iconNode = [], aliases = []) {
      const iconData = typeof iconDataOrName === "string" ? toLucideIconData(iconDataOrName, iconNode, aliases) : iconDataOrName;
      const Component = (0, import_react3.forwardRef)(
        ({ className, ...props }, ref) => (0, import_react3.createElement)(Icon, {
          ref,
          icon: iconData,
          className,
          ...props
        })
      );
      if (iconData.name) {
        Component.displayName = toPascalCase(iconData.name);
      }
      return Component;
    }

    // ../../node_modules/lucide-react/dist/esm/icons/arrow-left-right.mjs
    var __iconData = {
      name: "arrow-left-right",
      size: 24,
      node: [
        ["path", { d: "M8 3 4 7l4 4", key: "9rb6wj" }],
        ["path", { d: "M4 7h16", key: "6tx8e3" }],
        ["path", { d: "m16 21 4-4-4-4", key: "siv7j2" }],
        ["path", { d: "M20 17H4", key: "h6l3hr" }]
      ]
    };
    __iconData.node;
    var ArrowLeftRight = createLucideIcon(__iconData);

    // ../../node_modules/lucide-react/dist/esm/icons/loader-circle.mjs
    var __iconData2 = {
      name: "loader-circle",
      size: 24,
      node: [["path", { d: "M21 12a9 9 0 1 1-6.219-8.56", key: "13zald" }]],
      aliases: ["loader-2"]
    };
    __iconData2.node;
    var LoaderCircle = createLucideIcon(__iconData2);

    // ../../node_modules/lucide-react/dist/esm/icons/refresh-cw.mjs
    var __iconData3 = {
      name: "refresh-cw",
      size: 24,
      node: [
        ["path", { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", key: "v9h5vc" }],
        ["path", { d: "M21 3v5h-5", key: "1q7to0" }],
        ["path", { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", key: "3uifl3" }],
        ["path", { d: "M8 16H3v5", key: "1cv678" }]
      ]
    };
    __iconData3.node;
    var RefreshCw = createLucideIcon(__iconData3);

    // ../../node_modules/lucide-react/dist/esm/icons/trash.mjs
    var __iconData4 = {
      name: "trash",
      size: 24,
      node: [
        ["path", { d: "M10 11v6", key: "nco0om" }],
        ["path", { d: "M14 11v6", key: "outv1u" }],
        ["path", { d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6", key: "miytrc" }],
        ["path", { d: "M3 6h18", key: "d0wm0j" }],
        ["path", { d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2", key: "e791ji" }]
      ],
      aliases: ["trash-2"]
    };
    __iconData4.node;
    var Trash = createLucideIcon(__iconData4);

    // src/ui.tsx
    var import_jsx_runtime = require("react/jsx-runtime");
    function PageHeader({
      t,
      repository,
      onSwitchRepository,
      onRefresh = null,
      refreshing = false
    }) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", { className: C("header"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("title-row"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", { className: C("title"), children: t("title") }),
        typeof repository === "string" && repository !== "" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("current-repository"), children: repository }) : null,
        typeof onSwitchRepository === "function" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "button",
          {
            type: "button",
            className: `${C("icon-button")} ${C("switch-repository")}`,
            "aria-label": t("switchRepository"),
            title: t("switchRepository"),
            onClick: onSwitchRepository,
            children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { size: 14, strokeWidth: 2, "aria-hidden": "true", focusable: "false" })
          }
        ) : null,
        typeof onRefresh === "function" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "button",
          {
            type: "button",
            className: `${C("icon-button")} ${C("refresh")}`,
            "aria-label": refreshing ? t("refreshing") : t("refresh"),
            title: refreshing ? t("refreshing") : t("refresh"),
            "aria-busy": refreshing ? "true" : void 0,
            disabled: refreshing,
            onClick: onRefresh,
            children: refreshing ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { size: 14, strokeWidth: 2, "aria-hidden": "true", focusable: "false" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { size: 14, strokeWidth: 2, "aria-hidden": "true", focusable: "false" })
          }
        ) : null
      ] }) });
    }
    function Notices({ t, notices }) {
      if (!Array.isArray(notices) || notices.length === 0) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("notices"), children: notices.map((notice, index) => {
        const { tone, repo, ...error } = notice;
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: `${C("notice")} ${C("notice-" + (tone === "warn" ? "warn" : "error"))}`, children: [
          repo ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("notice-repo"), children: `${repo} — ` }) : null,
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
      const clean = (0, import_react4.useMemo)(() => sanitizeGitHubHtml(html, baseUrl), [html, baseUrl]);
      if (clean !== "") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: C("markdown"), dangerouslySetInnerHTML: { __html: clean } });
      }
      if (typeof text === "string" && text.trim() !== "") {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: C("plain"), children: text });
      }
      return null;
    }
    function GhStatus({ t, gh }) {
      if (gh.status === "ready") return null;
      const statusKey = gh.status === "unauthenticated" ? "ghUnauthenticated" : gh.status === "missing" ? "ghMissing" : "ghUnavailable";
      const signIn = gh.status === "unauthenticated" ? gh.signIn : null;
      const detail = gh.status === "unavailable" && gh.message !== null && gh.message.trim() !== "" ? gh.message : null;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("gh-alert"), role: "status", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t(statusKey) }),
        signIn !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: C("code"), children: signIn }) : null,
        detail !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: detail }) : null
      ] });
    }

    // src/detail-pane.tsx
    var import_jsx_runtime2 = require("react/jsx-runtime");
    function DetailPane({
      t,
      selected,
      detail,
      onBack,
      onRetry,
      headingRef
    }) {
      if (selected === null) {
        return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("empty"), children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: C("empty-text"), children: t("selectItem") }) });
      }
      const back = /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "button",
        {
          type: "button",
          className: `${C("icon-button")} ${C("back")}`,
          "aria-label": t("back"),
          title: t("back"),
          onClick: onBack,
          children: "←"
        }
      );
      const fallbackTitle = selected.title || t("untitled");
      const fallbackLink = typeof selected.url === "string" && selected.url !== "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { className: C("link"), href: selected.url, target: "_blank", rel: "noopener noreferrer", children: t("openOnGitHub") }) : null;
      if (detail === null || detail.status === "loading") {
        return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("detail"), children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("detail-top"), children: [
          back,
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("detail-heading"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { ref: headingRef, tabIndex: -1, className: C("detail-title"), children: fallbackTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: C("muted"), role: "status", children: t("loadingDetail") })
          ] }),
          fallbackLink ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("detail-actions"), children: fallbackLink }) : null
        ] }) });
      }
      if (detail.status === "error") {
        return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("detail"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("detail-top"), children: [
            back,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("detail-heading"), children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { ref: headingRef, tabIndex: -1, className: C("detail-title"), children: fallbackTitle }) }),
            fallbackLink ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("detail-actions"), children: fallbackLink }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Notices, { t, notices: [errorNotice(detail.error)] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("form-actions"), children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: C("button"), onClick: onRetry, children: t("retry") }) })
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
      const link = typeof url === "string" && url !== "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { className: C("link"), href: url, target: "_blank", rel: "noopener noreferrer", children: t("openOnGitHub") }) : null;
      const labels = Array.isArray(issue.labels) ? issue.labels : [];
      const assignees = Array.isArray(issue.assignees) ? issue.assignees : [];
      const hasBody = typeof issue.bodyHtml === "string" && issue.bodyHtml.trim() !== "" || typeof issue.body === "string" && issue.body.trim() !== "";
      const metaItems = [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(StateBadge, { state: issue.state ?? selected.state ?? "open", t }, "state"),
        issue.draft ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("pill"), children: t("draft") }, "draft") : null,
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: `${issue.repo ?? selected.repo}#${issue.number ?? selected.number}` }, "number"),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: `@${issue.author ?? "ghost"}` }, "author"),
        issue.updatedAt ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: `${t("updated")} ${formatDateTime(issue.updatedAt)}` }, "updated") : null
      ].filter((item) => item !== null);
      const facts = [];
      if (labels.length > 0) {
        facts.push(
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("fact"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("fact-label"), children: t("labels") }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("pills"), children: labels.map((label, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("pill"), children: label.name ?? "" }, `${label.name ?? "label"}-${index}`)) })
          ] }, "labels")
        );
      }
      if (assignees.length > 0) {
        facts.push(
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("fact"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("fact-label"), children: t("assignees") }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("pills"), children: assignees.map((login, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("pill"), children: `@${login}` }, `${login}-${index}`)) })
          ] }, "assignees")
        );
      }
      const pullFacts = [];
      if (pull !== null) {
        if (pull.headRef && pull.baseRef) {
          pullFacts.push(
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("code", { className: C("code"), children: `${pull.headRef} → ${pull.baseRef}` }, "branches")
          );
        }
        if (pull.changedFiles !== null && pull.changedFiles !== void 0) {
          pullFacts.push(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: `${pull.changedFiles} ${t("files")}` }, "files"));
        }
        if (pull.additions !== null || pull.deletions !== null) {
          pullFacts.push(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: `+${pull.additions ?? 0} −${pull.deletions ?? 0}` }, "lines"));
        }
      }
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("article", { className: C("detail"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("detail-top"), children: [
          back,
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("detail-heading"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { ref: headingRef, tabIndex: -1, className: C("detail-title"), children: title }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("detail-meta"), children: metaItems })
          ] }),
          link ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("detail-actions"), children: link }) : null
        ] }),
        warnings.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Notices, { t, notices: warnings }) : null,
        facts.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("facts"), children: facts }) : null,
        pullFacts.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: C("pull-facts"), children: pullFacts }) : null,
        hasBody ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RichText, { html: issue.bodyHtml, text: issue.body, baseUrl: url || "https://github.com" }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: C("muted"), children: t("noDescription") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: C("detail-section"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { className: C("detail-section-title"), children: `${t("comments")}${commentsTotal > 0 ? ` (${commentsTotal})` : ""}` }),
          data.commentsLoaded === false ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: C("muted"), children: t("commentsUnavailable") }) : comments.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: C("muted"), children: t("noComments") }) : comments.map((comment, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("comment"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("comment-head"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("comment-author"), children: `@${comment.author ?? "ghost"}` }),
              comment.createdAt ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: formatDateTime(comment.createdAt) }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              RichText,
              {
                html: comment.bodyHtml,
                text: comment.body,
                baseUrl: comment.url || url || "https://github.com"
              }
            )
          ] }, comment.id ?? index)),
          data.commentsLoaded !== false && data.commentsTruncated === true ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: C("muted"), children: t("commentsTruncated") }) : null
        ] })
      ] });
    }

    // src/icons.tsx
    var import_jsx_runtime3 = require("react/jsx-runtime");
    var GITHUB_MARK_PATH = "M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656";
    function KindIcon({ kind, size = 14 }) {
      const edge = typeof size === "number" ? size : 14;
      if (kind === "pull") {
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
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
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: 4, cy: 3.2, r: 1.6, fill: "currentColor", stroke: "none" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: 4, cy: 12.8, r: 1.6, fill: "currentColor", stroke: "none" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: 12, cy: 3.2, r: 1.6, fill: "currentColor", stroke: "none" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M4 4.8v6.4" }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M4 9.2h2a6 6 0 0 0 6-6" })
            ]
          }
        );
      }
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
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
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: 8, cy: 8, r: 6 }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { cx: 8, cy: 8, r: 1.5, fill: "currentColor", stroke: "none" })
          ]
        }
      );
    }
    function GitHubPanelIcon({ size }) {
      const edge = typeof size === "number" ? size : 16;
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("svg", { width: edge, height: edge, viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": "true", focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: GITHUB_MARK_PATH }) });
    }
    function RepositoryIcon({ size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 16 16",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
          focusable: "false",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M3 2.5h7.5A1.5 1.5 0 0 1 12 4v9H4.5A1.5 1.5 0 0 1 3 11.5v-9Z" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M3 11.5A1.5 1.5 0 0 1 4.5 10H12" })
          ]
        }
      );
    }

    // src/item-row.tsx
    var import_jsx_runtime4 = require("react/jsx-runtime");
    function ItemRow({
      t,
      item,
      selected,
      onSelect
    }) {
      const badges = [];
      if (item.draft) {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("pill"), children: t("draft") }, "draft")
        );
      }
      if (item.state === "closed" || item.state === "merged") {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(StateBadge, { state: item.state, t }) }, "state")
        );
      }
      const reasons = Array.isArray(item.needsMe) ? item.needsMe : [];
      if (reasons.includes("review")) {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("pill"), children: t("reviewRequested") }, "review")
        );
      }
      if (reasons.includes("assigned")) {
        badges.push(
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("pill"), children: t("assigned") }, "assigned")
        );
      }
      const meta = [`${item.repo}#${item.number}`, `@${item.author}`, formatShortDate(item.updatedAt)].filter((part) => part !== "").join(" · ");
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          type: "button",
          className: C("row"),
          "aria-current": selected ? "true" : void 0,
          onClick: (event) => onSelect(item, event.currentTarget),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("row-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(KindIcon, { kind: item.kind }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: C("row-main"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("row-title"), children: item.title || t("untitled") }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("row-meta"), title: formatDateTime(item.updatedAt), children: meta }),
              badges.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("row-badges"), children: badges }) : null
            ] })
          ]
        }
      ) });
    }

    // src/repositories-home.tsx
    var import_react5 = require("react");
    var import_jsx_runtime5 = require("react/jsx-runtime");
    function RepositoriesHome({
      t,
      state,
      onOpen,
      onAdd,
      onRemove
    }) {
      const [adding, setAdding] = (0, import_react5.useState)(false);
      const [repositoryText, setRepositoryText] = (0, import_react5.useState)("");
      const [addBusy, setAddBusy] = (0, import_react5.useState)(false);
      const [addError, setAddError] = (0, import_react5.useState)(null);
      const [removing, setRemoving] = (0, import_react5.useState)(null);
      const [removeError, setRemoveError] = (0, import_react5.useState)(null);
      const busy = addBusy || removing !== null;
      const openAdd = () => {
        setAdding(true);
        setAddError(null);
      };
      const closeAdd = () => {
        if (addBusy) return;
        setAdding(false);
        setRepositoryText("");
        setAddError(null);
      };
      const submitAdd = async (event) => {
        event.preventDefault();
        if (busy) return;
        if (repositoryText.trim() === "") {
          setAddError(t("needRepository"));
          return;
        }
        setAddBusy(true);
        setAddError(null);
        try {
          const added = await onAdd(repositoryText.trim());
          if (!added) {
            setAddError(t("repositoryExists"));
            return;
          }
          setAdding(false);
          setRepositoryText("");
        } catch (failure) {
          setAddError(describeError(failure, t));
        } finally {
          setAddBusy(false);
        }
      };
      const remove = async (repository) => {
        if (busy) return;
        setRemoving(repository);
        setRemoveError(null);
        try {
          await onRemove(repository);
        } catch (failure) {
          setRemoveError(describeError(failure, t));
        } finally {
          setRemoving(null);
        }
      };
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: `${C("content")} ${C("content-home")}`, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
        "section",
        {
          className: C("home"),
          "aria-labelledby": "dsh-plugin-github-home-title",
          "aria-busy": busy ? "true" : void 0,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("home-hero"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("home-mark"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(GitHubPanelIcon, { size: 48 }) }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h2", { id: "dsh-plugin-github-home-title", className: C("home-title"), children: t("homeTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("home-intro"), children: t("homeIntro") }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(GhStatus, { t, gh: state.gh }),
              adding ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("form", { className: C("add-form"), onSubmit: submitAdd, "aria-busy": addBusy ? "true" : void 0, children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("field"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { className: C("field-label"), htmlFor: "dsh-plugin-github-add-repository", children: t("repositoryField") }),
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                    "input",
                    {
                      id: "dsh-plugin-github-add-repository",
                      className: C("input"),
                      name: "repository",
                      type: "text",
                      value: repositoryText,
                      placeholder: t("repositoryPlaceholder"),
                      spellCheck: false,
                      autoComplete: "off",
                      autoFocus: true,
                      disabled: busy,
                      onChange: (event) => setRepositoryText(event.target.value)
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("hint"), children: t("repositoryHelp") })
                ] }),
                addError !== null ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("form-error"), role: "alert", children: addError }) : null,
                /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("form-actions"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "submit", className: `${C("button")} ${C("button-primary")}`, disabled: busy, children: addBusy ? t("adding") : t("add") }),
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: C("button"), disabled: busy, onClick: closeAdd, children: t("cancel") })
                ] })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                "button",
                {
                  type: "button",
                  className: `${C("button")} ${C("button-primary")} ${C("home-add")}`,
                  disabled: busy,
                  onClick: openAdd,
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("home-add-icon"), "aria-hidden": "true", children: "+" }),
                    t("addRepository")
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("home-section"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h3", { className: C("home-section-title"), children: t("storedRepositories") }),
              removeError !== null ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("form-error"), role: "alert", children: removeError }) : null,
              state.repositories.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("home-empty"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("home-empty-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RepositoryIcon, { size: 22 }) }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("empty-title"), children: t("noRepositoriesTitle") }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("empty-text"), children: t("noRepositories") })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("ul", { className: C("repository-list"), children: state.repositories.map((repository) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("li", { className: C("repository-row"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: C("repository-open"),
                    disabled: busy,
                    onClick: () => onOpen(repository),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("repository-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RepositoryIcon, {}) }),
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("repository-name"), children: repository }),
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("repository-open-hint"), "aria-hidden": "true", children: "→" })
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                  "button",
                  {
                    type: "button",
                    className: `${C("button")} ${C("button-danger")} ${C("repository-remove")}`,
                    disabled: busy,
                    "aria-label": removing === repository ? t("removing") : `${t("removeRepository")} ${repository}`,
                    title: removing === repository ? t("removing") : `${t("removeRepository")} ${repository}`,
                    onClick: () => remove(repository),
                    children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Trash, { size: 16, strokeWidth: 2, "aria-hidden": "true", focusable: "false" })
                  }
                )
              ] }, repository)) })
            ] })
          ]
        }
      ) });
    }

    // src/view-memory.ts
    var viewMemory = { repository: null, home: true };
    function rememberRepository(repository) {
      viewMemory.repository = repository;
      viewMemory.home = false;
    }
    function rememberWelcomePage() {
      viewMemory.home = true;
    }
    function forgetRepository() {
      viewMemory.repository = null;
      viewMemory.home = true;
    }
    function opensOnWelcomePage() {
      return viewMemory.home || viewMemory.repository === null;
    }

    // src/github-panel.tsx
    var import_jsx_runtime6 = require("react/jsx-runtime");
    function useNarrowLayout() {
      const query = "(max-width: 900px)";
      const read = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches;
      const [narrow, setNarrow] = (0, import_react6.useState)(read);
      (0, import_react6.useEffect)(() => {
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
    function GitHubPanel({ t }) {
      const tr = typeof t === "function" ? t : (key) => en[key] ?? key;
      const [phase, setPhase] = (0, import_react6.useState)("loading");
      const [state, setState] = (0, import_react6.useState)(null);
      const [stateError, setStateError] = (0, import_react6.useState)(null);
      const [activeRepository, setActiveRepository] = (0, import_react6.useState)(viewMemory.repository);
      const [home, setHome] = (0, import_react6.useState)(opensOnWelcomePage);
      const [list, setList] = (0, import_react6.useState)(null);
      const [listLoading, setListLoading] = (0, import_react6.useState)(false);
      const [listError, setListError] = (0, import_react6.useState)(null);
      const [listState, setListState] = (0, import_react6.useState)("open");
      const [scope, setScope] = (0, import_react6.useState)("all");
      const [kind, setKind] = (0, import_react6.useState)("all");
      const [search, setSearch] = (0, import_react6.useState)("");
      const [selected, setSelected] = (0, import_react6.useState)(null);
      const [detail, setDetail] = (0, import_react6.useState)(null);
      const [refreshTick, setRefreshTick] = (0, import_react6.useState)(0);
      const stateRequest = (0, import_react6.useRef)(0);
      const listRequest = (0, import_react6.useRef)(0);
      const detailRequest = (0, import_react6.useRef)(0);
      const detailPane = (0, import_react6.useRef)(null);
      const detailHeading = (0, import_react6.useRef)(null);
      const returnFocusTo = (0, import_react6.useRef)(null);
      const restoreFocus = (0, import_react6.useRef)(false);
      const narrow = useNarrowLayout();
      const applyState = (0, import_react6.useCallback)((body) => {
        const next = normalizeState(body);
        const remembered = viewMemory.repository;
        if (remembered !== null && !next.repositories.some((repository) => repository.toLowerCase() === remembered.toLowerCase())) {
          forgetRepository();
          setActiveRepository(null);
          setHome(true);
        }
        setState(next);
        setStateError(null);
        setPhase("ready");
      }, []);
      const loadState = (0, import_react6.useCallback)(async () => {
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
      (0, import_react6.useEffect)(() => {
        loadState();
      }, [loadState]);
      const loadList = (0, import_react6.useCallback)(async () => {
        if (activeRepository === null) return;
        const id = ++listRequest.current;
        setListLoading(true);
        setListError(null);
        try {
          const body = await apiRequest(
            `${ROUTES.items}?state=${encodeURIComponent(listState)}&repo=${encodeURIComponent(activeRepository)}`
          );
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
      }, [listState, activeRepository]);
      (0, import_react6.useEffect)(() => {
        if (phase !== "ready" || home || activeRepository === null) return;
        loadList();
      }, [phase, home, activeRepository, listState, refreshTick, loadList]);
      (0, import_react6.useEffect)(() => {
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
      (0, import_react6.useEffect)(() => {
        if (selected !== null && detailPane.current !== null) detailPane.current.scrollTop = 0;
      }, [selected]);
      const selectItem = (0, import_react6.useCallback)((item, trigger) => {
        returnFocusTo.current = trigger ?? null;
        setSelected(item);
      }, []);
      const goBack = (0, import_react6.useCallback)(() => {
        if (narrow) restoreFocus.current = true;
        setSelected(null);
      }, [narrow]);
      (0, import_react6.useEffect)(() => {
        if (!narrow || selected === null) return;
        const heading = detailHeading.current;
        if (heading !== null && typeof heading.focus === "function") heading.focus();
      }, [narrow, selected]);
      (0, import_react6.useEffect)(() => {
        if (selected !== null || !restoreFocus.current) return;
        restoreFocus.current = false;
        if (!narrow) return;
        const row = returnFocusTo.current;
        if (row !== null && row.isConnected !== false && typeof row.focus === "function") row.focus();
      }, [narrow, selected]);
      const changeListState = (0, import_react6.useCallback)(
        (value) => {
          if (value === listState) return;
          listRequest.current += 1;
          setListState(value);
          setList(null);
          setListError(null);
          setSelected(null);
        },
        [listState]
      );
      const refresh = (0, import_react6.useCallback)(() => {
        setRefreshTick((tick) => tick + 1);
      }, []);
      const saveRepositories = (0, import_react6.useCallback)(
        async (repositories) => {
          const payload = { repositories };
          const body = await apiRequest(ROUTES.settings, { method: "POST", body: JSON.stringify(payload) });
          applyState(body);
          setRefreshTick((tick) => tick + 1);
          return normalizeState(body);
        },
        [applyState]
      );
      const addRepository = (0, import_react6.useCallback)(
        async (repository) => {
          const before = state?.repositories ?? [];
          const next = await saveRepositories([...before, repository]);
          return next.repositories.length > before.length;
        },
        [saveRepositories, state]
      );
      const removeRepository = (0, import_react6.useCallback)(
        async (repository) => {
          const before = state?.repositories ?? [];
          await saveRepositories(before.filter((entry) => entry.toLowerCase() !== repository.toLowerCase()));
        },
        [saveRepositories, state]
      );
      const openRepository = (0, import_react6.useCallback)((repository) => {
        listRequest.current += 1;
        rememberRepository(repository);
        setActiveRepository(repository);
        setHome(false);
        setList(null);
        setListError(null);
        setSelected(null);
      }, []);
      const openHome = (0, import_react6.useCallback)(() => {
        listRequest.current += 1;
        rememberWelcomePage();
        setListLoading(false);
        setHome(true);
        setSelected(null);
      }, []);
      const listNotices = (0, import_react6.useMemo)(() => {
        const notices = [];
        if (listError !== null) notices.push(errorNotice(listError));
        if (list !== null) {
          for (const error of list.errors) notices.push({ tone: "error", ...error });
          for (const warning of list.warnings) notices.push({ tone: "warn", ...warning });
        }
        return notices;
      }, [list, listError]);
      const visibleItems = (0, import_react6.useMemo)(() => {
        const items = list?.items ?? [];
        const query = search.trim().toLowerCase();
        return items.filter((item) => {
          if (activeRepository === null || item.repo.toLowerCase() !== activeRepository.toLowerCase()) return false;
          if (scope === "needs" && !(Array.isArray(item.needsMe) && item.needsMe.length > 0)) return false;
          if (kind !== "all" && item.kind !== kind) return false;
          if (query === "") return true;
          const haystack = `${item.repo ?? ""}#${item.number ?? ""} ${item.title ?? ""} ${item.author ?? ""}`.toLowerCase();
          return haystack.includes(query);
        });
      }, [list, activeRepository, scope, kind, search]);
      const canRefresh = phase === "ready" && !home && activeRepository !== null;
      let content;
      if (phase === "loading") {
        content = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("state"), role: "status", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("state-card"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: tr("loadingSettings") }) }) });
      } else if (phase === "error") {
        content = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("state"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("state-card"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { role: "alert", children: describeError(stateError, tr) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: C("button"), onClick: loadState, children: tr("retry") })
        ] }) });
      } else if (home || activeRepository === null) {
        content = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          RepositoriesHome,
          {
            t: tr,
            state: state ?? normalizeState({}),
            onOpen: openRepository,
            onAdd: addRepository,
            onRemove: removeRepository
          }
        );
      } else {
        const listChildren = [];
        if (list === null) {
          if (listError !== null) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("inline-block"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Notices, { t: tr, notices: listNotices }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("form-actions"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: `${C("button")} ${C("button-primary")}`, onClick: refresh, children: tr("retry") }) })
              ] }, "load-error")
            );
          } else {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("state"), role: "status", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("state-card"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: tr("loadingItems") }) }) }, "loading")
            );
          }
        } else {
          if (listLoading) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("list-status"), role: "status", "aria-live": "polite", children: tr("refreshing") }, "refreshing")
            );
          }
          if (listNotices.length > 0) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("list-notices"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Notices, { t: tr, notices: listNotices }) }, "notices")
            );
          }
          if (listError !== null) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("list-status"), children: tr("staleResults") }, "stale")
            );
          }
          if (visibleItems.length > 0) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("ul", { className: C("list"), children: visibleItems.map((item) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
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
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("empty"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("empty-title"), children: needs ? tr("emptyNeedsTitle") : tr("emptyAllTitle") }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("empty-text"), children: text })
              ] }, "empty")
            );
          }
          if (list.truncated) {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("footer-note"), children: tr("truncated") }, "truncated")
            );
          }
          if (typeof list.fetchedAt === "string" && formatDateTime(list.fetchedAt) !== "") {
            listChildren.push(
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("footer-note"), children: `${tr("refreshed")} ${formatDateTime(list.fetchedAt)}` }, "refreshed")
            );
          }
        }
        const toolbar = /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("toolbar"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("toolbar-group"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("segmented"), role: "group", "aria-label": tr("scopeGroupLabel"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", "aria-pressed": scope === "all" ? "true" : "false", onClick: () => setScope("all"), children: tr("scopeAll") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
              "button",
              {
                type: "button",
                "aria-pressed": scope === "needs" ? "true" : "false",
                "aria-label": `${tr("scopeNeeds")} — ${tr("scopeNeedsHint")}`,
                title: tr("scopeNeedsHint"),
                onClick: () => setScope("needs"),
                children: tr("scopeNeeds")
              }
            )
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: `${C("toolbar-group")} ${C("toolbar-filters")}`, children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
              "select",
              {
                className: C("select"),
                "aria-label": tr("filterType"),
                value: kind,
                onChange: (event) => setKind(event.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: "all", children: tr("kindAll") }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: "issue", children: tr("kindIssue") }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: "pull", children: tr("kindPull") })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
              "select",
              {
                className: C("select"),
                "aria-label": tr("filterState"),
                value: listState,
                onChange: (event) => changeListState(event.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: "open", children: tr("stateOpen") }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: "closed", children: tr("stateClosed") }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: "all", children: tr("stateAll") })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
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
        const layout = /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("layout"), "data-detail-open": selected !== null ? "true" : "false", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("section", { className: C("list-pane"), "aria-label": tr("listLabel"), "aria-busy": listLoading ? "true" : void 0, children: listChildren }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("section", { className: C("detail-pane"), ref: detailPane, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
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
      return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          PageHeader,
          {
            t: tr,
            repository: home ? null : activeRepository,
            onSwitchRepository: home ? null : openHome,
            onRefresh: canRefresh ? refresh : null,
            refreshing: listLoading
          }
        ),
        content
      ] });
    }

    // src/client.tsx
    var inject = ["slots", "locale"];
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), "github: dictionaries");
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
    /*! Bundled license information:

    lucide-react/dist/esm/Icon.mjs:
      (**
       * @license lucide-react v1.94.0 - ISC
       *
       * This source code is licensed under the ISC license.
       * See the LICENSE file in the root directory of this source tree.
       *)
    */
    return module.exports;
  },
  meta: () => ({
    stylesheets: {
      "client.css": {
        text: () => "/* src/client.css */\n.dsh-plugin-github-page {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n  box-sizing: border-box;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n}\n.dsh-plugin-github-header {\n  flex: none;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  box-sizing: border-box;\n  padding: 28px clamp(20px, 4vw, 48px) 14px;\n}\nhtml[data-platform=darwin] .dsh-plugin-github-header {\n  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));\n}\n.dsh-plugin-github-title {\n  margin: 0;\n  font-size: 20px;\n  line-height: 28px;\n  font-weight: 500;\n}\n.dsh-plugin-github-title-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n}\n.dsh-plugin-github-current-repository {\n  max-width: 100%;\n  padding: 3px 10px;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 999px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-button {\n  flex: none;\n  height: 32px;\n  padding: 0 12px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 6px;\n  cursor: pointer;\n}\n.dsh-plugin-github-button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover-solid);\n}\n.dsh-plugin-github-button:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.dsh-plugin-github-button-primary {\n  color: var(--dsw-alias-brand-primary);\n  border-color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-github-button-danger {\n  color: var(--dsw-alias-state-error-primary);\n}\n.dsh-plugin-github-button-danger:hover:not(:disabled) {\n  border-color: var(--dsw-alias-state-error-primary);\n}\n.dsh-plugin-github-button:focus-visible,\n.dsh-plugin-github-icon-button:focus-visible,\n.dsh-plugin-github-segmented button:focus-visible,\n.dsh-plugin-github-row:focus-visible,\n.dsh-plugin-github-repository-open:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 2px;\n}\n.dsh-plugin-github-icon-button {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  font: inherit;\n  font-size: 18px;\n  line-height: 1;\n  color: var(--dsw-alias-label-primary);\n  background: transparent;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n  cursor: pointer;\n}\n.dsh-plugin-github-icon-button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n.dsh-plugin-github-icon-button:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.dsh-plugin-github-refresh[aria-busy=true] svg {\n  animation: dsh-plugin-github-refresh-spin 0.8s linear infinite;\n}\n@keyframes dsh-plugin-github-refresh-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}\n.dsh-plugin-github-back {\n  display: none;\n}\n.dsh-plugin-github-content {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  box-sizing: border-box;\n  padding: 8px clamp(20px, 4vw, 48px) 48px;\n}\n.dsh-plugin-github-setup {\n  display: flex;\n  flex-direction: column;\n  gap: 18px;\n  width: 100%;\n  max-width: 680px;\n  margin: 0 auto;\n}\n.dsh-plugin-github-setup-title {\n  margin: 0;\n  font-size: 18px;\n  line-height: 26px;\n  font-weight: 500;\n}\n.dsh-plugin-github-setup-intro {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-home {\n  display: flex;\n  flex-direction: column;\n  gap: 28px;\n  width: 100%;\n  max-width: 760px;\n  margin: 0 auto;\n  padding: clamp(12px, 4vh, 40px) 0 24px;\n}\n.dsh-plugin-github-content-home {\n  display: flex;\n  flex-direction: column;\n}\n.dsh-plugin-github-content-home .dsh-plugin-github-home {\n  margin-top: auto;\n  margin-bottom: auto;\n}\n.dsh-plugin-github-home-hero {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 10px;\n  text-align: center;\n}\n.dsh-plugin-github-home-mark {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-github-home-title {\n  margin: 0;\n  font-size: 24px;\n  line-height: 32px;\n  font-weight: 600;\n}\n.dsh-plugin-github-home-intro {\n  margin: 0;\n  max-width: 460px;\n  font-size: 14px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-gh-alert {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  width: 100%;\n  max-width: 560px;\n  margin-top: 6px;\n  padding: 10px 12px;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-secondary);\n  text-align: left;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 8px;\n}\n.dsh-plugin-github-home-add {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 36px;\n  margin-top: 6px;\n  padding: 0 16px;\n  font-weight: 500;\n}\n.dsh-plugin-github-home-add-icon {\n  font-size: 18px;\n  line-height: 1;\n  font-weight: 400;\n}\n.dsh-plugin-github-home-section {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n.dsh-plugin-github-home-section-title {\n  margin: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-github-add-form {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  box-sizing: border-box;\n  width: 100%;\n  max-width: 560px;\n  margin-top: 6px;\n  padding: 14px;\n  text-align: left;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n}\n.dsh-plugin-github-add-form .dsh-plugin-github-input {\n  background: var(--dsw-alias-bg-base);\n}\n.dsh-plugin-github-home-empty {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n  padding: 28px 20px;\n  text-align: center;\n  background: var(--dsw-alias-bg-base);\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 10px;\n}\n.dsh-plugin-github-home-empty-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 40px;\n  height: 40px;\n  margin-bottom: 2px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n}\n.dsh-plugin-github-repository-list {\n  list-style: none;\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 10px;\n  margin: 0;\n  padding: 0;\n}\n.dsh-plugin-github-repository-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  padding: 6px;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n}\n.dsh-plugin-github-repository-open {\n  box-sizing: border-box;\n  display: flex;\n  flex: 1;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n  min-height: 36px;\n  padding: 8px 10px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n  text-align: left;\n  background: transparent;\n  border: 0;\n  border-radius: 8px;\n  cursor: pointer;\n}\n.dsh-plugin-github-repository-open:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n.dsh-plugin-github-repository-open:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.dsh-plugin-github-repository-icon {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-repository-name {\n  flex: 1;\n  min-width: 0;\n  font-weight: 500;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-repository-open-hint {\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-repository-row .dsh-plugin-github-button {\n  flex: none;\n  min-height: 32px;\n  height: 32px;\n  padding: 0 8px;\n  font-size: 12px;\n  background: transparent;\n  border-color: transparent;\n}\n.dsh-plugin-github-repository-row .dsh-plugin-github-button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n  border-color: var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-repository-row .dsh-plugin-github-repository-remove {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 32px;\n  padding: 0;\n}\n.dsh-plugin-github-field {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n.dsh-plugin-github-field-label {\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-github-input,\n.dsh-plugin-github-textarea,\n.dsh-plugin-github-select {\n  box-sizing: border-box;\n  width: 100%;\n  min-height: 32px;\n  padding: 6px 10px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n}\n.dsh-plugin-github-textarea {\n  min-height: 88px;\n  resize: vertical;\n  line-height: 1.5;\n}\n.dsh-plugin-github-input:focus,\n.dsh-plugin-github-textarea:focus,\n.dsh-plugin-github-select:focus,\n.dsh-plugin-github-search:focus {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 0;\n  border-color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-github-input:disabled,\n.dsh-plugin-github-textarea:disabled,\n.dsh-plugin-github-select:disabled,\n.dsh-plugin-github-search:disabled {\n  opacity: 0.6;\n  cursor: default;\n}\n.dsh-plugin-github-input::placeholder,\n.dsh-plugin-github-textarea::placeholder,\n.dsh-plugin-github-search::placeholder {\n  color: var(--dsw-alias-label-secondary);\n  opacity: 0.75;\n}\n.dsh-plugin-github-hint {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-auth-status {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-code {\n  display: inline-block;\n  max-width: 100%;\n  padding: 1px 5px;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-2);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 4px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-form-error {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-state-error-primary);\n}\n.dsh-plugin-github-form-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n.dsh-plugin-github-state {\n  flex: 1;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  box-sizing: border-box;\n  min-height: 0;\n  padding: 32px;\n}\n.dsh-plugin-github-state-card {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 12px;\n  max-width: 520px;\n  font-size: 13px;\n  line-height: 1.6;\n  text-align: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-state-card p {\n  margin: 0;\n}\n.dsh-plugin-github-toolbar {\n  flex: none;\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px 16px;\n  box-sizing: border-box;\n  padding: 0 clamp(20px, 4vw, 48px) 14px;\n}\n.dsh-plugin-github-toolbar-group {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n.dsh-plugin-github-toolbar-filters {\n  flex: 1 1 420px;\n  justify-content: flex-end;\n}\n.dsh-plugin-github-segmented {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  padding: 2px;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 8px;\n}\n.dsh-plugin-github-segmented button {\n  height: 26px;\n  padding: 0 10px;\n  font: inherit;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  background: transparent;\n  border: 1px solid transparent;\n  border-radius: 6px;\n  cursor: pointer;\n}\n.dsh-plugin-github-segmented button[aria-pressed=true] {\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-interactive-bg-active);\n  border-color: var(--dsw-alias-border-l2);\n}\n.dsh-plugin-github-select {\n  width: auto;\n  min-height: 30px;\n  padding: 4px 8px;\n  font-size: 12px;\n}\n.dsh-plugin-github-search {\n  box-sizing: border-box;\n  flex: 1 1 200px;\n  min-width: 160px;\n  max-width: 340px;\n  height: 30px;\n  padding: 4px 10px;\n  font: inherit;\n  font-size: 12px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n}\n.dsh-plugin-github-layout {\n  flex: 1;\n  display: grid;\n  grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);\n  min-height: 0;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-list-pane {\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  overflow-y: auto;\n  border-right: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-detail-pane {\n  box-sizing: border-box;\n  min-width: 0;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 22px clamp(20px, 3vw, 40px) 48px;\n}\n.dsh-plugin-github-list {\n  list-style: none;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  margin: 0;\n  padding: 8px;\n}\n.dsh-plugin-github-notices {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n.dsh-plugin-github-list-notices {\n  padding: 8px 8px 0;\n}\n.dsh-plugin-github-inline-block {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 16px 8px;\n}\n.dsh-plugin-github-notice {\n  padding: 8px 10px;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 8px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-notice-error {\n  border-color: var(--dsw-alias-state-error-primary);\n}\n.dsh-plugin-github-notice-warn {\n  border-color: var(--dsw-alias-state-warn-primary);\n}\n.dsh-plugin-github-notice-repo {\n  font-weight: 600;\n}\n.dsh-plugin-github-empty {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 6px;\n  padding: 28px 20px;\n  font-size: 13px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-empty-title {\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-github-empty-text {\n  margin: 0;\n}\n.dsh-plugin-github-list-status {\n  margin: 0;\n  padding: 8px 14px 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-footer-note {\n  margin: 0;\n  padding: 6px 14px 14px;\n  font-size: 11px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-row {\n  box-sizing: border-box;\n  display: grid;\n  grid-template-columns: 18px minmax(0, 1fr);\n  gap: 9px;\n  align-items: start;\n  width: 100%;\n  padding: 9px 10px;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  background: transparent;\n  border: 1px solid transparent;\n  border-radius: 8px;\n  cursor: pointer;\n}\n.dsh-plugin-github-row:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n.dsh-plugin-github-row[aria-current=true] {\n  background: var(--dsw-alias-interactive-bg-active);\n  border-color: var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-row-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  height: 21px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-row-main {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n}\n.dsh-plugin-github-row-title {\n  display: -webkit-box;\n  overflow: hidden;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 2;\n  font-size: 13px;\n  line-height: 1.45;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-row-meta {\n  font-size: 11.5px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-row-badges {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 5px;\n}\n.dsh-plugin-github-pill {\n  display: inline-flex;\n  align-items: center;\n  padding: 1px 7px;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 999px;\n  white-space: nowrap;\n}\n.dsh-plugin-github-state-badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  white-space: nowrap;\n}\n.dsh-plugin-github-state-dot {\n  width: 8px;\n  height: 8px;\n  flex: none;\n  border-radius: 50%;\n  background: var(--dsw-alias-state-idle-primary);\n}\n.dsh-plugin-github-state-badge[data-state=open] .dsh-plugin-github-state-dot {\n  background: var(--dsw-alias-state-success-primary);\n}\n.dsh-plugin-github-state-badge[data-state=merged] .dsh-plugin-github-state-dot {\n  background: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-github-detail {\n  display: flex;\n  flex-direction: column;\n  gap: 16px;\n  min-width: 0;\n}\n.dsh-plugin-github-detail-top {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: flex-start;\n  gap: 10px;\n}\n.dsh-plugin-github-detail-heading {\n  display: flex;\n  flex: 1 1 300px;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n.dsh-plugin-github-detail-title {\n  margin: 0;\n  font-size: 18px;\n  line-height: 26px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-detail-meta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 10px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-detail-actions {\n  display: flex;\n  flex: none;\n  align-items: center;\n  gap: 8px;\n}\n.dsh-plugin-github-link {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-brand-primary);\n  text-decoration: none;\n  white-space: nowrap;\n}\n.dsh-plugin-github-link:hover {\n  text-decoration: underline;\n}\n.dsh-plugin-github-facts {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n.dsh-plugin-github-fact {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  line-height: 18px;\n}\n.dsh-plugin-github-fact-label {\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-pills {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n}\n.dsh-plugin-github-pull-facts {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px 12px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-detail-section {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n.dsh-plugin-github-detail-section-title {\n  margin: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-github-comment {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding-top: 14px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-comment-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 6px 10px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-comment-author {\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-github-muted {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-github-markdown {\n  min-width: 0;\n  font-size: 13.5px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-github-markdown > :first-child {\n  margin-top: 0;\n}\n.dsh-plugin-github-markdown > :last-child {\n  margin-bottom: 0;\n}\n.dsh-plugin-github-markdown h1,\n.dsh-plugin-github-markdown h2,\n.dsh-plugin-github-markdown h3,\n.dsh-plugin-github-markdown h4,\n.dsh-plugin-github-markdown h5,\n.dsh-plugin-github-markdown h6 {\n  margin: 1.1em 0 0.5em;\n  font-weight: 600;\n  line-height: 1.3;\n}\n.dsh-plugin-github-markdown h1 {\n  font-size: 1.5em;\n}\n.dsh-plugin-github-markdown h2 {\n  font-size: 1.3em;\n}\n.dsh-plugin-github-markdown h3 {\n  font-size: 1.15em;\n}\n.dsh-plugin-github-markdown h4,\n.dsh-plugin-github-markdown h5,\n.dsh-plugin-github-markdown h6 {\n  font-size: 1em;\n}\n.dsh-plugin-github-markdown p,\n.dsh-plugin-github-markdown ul,\n.dsh-plugin-github-markdown ol,\n.dsh-plugin-github-markdown blockquote,\n.dsh-plugin-github-markdown pre,\n.dsh-plugin-github-markdown table,\n.dsh-plugin-github-markdown details {\n  margin: 0 0 0.85em;\n}\n.dsh-plugin-github-markdown ul,\n.dsh-plugin-github-markdown ol {\n  padding-left: 1.5em;\n}\n.dsh-plugin-github-markdown li + li {\n  margin-top: 0.2em;\n}\n.dsh-plugin-github-markdown blockquote {\n  padding-left: 12px;\n  color: var(--dsw-alias-label-secondary);\n  border-left: 3px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-markdown code {\n  padding: 1px 4px;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 0.92em;\n  background: var(--dsw-alias-bg-layer-2);\n  border-radius: 4px;\n}\n.dsh-plugin-github-markdown pre {\n  overflow: auto;\n  padding: 10px 12px;\n  background: var(--dsw-alias-bg-layer-2);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n}\n.dsh-plugin-github-markdown pre code {\n  padding: 0;\n  font-size: 12.5px;\n  background: transparent;\n}\n.dsh-plugin-github-markdown a {\n  color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-github-markdown img {\n  max-width: 100%;\n  height: auto;\n  border-radius: 4px;\n}\n.dsh-plugin-github-markdown table {\n  display: block;\n  max-width: 100%;\n  overflow: auto;\n  border-collapse: collapse;\n}\n.dsh-plugin-github-markdown th,\n.dsh-plugin-github-markdown td {\n  padding: 6px 10px;\n  border: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-markdown th {\n  font-weight: 600;\n  background: var(--dsw-alias-bg-layer-1);\n}\n.dsh-plugin-github-markdown hr {\n  margin: 1em 0;\n  border: 0;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-github-plain {\n  margin: 0;\n  font: inherit;\n  font-size: 13.5px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-primary);\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n@media (max-width: 900px) {\n  .dsh-plugin-github-toolbar-filters {\n    flex-basis: 100%;\n    justify-content: flex-start;\n  }\n  .dsh-plugin-github-search {\n    max-width: none;\n  }\n  .dsh-plugin-github-repository-list {\n    grid-template-columns: minmax(0, 1fr);\n  }\n  .dsh-plugin-github-layout {\n    grid-template-columns: minmax(0, 1fr);\n  }\n  .dsh-plugin-github-list-pane {\n    border-right: 0;\n  }\n  .dsh-plugin-github-detail-pane {\n    padding: 18px 20px 40px;\n  }\n  .dsh-plugin-github-layout[data-detail-open=true] .dsh-plugin-github-list-pane {\n    display: none;\n  }\n  .dsh-plugin-github-layout:not([data-detail-open=true]) .dsh-plugin-github-detail-pane {\n    display: none;\n  }\n  .dsh-plugin-github-back {\n    display: inline-flex;\n  }\n}\n@media (pointer: coarse) {\n  .dsh-plugin-github-input,\n  .dsh-plugin-github-textarea,\n  .dsh-plugin-github-select,\n  .dsh-plugin-github-search {\n    font-size: 16px;\n  }\n}\n",
      },
    },
  }),
});
