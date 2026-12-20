window.__ModuleLoader__.load({
  id: "dsh-plugin-git-history",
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
    var NS = "dsh-plugin-git-history";
    var PANEL_ID = "git-history";
    var CARD_SLOT = "settings.plugins.card";
    var C = (name) => `dsh-plugin-git-history-${name}`;
    var ROUTES = Object.freeze({
      state: "api/dsh-plugin-git-history/state",
      settings: "api/dsh-plugin-git-history/settings",
      commits: "api/dsh-plugin-git-history/commits"
    });
    var DEFAULT_SETTINGS = Object.freeze({ pageSize: 300 });
    var SETTINGS_LIMITS = Object.freeze({
      pageSize: Object.freeze({ min: 1, max: 5e3 })
    });

    // src/git-history-panel.tsx
    var import_react2 = require("react");

    // src/locales.ts
    var en = {
      panel: "Git History",
      title: "Git History",
      loading: "Loading Git History…",
      loadingSettings: "Loading settings…",
      retry: "Retry",
      refresh: "Refresh",
      refreshing: "Refreshing…",
      switchWorkspace: "Switch workspace",
      homeTitle: "Welcome to Git History",
      homeIntro: "Choose a Git workspace to browse its branches, tags, and commits.",
      gitWorkspaces: "Git workspaces",
      noWorkspacesTitle: "No workspaces yet",
      noWorkspaces: "Create a workspace in DSH, then come back to read its Git history.",
      noGitWorkspacesTitle: "No Git workspaces",
      noGitWorkspaces: "None of your workspaces is a Git repository yet.",
      skippedNonGitOne: "Skipped 1 workspace that is not a Git repository.",
      skippedNonGit: "Skipped {count} workspaces that are not Git repositories.",
      refsTitle: "Branches, tags & remotes",
      branches: "Branches",
      remoteBranches: "Remote branches",
      tags: "Tags",
      currentBranch: "Current branch",
      commits: "Commits",
      loadingCommits: "Loading commits…",
      reloadFailed: "Could not refresh the commits.",
      loadMore: "Load {count} more commits",
      loadingMore: "Loading more…",
      allLoaded: "All commits loaded.",
      emptyCommitsTitle: "No commits yet",
      emptyCommits: "This repository has no commits yet.",
      untitled: "Untitled commit",
      unknownAuthor: "Unknown author",
      mergeCommit: "Merge commit",
      hash: "Hash",
      author: "Author",
      authored: "Authored",
      committed: "Committed",
      parents: "Parents",
      readOnlyNote: "Read-only history. Fetch remotes outside Git History, then Refresh to reload.",
      cardTitle: "Git History",
      settingsIntro: "Choose how many commits the Git History panel loads at a time.",
      pageSizeLabel: "Commits per page",
      pageSizeHint: "Initially loads this many commits; Load more loads the same number again.",
      save: "Save",
      saving: "Saving…",
      saved: "Saved.",
      invalidPageSize: "Enter a whole number from 1 to 5000.",
      "error.internal": "Unexpected plugin error.",
      "error.invalid-request": "The request was not valid.",
      "error.invalid-workspace": "The workspace parameter is not valid.",
      "error.invalid-offset": "The commit offset is not valid.",
      "error.invalid-settings": "The settings request was not valid.",
      "error.workspace-not-found": "That workspace no longer exists.",
      "error.workspace-unavailable": "The DSH workspace service is unavailable.",
      "error.not-a-repository": "That workspace is not a Git repository.",
      "error.git-missing": "Git is not installed on the host, or it is not on PATH.",
      "error.git-unavailable": "Git could not be started on the host.",
      "error.git-timeout": "Git did not finish in time. Try again.",
      "error.git-output-too-large": "Git returned more data than the plugin can read.",
      "error.git-failed": "Git could not read this repository.",
      "error.storage-error": "Could not read or write the Git History settings file.",
      "error.cancelled": "The request was cancelled.",
      "error.network": "Could not reach the DSH host. Check that it is running.",
      "error.timeout": "The request took too long. Try again."
    };
    var zh = {
      panel: "Git 历史",
      title: "Git 历史",
      loading: "正在加载 Git 历史…",
      loadingSettings: "正在加载设置…",
      retry: "重试",
      refresh: "刷新",
      refreshing: "刷新中…",
      switchWorkspace: "切换工作区",
      homeTitle: "欢迎使用 Git 历史",
      homeIntro: "选择一个 Git 工作区，查看它的分支、标签和提交记录。",
      gitWorkspaces: "Git 工作区",
      noWorkspacesTitle: "还没有工作区",
      noWorkspaces: "请先在 DSH 中创建工作区，再回来查看 Git 历史。",
      noGitWorkspacesTitle: "没有 Git 工作区",
      noGitWorkspaces: "你的工作区中还没有 Git 仓库。",
      skippedNonGitOne: "已跳过 1 个不是 Git 仓库的工作区。",
      skippedNonGit: "已跳过 {count} 个不是 Git 仓库的工作区。",
      refsTitle: "分支、标签与远程分支",
      branches: "本地分支",
      remoteBranches: "远程分支",
      tags: "标签",
      currentBranch: "当前分支",
      commits: "提交",
      loadingCommits: "正在加载提交…",
      reloadFailed: "无法刷新提交记录。",
      loadMore: "再加载 {count} 个提交",
      loadingMore: "正在加载更多…",
      allLoaded: "已加载全部提交。",
      emptyCommitsTitle: "还没有提交",
      emptyCommits: "这个仓库还没有任何提交。",
      untitled: "无标题提交",
      unknownAuthor: "未知作者",
      mergeCommit: "合并提交",
      hash: "哈希",
      author: "作者",
      authored: "作者时间",
      committed: "提交时间",
      parents: "父提交",
      readOnlyNote: "只读历史。请在 Git 历史之外获取远程更新，然后点击“刷新”重新加载。",
      cardTitle: "Git 历史",
      settingsIntro: "设置 Git 历史面板每次加载的提交数量。",
      pageSizeLabel: "每次加载的提交数",
      pageSizeHint: "首次加载这么多个提交；每次“加载更多”也加载同样数量。",
      save: "保存",
      saving: "保存中…",
      saved: "已保存。",
      invalidPageSize: "请输入 1 到 5000 之间的整数。",
      "error.internal": "插件发生了意外错误。",
      "error.invalid-request": "请求无效。",
      "error.invalid-workspace": "工作区参数无效。",
      "error.invalid-offset": "提交偏移量无效。",
      "error.invalid-settings": "设置请求无效。",
      "error.workspace-not-found": "该工作区已不存在。",
      "error.workspace-unavailable": "DSH 工作区服务不可用。",
      "error.not-a-repository": "该工作区不是 Git 仓库。",
      "error.git-missing": "主机上未安装 Git，或 Git 不在 PATH 中。",
      "error.git-unavailable": "无法在主机上启动 Git。",
      "error.git-timeout": "Git 响应超时，请重试。",
      "error.git-output-too-large": "Git 返回的数据超过了插件可读取的大小。",
      "error.git-failed": "Git 无法读取此仓库。",
      "error.storage-error": "无法读写 Git 历史插件的设置文件。",
      "error.cancelled": "请求已取消。",
      "error.network": "无法连接到 DSH 主机，请确认其正在运行。",
      "error.timeout": "请求超时，请重试。"
    };

    // src/errors.ts
    var RequestError = class extends Error {
      code;
      status;
      constructor(message, code, status) {
        super(message);
        this.name = "RequestError";
        this.code = code;
        this.status = status;
      }
    };
    function asObject(value) {
      return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
    }
    function errorPayload(error) {
      const record = asObject(error);
      return {
        code: typeof record.code === "string" ? record.code : void 0,
        message: typeof record.message === "string" ? record.message : void 0,
        status: typeof record.status === "number" ? record.status : void 0
      };
    }
    function describeError(error, t) {
      const info = errorPayload(error);
      const code = info.code ?? "";
      const key = `error.${code}`;
      if (code !== "" && Object.hasOwn(en, key)) {
        if (code === "git-failed" && typeof info.message === "string" && info.message.trim() !== "") {
          return info.message;
        }
        return t(key);
      }
      if (typeof info.message === "string" && info.message.trim() !== "") return info.message;
      return t("error.internal");
    }

    // src/api.ts
    var TIMEOUT_AVAILABLE = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function";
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
        const code = details.name === "TimeoutError" || details.name === "AbortError" ? "timeout" : "network";
        throw new RequestError(String(details.message ?? error), code);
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
        throw new RequestError(
          typeof info.message === "string" && info.message !== "" ? info.message : `HTTP ${response.status}`,
          typeof info.code === "string" ? info.code : void 0,
          typeof info.status === "number" ? info.status : response.status
        );
      }
      return body;
    }
    function normalizeSettings(value) {
      const record = asObject(value);
      const candidate = record.pageSize;
      const limit = SETTINGS_LIMITS.pageSize;
      return {
        pageSize: typeof candidate === "number" && Number.isInteger(candidate) && candidate >= limit.min && candidate <= limit.max ? candidate : DEFAULT_SETTINGS.pageSize
      };
    }
    function normalizeWorkspace(value) {
      const record = asObject(value);
      const id = typeof record.id === "string" ? record.id : "";
      if (id === "") return null;
      const entry = {
        id,
        title: typeof record.title === "string" ? record.title : "",
        path: typeof record.path === "string" ? record.path : "",
        isGitRepo: record.isGitRepo === true
      };
      if (typeof record.root === "string" && record.root !== "") entry.root = record.root;
      return entry;
    }
    function normalizeState(body) {
      const record = asObject(body);
      const workspaces = Array.isArray(record.workspaces) ? record.workspaces.map(normalizeWorkspace).filter((entry) => entry !== null) : [];
      return { settings: normalizeSettings(record.settings), workspaces };
    }
    function normalizeRefEntry(value) {
      const record = asObject(value);
      const name = typeof record.name === "string" ? record.name : "";
      const hash = typeof record.hash === "string" ? record.hash : "";
      if (name === "" || hash === "") return null;
      const entry = { name, hash };
      if (record.current === true) entry.current = true;
      if (record.annotated === true) entry.annotated = true;
      return entry;
    }
    function normalizeRefList(value) {
      return Array.isArray(value) ? value.map(normalizeRefEntry).filter((entry) => entry !== null) : [];
    }
    function normalizeRefs(value) {
      const record = asObject(value);
      return {
        head: typeof record.head === "string" && record.head !== "" ? record.head : null,
        branches: normalizeRefList(record.branches),
        remotes: normalizeRefList(record.remotes),
        tags: normalizeRefList(record.tags)
      };
    }
    function normalizeCommitRef(value) {
      const record = asObject(value);
      const kind = record.kind;
      const name = typeof record.name === "string" ? record.name : "";
      if (kind !== "branch" && kind !== "remote" && kind !== "tag" || name === "") return null;
      const ref = { kind, name };
      if (record.current === true) ref.current = true;
      return ref;
    }
    function normalizeCommit(value) {
      const record = asObject(value);
      const hash = typeof record.hash === "string" ? record.hash : "";
      if (hash === "") return null;
      const parents = Array.isArray(record.parents) ? record.parents.filter((parent) => typeof parent === "string") : [];
      const refs = Array.isArray(record.refs) ? record.refs.map(normalizeCommitRef).filter((ref) => ref !== null) : [];
      return {
        hash,
        shortHash: typeof record.shortHash === "string" && record.shortHash !== "" ? record.shortHash : hash.slice(0, 7),
        parents,
        authorName: typeof record.authorName === "string" ? record.authorName : "",
        authorEmail: typeof record.authorEmail === "string" ? record.authorEmail : "",
        authorDate: typeof record.authorDate === "number" ? record.authorDate : 0,
        committerName: typeof record.committerName === "string" ? record.committerName : "",
        committerEmail: typeof record.committerEmail === "string" ? record.committerEmail : "",
        commitDate: typeof record.commitDate === "number" ? record.commitDate : 0,
        subject: typeof record.subject === "string" ? record.subject : "",
        body: typeof record.body === "string" ? record.body : "",
        refs
      };
    }
    function normalizeCommitPage(body) {
      const record = asObject(body);
      const workspace = asObject(record.workspace);
      const settings = normalizeSettings(record.settings);
      const limit = typeof record.limit === "number" && Number.isInteger(record.limit) && record.limit > 0 ? record.limit : settings.pageSize;
      const offset = typeof record.offset === "number" && Number.isInteger(record.offset) && record.offset >= 0 ? record.offset : 0;
      const commits = Array.isArray(record.commits) ? record.commits.map(normalizeCommit).filter((commit) => commit !== null) : [];
      return {
        workspace: {
          id: typeof workspace.id === "string" ? workspace.id : "",
          title: typeof workspace.title === "string" ? workspace.title : "",
          path: typeof workspace.path === "string" ? workspace.path : ""
        },
        root: typeof record.root === "string" && record.root !== "" ? record.root : null,
        settings,
        limit,
        offset,
        hasMore: record.hasMore === true,
        refs: normalizeRefs(record.refs),
        commits
      };
    }

    // src/history-view.tsx
    var import_react = require("react");

    // src/format.ts
    function toDate(value) {
      if (typeof value === "number" && Number.isFinite(value)) {
        const date = new Date(value * 1e3);
        return Number.isNaN(date.getTime()) ? null : date;
      }
      if (typeof value === "string" && value !== "") {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
      }
      return null;
    }
    function formatDateTime(value) {
      const date = toDate(value);
      if (date === null) return "";
      return new Intl.DateTimeFormat(void 0, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }).format(date);
    }
    function formatCommitDate(seconds) {
      return formatDateTime(seconds);
    }

    // src/icons.tsx
    var import_jsx_runtime = require("react/jsx-runtime");
    function GitHistoryIcon({ size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
          focusable: "false",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "5", r: "2.2" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "19", r: "2.2" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "18", cy: "7", r: "2.2" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 7.2v9.6" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18 9.2c0 4.2-3.2 5.8-7.2 5.8H6" })
          ]
        }
      );
    }
    function RepositoryIcon({ size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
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
          children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2.5 4.5A1.5 1.5 0 0 1 4 3h2.2l1.3 1.5H12A1.5 1.5 0 0 1 13.5 6v5.5A1.5 1.5 0 0 1 12 13H4a1.5 1.5 0 0 1-1.5-1.5v-7Z" })
        }
      );
    }
    function ChevronIcon({ open, size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 16 16",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.7,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
          focusable: "false",
          children: open ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m4 6 4 4 4-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m6 4 4 4-4 4" })
        }
      );
    }

    // src/commit-row.tsx
    var import_jsx_runtime2 = require("react/jsx-runtime");
    function CommitRow({
      t,
      commit,
      expanded,
      onToggle
    }) {
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("li", { className: C("commit"), "data-expanded": expanded ? "true" : void 0, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: C("commit-summary"), "aria-expanded": expanded, onClick: onToggle, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-dot"), "aria-hidden": "true" }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: C("commit-main"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-subject"), children: commit.subject || t("untitled") }),
            commit.refs.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-refs"), children: commit.refs.map((ref, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "span",
              {
                className: C("commit-ref"),
                "data-kind": ref.kind,
                "data-current": ref.current ? "true" : void 0,
                children: ref.name
              },
              `${ref.kind}:${ref.name}:${index}`
            )) }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: C("commit-meta"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-hash"), children: commit.shortHash }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-author"), children: commit.authorName || t("unknownAuthor") }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-date"), children: formatCommitDate(commit.authorDate) }),
              commit.parents.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-merge"), children: t("mergeCommit") }) : null
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: C("commit-chevron"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChevronIcon, { open: expanded, size: 14 }) })
        ] }),
        expanded ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("commit-detail"), children: [
          commit.body !== "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("pre", { className: C("commit-body"), children: commit.body }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("dl", { className: C("commit-facts"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("commit-fact"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: t("hash") }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { className: C("mono"), children: commit.hash })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("commit-fact"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: t("author") }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("dd", { children: [
                commit.authorName,
                commit.authorEmail !== "" ? ` <${commit.authorEmail}>` : ""
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("commit-fact"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: t("authored") }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: formatCommitDate(commit.authorDate) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("commit-fact"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: t("committed") }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { children: `${commit.committerName || t("unknownAuthor")} · ${formatCommitDate(commit.commitDate)}` })
            ] }),
            commit.parents.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: C("commit-fact"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dt", { children: t("parents") }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("dd", { className: C("mono"), children: commit.parents.map((parent) => parent.slice(0, 7)).join(" ") })
            ] }) : null
          ] })
        ] }) : null
      ] });
    }

    // src/ui.tsx
    var import_jsx_runtime3 = require("react/jsx-runtime");
    function PageHeader({
      t,
      workspace = null,
      onSwitch = null,
      actions = null
    }) {
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: C("header"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: C("title-row"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h1", { className: C("title"), children: t("title") }),
          workspace !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: C("current-workspace"), title: workspace.root ?? workspace.path, children: workspace.title || workspace.path }),
            onSwitch !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: `${C("button")} ${C("switch-workspace")}`, onClick: onSwitch, children: t("switchWorkspace") }) : null
          ] }) : null
        ] }),
        actions !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: C("header-actions"), children: actions }) : null
      ] });
    }
    function PageState({ children }) {
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: C("state"), children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: C("state-card"), children }) });
    }

    // src/history-view.tsx
    var import_jsx_runtime4 = require("react/jsx-runtime");
    function shortHash(hash) {
      return hash.slice(0, 7);
    }
    function RefGroup({
      t,
      label,
      kind,
      entries
    }) {
      if (entries.length === 0) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("ref-group"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("h3", { className: C("ref-group-title"), children: [
          label,
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("ref-count"), children: entries.length })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { className: C("ref-list"), children: entries.map((entry) => {
          const current = entry.current === true;
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "span",
            {
              className: C("ref-chip"),
              "data-kind": kind,
              "data-current": current ? "true" : void 0,
              title: `${entry.name} ${shortHash(entry.hash)}`,
              "aria-label": current ? `${entry.name}, ${t("currentBranch")}` : void 0,
              children: [
                entry.name,
                current ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("ref-current"), title: t("currentBranch"), "aria-hidden": "true", children: "●" }) : null
              ]
            }
          ) }, `${kind}:${entry.name}`);
        }) })
      ] });
    }
    function RefsPanel({ t, refs, open, onToggle }) {
      const total = refs.branches.length + refs.remotes.length + refs.tags.length;
      if (total === 0) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: C("refs"), "aria-label": t("refsTitle"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", className: C("refs-toggle"), "aria-expanded": open, onClick: onToggle, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("section-title"), children: t("refsTitle") }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("refs-count"), children: total }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("refs-chevron"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ChevronIcon, { open }) })
        ] }),
        open ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("ref-groups"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RefGroup, { t, label: t("branches"), kind: "branch", entries: refs.branches }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RefGroup, { t, label: t("remoteBranches"), kind: "remote", entries: refs.remotes }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RefGroup, { t, label: t("tags"), kind: "tag", entries: refs.tags })
        ] }) : null
      ] });
    }
    function GitHistoryView({
      t,
      workspace,
      settings,
      onSwitchWorkspace
    }) {
      const [commits, setCommits] = (0, import_react.useState)([]);
      const [refs, setRefs] = (0, import_react.useState)(null);
      const [hasMore, setHasMore] = (0, import_react.useState)(false);
      const [nextOffset, setNextOffset] = (0, import_react.useState)(0);
      const [limit, setLimit] = (0, import_react.useState)(settings.pageSize);
      const [listState, setListState] = (0, import_react.useState)("loading");
      const [listError, setListError] = (0, import_react.useState)(null);
      const [reloadError, setReloadError] = (0, import_react.useState)(null);
      const [loadingMore, setLoadingMore] = (0, import_react.useState)(false);
      const [moreError, setMoreError] = (0, import_react.useState)(null);
      const [refreshing, setRefreshing] = (0, import_react.useState)(false);
      const [refsOpen, setRefsOpen] = (0, import_react.useState)(true);
      const [expandedHash, setExpandedHash] = (0, import_react.useState)(null);
      const commitsRef = (0, import_react.useRef)([]);
      const pageRequest = (0, import_react.useRef)(0);
      const loadingMoreRef = (0, import_react.useRef)(false);
      const refreshingRef = (0, import_react.useRef)(false);
      const aliveRef = (0, import_react.useRef)(true);
      const pageSizeRef = (0, import_react.useRef)(settings.pageSize);
      const loadFirstPage = (0, import_react.useCallback)(
        async (options = {}) => {
          if (!aliveRef.current) return;
          const id = ++pageRequest.current;
          const hadCommits = commitsRef.current.length > 0;
          const quiet = options.quiet === true && hadCommits;
          if (!quiet) {
            setListState("loading");
            setListError(null);
          }
          loadingMoreRef.current = false;
          setLoadingMore(false);
          setMoreError(null);
          setReloadError(null);
          try {
            const page = normalizeCommitPage(
              await apiRequest(`${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=0`)
            );
            if (id !== pageRequest.current) return;
            commitsRef.current = page.commits;
            setCommits(page.commits);
            setRefs(page.refs);
            setHasMore(page.hasMore);
            setNextOffset(page.commits.length);
            setLimit(page.limit);
            setListState("ready");
            setListError(null);
            setExpandedHash(
              (previous) => previous !== null && page.commits.some((commit) => commit.hash === previous) ? previous : null
            );
          } catch (error) {
            if (id !== pageRequest.current) return;
            if (hadCommits) {
              setListState("ready");
              setReloadError(error);
            } else {
              setListState("error");
              setListError(error);
            }
          }
        },
        [workspace.id]
      );
      (0, import_react.useEffect)(() => {
        aliveRef.current = true;
        void loadFirstPage();
        return () => {
          aliveRef.current = false;
          pageRequest.current += 1;
        };
      }, [loadFirstPage]);
      (0, import_react.useEffect)(() => {
        if (pageSizeRef.current === settings.pageSize) return;
        pageSizeRef.current = settings.pageSize;
        setLimit(settings.pageSize);
        void loadFirstPage({ quiet: true });
      }, [settings.pageSize, loadFirstPage]);
      const loadMore = (0, import_react.useCallback)(async () => {
        if (!aliveRef.current || !hasMore || loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        const id = ++pageRequest.current;
        setLoadingMore(true);
        setMoreError(null);
        try {
          const page = normalizeCommitPage(
            await apiRequest(
              `${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=${nextOffset}`
            )
          );
          if (id !== pageRequest.current) return;
          const seen = new Set(commitsRef.current.map((commit) => commit.hash));
          const merged = [...commitsRef.current, ...page.commits.filter((commit) => !seen.has(commit.hash))];
          commitsRef.current = merged;
          setCommits(merged);
          setRefs(page.refs);
          setHasMore(page.hasMore);
          setNextOffset(nextOffset + page.commits.length);
          setLimit(page.limit);
        } catch (error) {
          if (id !== pageRequest.current) return;
          setMoreError(error);
        } finally {
          if (id === pageRequest.current) {
            loadingMoreRef.current = false;
            setLoadingMore(false);
          }
        }
      }, [workspace.id, hasMore, nextOffset]);
      const refresh = (0, import_react.useCallback)(async () => {
        if (!aliveRef.current || refreshingRef.current) return;
        refreshingRef.current = true;
        setRefreshing(true);
        try {
          await loadFirstPage({ quiet: true });
        } finally {
          refreshingRef.current = false;
          if (aliveRef.current) setRefreshing(false);
        }
      }, [loadFirstPage]);
      const headerActions = /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "button",
        {
          type: "button",
          className: C("button"),
          disabled: refreshing || listState === "loading",
          onClick: () => void refresh(),
          children: refreshing ? t("refreshing") : t("refresh")
        }
      );
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PageHeader, { t, workspace, onSwitch: onSwitchWorkspace, actions: headerActions }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("content"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("history"), children: [
            listState === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PageState, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { role: "status", children: t("loadingCommits") }) }) : null,
            listState === "error" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(PageState, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { role: "alert", children: describeError(listError, t) }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: C("button"), onClick: () => void loadFirstPage(), children: t("retry") })
            ] }) : null,
            listState === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
              reloadError !== null ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("notice"), role: "alert", children: [
                t("reloadFailed"),
                " ",
                describeError(reloadError, t)
              ] }) : null,
              refs !== null ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RefsPanel, { t, refs, open: refsOpen, onToggle: () => setRefsOpen((value) => !value) }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("list-header"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h2", { className: C("section-title"), children: t("commits") }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("list-count"), children: commits.length })
              ] }),
              commits.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("empty"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("empty-title"), children: t("emptyCommitsTitle") }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: C("empty-text"), children: t("emptyCommits") })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { className: C("commits"), children: commits.map((commit) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                CommitRow,
                {
                  t,
                  commit,
                  expanded: expandedHash === commit.hash,
                  onToggle: () => setExpandedHash((previous) => previous === commit.hash ? null : commit.hash)
                },
                commit.hash
              )) }),
              hasMore ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("more"), children: [
                moreError !== null ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: C("more-error"), role: "alert", children: describeError(moreError, t) }) : null,
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                  "button",
                  {
                    type: "button",
                    className: `${C("button")} ${C("button-primary")}`,
                    disabled: loadingMore || refreshing,
                    onClick: () => void loadMore(),
                    children: loadingMore ? t("loadingMore") : t("loadMore").replace("{count}", String(limit))
                  }
                )
              ] }) : commits.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: C("list-note"), children: t("allLoaded") }) : null
            ] }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("footer", { className: C("footer"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { children: t("readOnlyNote") }) })
        ] })
      ] });
    }

    // src/view-memory.ts
    var viewMemory = { workspaceId: null };
    function rememberWorkspace(workspaceId) {
      viewMemory.workspaceId = workspaceId;
    }
    function rememberWelcomePage() {
      viewMemory.workspaceId = null;
    }
    function forgetWorkspace(workspaceId) {
      if (viewMemory.workspaceId === workspaceId) viewMemory.workspaceId = null;
    }

    // src/welcome.tsx
    var import_jsx_runtime5 = require("react/jsx-runtime");
    function GitHistoryWelcome({
      t,
      workspaces,
      onOpen
    }) {
      const gitWorkspaces = workspaces.filter((workspace) => workspace.isGitRepo);
      const skipped = workspaces.length - gitWorkspaces.length;
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(PageHeader, { t }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: `${C("content")} ${C("content-home")}`, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("section", { className: C("home"), "aria-labelledby": "dsh-plugin-git-history-home-title", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("home-hero"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("home-mark"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(GitHistoryIcon, { size: 30 }) }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h2", { id: "dsh-plugin-git-history-home-title", className: C("home-title"), children: t("homeTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("home-intro"), children: t("homeIntro") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("home-section"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h3", { className: C("home-section-title"), children: t("gitWorkspaces") }),
            gitWorkspaces.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: C("home-empty"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("home-empty-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RepositoryIcon, { size: 22 }) }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("empty-title"), children: workspaces.length === 0 ? t("noWorkspacesTitle") : t("noGitWorkspacesTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("empty-text"), children: workspaces.length === 0 ? t("noWorkspaces") : t("noGitWorkspaces") })
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("ul", { className: C("workspace-list"), children: gitWorkspaces.map((workspace) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("li", { className: C("workspace-row"), children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { type: "button", className: C("workspace-open"), onClick: () => onOpen(workspace.id), children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("workspace-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RepositoryIcon, {}) }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: C("workspace-text"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("workspace-name"), children: workspace.title || workspace.path }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("workspace-path"), children: workspace.path })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: C("workspace-open-hint"), "aria-hidden": "true", children: "→" })
            ] }) }, workspace.id)) }),
            skipped > 0 ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: C("home-note"), children: skipped === 1 ? t("skippedNonGitOne") : t("skippedNonGit").replace("{count}", String(skipped)) }) : null
          ] })
        ] }) })
      ] });
    }

    // src/settings-events.ts
    var SETTINGS_CHANGED_EVENT = "dsh-plugin-git-history:settings-changed";
    function announceSettings(settings) {
      if (typeof window === "undefined") return;
      window.dispatchEvent(new CustomEvent(SETTINGS_CHANGED_EVENT, { detail: settings }));
    }
    function onSettingsChanged(listener) {
      if (typeof window === "undefined") return () => {
      };
      const handler = (event) => {
        const detail = event.detail;
        if (detail !== null && typeof detail === "object") listener(detail);
      };
      window.addEventListener(SETTINGS_CHANGED_EVENT, handler);
      return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handler);
    }

    // src/git-history-panel.tsx
    var import_jsx_runtime6 = require("react/jsx-runtime");
    function GitHistoryPanel({ t }) {
      const tr = typeof t === "function" ? t : (key) => en[key] ?? key;
      const [phase, setPhase] = (0, import_react2.useState)("loading");
      const [state, setState] = (0, import_react2.useState)(null);
      const [stateError, setStateError] = (0, import_react2.useState)(null);
      const [workspaceId, setWorkspaceId] = (0, import_react2.useState)(() => viewMemory.workspaceId);
      const stateRequest = (0, import_react2.useRef)(0);
      const loadState = (0, import_react2.useCallback)(async () => {
        const id = ++stateRequest.current;
        setPhase("loading");
        setStateError(null);
        try {
          const next = normalizeState(await apiRequest(ROUTES.state));
          if (id !== stateRequest.current) return;
          setState(next);
          setPhase("ready");
          const remembered = viewMemory.workspaceId;
          if (remembered !== null) {
            const workspace = next.workspaces.find((entry) => entry.id === remembered);
            if (workspace === void 0 || !workspace.isGitRepo) {
              forgetWorkspace(remembered);
              setWorkspaceId(null);
            }
          }
        } catch (error) {
          if (id !== stateRequest.current) return;
          setStateError(error);
          setPhase("error");
        }
      }, []);
      (0, import_react2.useEffect)(() => {
        void loadState();
        return () => {
          stateRequest.current += 1;
        };
      }, [loadState]);
      (0, import_react2.useEffect)(
        () => onSettingsChanged((settings) => {
          const normalized = normalizeSettings(settings);
          setState((previous) => previous === null ? previous : { ...previous, settings: normalized });
        }),
        []
      );
      const openWorkspace = (0, import_react2.useCallback)((id) => {
        rememberWorkspace(id);
        setWorkspaceId(id);
      }, []);
      const openWelcome = (0, import_react2.useCallback)(() => {
        rememberWelcomePage();
        setWorkspaceId(null);
      }, []);
      if (phase === "loading") {
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("page"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PageHeader, { t: tr }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PageState, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { role: "status", children: tr("loading") }) })
        ] });
      }
      if (phase === "error" || state === null) {
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("page"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PageHeader, { t: tr }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(PageState, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { role: "alert", children: describeError(stateError, tr) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: C("button"), onClick: () => void loadState(), children: tr("retry") })
          ] })
        ] });
      }
      const active = state.workspaces.find((workspace) => workspace.id === workspaceId && workspace.isGitRepo);
      if (active === void 0) {
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(GitHistoryWelcome, { t: tr, workspaces: state.workspaces, onOpen: openWorkspace });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        GitHistoryView,
        {
          t: tr,
          workspace: active,
          settings: state.settings,
          onSwitchWorkspace: openWelcome
        },
        active.id
      );
    }

    // src/settings-card.tsx
    var import_react3 = require("react");
    var import_jsx_runtime7 = require("react/jsx-runtime");
    function GitHistorySettingsCard(props) {
      const t = typeof props.t === "function" ? props.t : (key) => en[key] ?? key;
      const [open, setOpen] = (0, import_react3.useState)(false);
      const [phase, setPhase] = (0, import_react3.useState)("loading");
      const [loadError, setLoadError] = (0, import_react3.useState)(null);
      const [pageSize, setPageSize] = (0, import_react3.useState)(String(DEFAULT_SETTINGS.pageSize));
      const [saving, setSaving] = (0, import_react3.useState)(false);
      const [formError, setFormError] = (0, import_react3.useState)(null);
      const [saveError, setSaveError] = (0, import_react3.useState)(null);
      const [saved, setSaved] = (0, import_react3.useState)(false);
      const request = (0, import_react3.useRef)(0);
      const bodyId = (0, import_react3.useId)();
      const pageSizeId = (0, import_react3.useId)();
      const pageSizeHintId = (0, import_react3.useId)();
      const formErrorId = (0, import_react3.useId)();
      const load = (0, import_react3.useCallback)(async () => {
        const id = ++request.current;
        setPhase("loading");
        setLoadError(null);
        try {
          const body = asObject(await apiRequest(ROUTES.settings));
          if (id !== request.current) return;
          const settings = normalizeSettings(body.settings);
          setPageSize(String(settings.pageSize));
          setFormError(null);
          setSaveError(null);
          setSaved(false);
          setPhase("ready");
        } catch (error) {
          if (id !== request.current) return;
          setLoadError(error);
          setPhase("error");
        }
      }, []);
      (0, import_react3.useEffect)(() => {
        void load();
        return () => {
          request.current += 1;
        };
      }, [load]);
      const submit = async (event) => {
        event.preventDefault();
        if (saving) return;
        setFormError(null);
        setSaveError(null);
        setSaved(false);
        const pageSizeText = pageSize.trim();
        const pageSizeNumber = Number(pageSizeText);
        const pageSizeLimits = SETTINGS_LIMITS.pageSize;
        if (!/^[0-9]+$/.test(pageSizeText) || !Number.isInteger(pageSizeNumber) || pageSizeNumber < pageSizeLimits.min || pageSizeNumber > pageSizeLimits.max) {
          setFormError(t("invalidPageSize"));
          return;
        }
        setSaving(true);
        try {
          const body = asObject(
            await apiRequest(ROUTES.settings, {
              method: "POST",
              body: JSON.stringify({ settings: { pageSize: pageSizeNumber } })
            })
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
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: C("card"), "aria-label": t("cardTitle"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
          "button",
          {
            type: "button",
            className: C("card-head"),
            "aria-expanded": open,
            "aria-controls": bodyId,
            onClick: () => setOpen((value) => !value),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: C("card-title"), children: t("cardTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: C("card-chevron"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ChevronIcon, { open }) })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { id: bodyId, className: C("card-body"), hidden: !open, children: [
          phase === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: C("settings-note"), role: "status", children: t("loadingSettings") }) : null,
          phase === "error" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: C("settings-load-error"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { role: "alert", children: describeError(loadError, t) }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: C("button"), onClick: () => void load(), children: t("retry") })
          ] }) : null,
          phase === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { className: C("settings"), onSubmit: (event) => void submit(event), noValidate: true, children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: C("settings-intro"), children: t("settingsIntro") }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: C("settings-row"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: C("settings-row-text"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: C("settings-label"), htmlFor: pageSizeId, children: t("pageSizeLabel") }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { id: pageSizeHintId, className: C("settings-hint"), children: t("pageSizeHint") }),
                formError !== null ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { id: formErrorId, className: C("settings-error"), role: "alert", children: formError }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "input",
                {
                  id: pageSizeId,
                  className: C("input"),
                  type: "number",
                  inputMode: "numeric",
                  min: SETTINGS_LIMITS.pageSize.min,
                  max: SETTINGS_LIMITS.pageSize.max,
                  step: 1,
                  value: pageSize,
                  disabled: saving,
                  "aria-invalid": formError !== null ? true : void 0,
                  "aria-describedby": formError !== null ? `${pageSizeHintId} ${formErrorId}` : pageSizeHintId,
                  onChange: (event) => {
                    setPageSize(event.target.value);
                    setSaved(false);
                    if (formError !== null) setFormError(null);
                  }
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: C("settings-actions"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "submit", className: `${C("button")} ${C("button-primary")}`, disabled: saving, children: saving ? t("saving") : t("save") }),
              saveError !== null ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: C("settings-error"), role: "alert", children: describeError(saveError, t) }) : null,
              saved && formError === null && saveError === null ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: C("settings-success"), role: "status", children: t("saved") }) : null
            ] })
          ] }) : null
        ] })
      ] });
    }

    // src/client.tsx
    var inject = ["slots", "locale"];
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), "git-history: dictionaries");
      const t = ctx.locale.bind(NS);
      ctx.slots.inject(
        "main",
        () => ctx.slots.register(
          {
            name: "main",
            key: PANEL_ID,
            locale: NS
          },
          GitHistoryPanel
        )
      );
      ctx.slots.inject(
        "sidebar.panellist",
        () => ctx.slots.register(
          {
            name: "sidebar.panellist",
            id: PANEL_ID,
            order: 30,
            locale: NS,
            label: () => t("panel")
          },
          GitHistoryIcon
        )
      );
      ctx.inject(["pluginSettings"], (scope) => {
        scope.effect(() => scope.pluginSettings.contribute(), "git-history: settings page claim");
      });
      ctx.slots.inject(
        CARD_SLOT,
        () => ctx.slots.register(
          {
            name: CARD_SLOT,
            id: PANEL_ID,
            order: 20,
            locale: NS,
            label: () => t("cardTitle")
          },
          GitHistorySettingsCard
        )
      );
    }
    return module.exports;
  },
  meta: () => ({
    stylesheets: {
      "client.css": {
        text: () => "/* src/client.css */\n.dsh-plugin-git-history-page {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n  box-sizing: border-box;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n}\n.dsh-plugin-git-history-header {\n  flex: none;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  box-sizing: border-box;\n  padding: 28px clamp(20px, 4vw, 48px) 14px;\n}\nhtml[data-platform=darwin] .dsh-plugin-git-history-header {\n  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));\n}\n.dsh-plugin-git-history-title-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n}\n.dsh-plugin-git-history-title {\n  margin: 0;\n  font-size: 20px;\n  line-height: 28px;\n  font-weight: 500;\n}\n.dsh-plugin-git-history-current-workspace {\n  max-width: 100%;\n  padding: 2px 8px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 999px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-header-actions {\n  display: flex;\n  flex: none;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n}\n.dsh-plugin-git-history-button {\n  flex: none;\n  height: 32px;\n  padding: 0 12px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 6px;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-button:hover:not(:disabled) {\n  background: var(--dsw-alias-bg-layer-2);\n}\n.dsh-plugin-git-history-button:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.dsh-plugin-git-history-button-primary {\n  color: var(--dsw-alias-brand-primary);\n  border-color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-git-history-switch-workspace {\n  height: 26px;\n  padding: 0 10px;\n  font-size: 12px;\n  line-height: 18px;\n}\n.dsh-plugin-git-history-button:focus-visible,\n.dsh-plugin-git-history-workspace-open:focus-visible,\n.dsh-plugin-git-history-commit-summary:focus-visible,\n.dsh-plugin-git-history-refs-toggle:focus-visible,\n.dsh-plugin-git-history-card-head:focus-visible,\n.dsh-plugin-git-history-input:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 2px;\n}\n.dsh-plugin-git-history-content {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  box-sizing: border-box;\n  padding: 8px clamp(20px, 4vw, 48px) 48px;\n}\n.dsh-plugin-git-history-content-home {\n  display: flex;\n  flex-direction: column;\n}\n.dsh-plugin-git-history-state {\n  flex: 1;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  box-sizing: border-box;\n  min-height: 0;\n  padding: 32px;\n}\n.dsh-plugin-git-history-history .dsh-plugin-git-history-state {\n  min-height: 220px;\n}\n.dsh-plugin-git-history-state-card {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 12px;\n  max-width: 520px;\n  font-size: 13px;\n  line-height: 1.6;\n  text-align: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-state-card p {\n  margin: 0;\n}\n.dsh-plugin-git-history-home {\n  display: flex;\n  flex-direction: column;\n  gap: 28px;\n  width: 100%;\n  max-width: 760px;\n  margin: auto;\n  padding: clamp(12px, 4vh, 40px) 0 24px;\n}\n.dsh-plugin-git-history-home-hero {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 10px;\n  text-align: center;\n}\n.dsh-plugin-git-history-home-mark {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 64px;\n  height: 64px;\n  margin-bottom: 4px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 16px;\n}\n.dsh-plugin-git-history-home-title {\n  margin: 0;\n  font-size: 24px;\n  line-height: 32px;\n  font-weight: 600;\n}\n.dsh-plugin-git-history-home-intro {\n  margin: 0;\n  max-width: 460px;\n  font-size: 14px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-home-section {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n.dsh-plugin-git-history-home-section-title {\n  margin: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n}\n.dsh-plugin-git-history-home-empty {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n  padding: 28px 20px;\n  text-align: center;\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 12px;\n}\n.dsh-plugin-git-history-home-empty-icon {\n  display: inline-flex;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-empty-title {\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-git-history-empty-text {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-workspace-list {\n  list-style: none;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  margin: 0;\n  padding: 0;\n}\n.dsh-plugin-git-history-workspace-open {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  width: 100%;\n  padding: 12px 14px;\n  font: inherit;\n  color: inherit;\n  text-align: left;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-workspace-open:hover {\n  background: var(--dsw-alias-bg-layer-2);\n  border-color: var(--dsw-alias-border-l2);\n}\n.dsh-plugin-git-history-workspace-icon {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-workspace-text {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  flex: 1;\n  min-width: 0;\n}\n.dsh-plugin-git-history-workspace-name {\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 500;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-workspace-path {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-workspace-open-hint {\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-home-note {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-history {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  width: 100%;\n  max-width: 1120px;\n  min-width: 0;\n  margin: 0 auto;\n}\n.dsh-plugin-git-history-notice {\n  padding: 10px 12px;\n  font-size: 12px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-state-error-primary);\n  border-radius: 8px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-refs {\n  min-width: 0;\n  overflow: hidden;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n}\n.dsh-plugin-git-history-refs-toggle {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  box-sizing: border-box;\n  width: 100%;\n  padding: 10px 12px;\n  font: inherit;\n  color: inherit;\n  text-align: left;\n  background: transparent;\n  border: 0;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-refs-toggle:hover {\n  background: var(--dsw-alias-bg-layer-2);\n}\n.dsh-plugin-git-history-section-title {\n  margin: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n}\n.dsh-plugin-git-history-refs-count {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-refs-chevron {\n  display: inline-flex;\n  flex: none;\n  margin-left: auto;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-ref-groups {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 12px;\n  padding: 0 12px 12px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-git-history-ref-group {\n  min-width: 0;\n  padding-top: 10px;\n}\n.dsh-plugin-git-history-ref-group-title {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  margin: 0 0 6px;\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-ref-count {\n  font-weight: 400;\n}\n.dsh-plugin-git-history-ref-list {\n  list-style: none;\n  display: flex;\n  flex-wrap: wrap;\n  align-content: flex-start;\n  align-items: flex-start;\n  gap: 6px;\n  max-height: 144px;\n  margin: 0;\n  padding: 0;\n  overflow: auto;\n}\n.dsh-plugin-git-history-ref-chip {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  box-sizing: border-box;\n  max-width: 100%;\n  padding: 2px 8px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 999px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-ref-chip[data-kind=branch] {\n  border-color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-git-history-ref-chip[data-kind=remote] {\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-ref-chip[data-kind=tag] {\n  border-color: var(--dsw-alias-state-warn-primary);\n}\n.dsh-plugin-git-history-ref-chip[data-current=true] {\n  background: var(--dsw-alias-bg-layer-2);\n  font-weight: 600;\n}\n.dsh-plugin-git-history-ref-current {\n  font-size: 8px;\n  line-height: 1;\n  color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-git-history-list-header {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n  margin-top: 2px;\n}\n.dsh-plugin-git-history-list-count {\n  padding: 1px 8px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 999px;\n}\n.dsh-plugin-git-history-commits {\n  list-style: none;\n  display: flex;\n  flex-direction: column;\n  margin: 0;\n  padding: 0;\n  overflow: hidden;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n}\n.dsh-plugin-git-history-commit {\n  min-width: 0;\n  border-bottom: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-git-history-commit:last-child {\n  border-bottom: 0;\n}\n.dsh-plugin-git-history-commit-summary {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  box-sizing: border-box;\n  width: 100%;\n  padding: 10px 12px;\n  font: inherit;\n  color: inherit;\n  text-align: left;\n  background: transparent;\n  border: 0;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-commit-summary:hover {\n  background: var(--dsw-alias-bg-layer-2);\n}\n.dsh-plugin-git-history-commit-dot {\n  flex: none;\n  width: 9px;\n  height: 9px;\n  margin-top: 5px;\n  border: 2px solid var(--dsw-alias-brand-primary);\n  border-radius: 50%;\n  background: var(--dsw-alias-bg-layer-1);\n}\n.dsh-plugin-git-history-commit[data-expanded=true] .dsh-plugin-git-history-commit-dot {\n  background: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-git-history-commit-main {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  flex: 1;\n  min-width: 0;\n}\n.dsh-plugin-git-history-commit-subject {\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-commit-refs {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 4px;\n}\n.dsh-plugin-git-history-commit-ref {\n  display: inline-flex;\n  box-sizing: border-box;\n  max-width: 100%;\n  padding: 1px 6px;\n  font-size: 11px;\n  line-height: 17px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 4px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-commit-ref[data-kind=branch] {\n  border-color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-git-history-commit-ref[data-kind=remote] {\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-commit-ref[data-kind=tag] {\n  border-color: var(--dsw-alias-state-warn-primary);\n}\n.dsh-plugin-git-history-commit-ref[data-current=true] {\n  background: var(--dsw-alias-bg-layer-2);\n  font-weight: 600;\n}\n.dsh-plugin-git-history-commit-meta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 10px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-commit-hash {\n  padding: 0 4px;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 11px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 4px;\n}\n.dsh-plugin-git-history-commit-merge {\n  padding: 0 5px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 999px;\n}\n.dsh-plugin-git-history-commit-chevron {\n  display: inline-flex;\n  flex: none;\n  margin-top: 4px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-commit-detail {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 0 12px 14px 31px;\n}\n.dsh-plugin-git-history-commit-body {\n  margin: 0;\n  padding: 10px 12px;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 12px;\n  line-height: 1.6;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  background: var(--dsw-alias-bg-base);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n}\n.dsh-plugin-git-history-commit-facts {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n}\n.dsh-plugin-git-history-commit-fact {\n  display: grid;\n  grid-template-columns: minmax(64px, 90px) minmax(0, 1fr);\n  gap: 8px;\n}\n.dsh-plugin-git-history-commit-fact dt {\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-commit-fact dd {\n  min-width: 0;\n  margin: 0;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-mono {\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 11px;\n}\n.dsh-plugin-git-history-empty {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 28px 20px;\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 10px;\n}\n.dsh-plugin-git-history-more {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  padding: 4px 0 8px;\n}\n.dsh-plugin-git-history-more-error {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-state-error-primary);\n}\n.dsh-plugin-git-history-list-note {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  text-align: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-footer {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  box-sizing: border-box;\n  width: 100%;\n  max-width: 1120px;\n  margin: 24px auto 0;\n  padding-top: 12px;\n  font-size: 11px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-git-history-footer p {\n  margin: 0;\n}\n.dsh-plugin-git-history-card {\n  box-sizing: border-box;\n  width: 100%;\n  min-width: 0;\n  padding: 0 16px;\n  border: 0.5px solid var(--dsw-alias-settings-card-stroke, rgba(128, 128, 128, 0.32));\n  border-radius: var(--dsw-radius-xl, 14px);\n  background: var(--dsw-alias-settings-card-fill, transparent);\n  overflow: hidden;\n}\n.dsh-plugin-git-history-card-head {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  width: calc(100% + 32px);\n  margin: 0 -16px;\n  padding: 16px;\n  border: 0;\n  background: none;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-card-head:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.08));\n}\n.dsh-plugin-git-history-card-head:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4a7dff));\n  outline-offset: -2px;\n}\n.dsh-plugin-git-history-card-title {\n  flex: 1;\n  min-width: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 500;\n}\n.dsh-plugin-git-history-card-chevron {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-tertiary, #6b7280);\n}\n.dsh-plugin-git-history-card-body {\n  display: flex;\n  flex-direction: column;\n  margin: 0 -16px;\n  padding: 0 16px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-git-history-card-body[hidden] {\n  display: none;\n}\n.dsh-plugin-git-history-settings {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  min-width: 0;\n  font-size: 14px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary, #111417);\n}\n.dsh-plugin-git-history-settings-intro {\n  margin: 0;\n  padding: 12px 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-settings-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n  padding: 16px 0;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-git-history-settings-row-text {\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n}\n.dsh-plugin-git-history-settings-row-text .dsh-plugin-git-history-settings-error {\n  margin-top: 4px;\n}\n.dsh-plugin-git-history-settings-label {\n  font-size: 14px;\n  line-height: 20px;\n}\n.dsh-plugin-git-history-settings-hint {\n  margin-top: 4px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-input {\n  box-sizing: border-box;\n  flex: none;\n  width: 112px;\n  height: 32px;\n  padding: 0 10px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary, #111417);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n  border-radius: 6px;\n}\n.dsh-plugin-git-history-input:disabled {\n  opacity: 0.55;\n}\n.dsh-plugin-git-history-settings-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 10px;\n  padding: 16px 0;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-git-history-settings-error {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-error-primary, #e5484d);\n}\n.dsh-plugin-git-history-settings-success {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-success-primary);\n}\n.dsh-plugin-git-history-settings-note {\n  margin: 0;\n  padding: 16px 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-settings-load-error {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 16px 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-settings-load-error p {\n  margin: 0;\n}\n",
      },
    },
  }),
});
