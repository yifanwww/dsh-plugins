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
    var DEFAULT_SETTINGS = Object.freeze({ initialLoadSize: 300, loadMoreSize: 300 });
    var SETTINGS_LIMITS = Object.freeze({
      initialLoadSize: Object.freeze({ min: 1, max: 5e3 }),
      loadMoreSize: Object.freeze({ min: 1, max: 5e3 })
    });

    // src/git-history-panel.tsx
    var import_react7 = require("react");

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
      loadingWorkspaces: "Loading workspaces…",
      noWorkspacesTitle: "No workspaces yet",
      noWorkspaces: "Create a workspace in DSH, then come back to read its Git history.",
      noGitWorkspacesTitle: "No Git workspaces",
      noGitWorkspaces: "None of your workspaces is a Git repository yet.",
      skippedNonGitOne: "Skipped 1 workspace that is not a Git repository.",
      skippedNonGit: "Skipped {count} workspaces that are not Git repositories.",
      commitCount: "Loaded commits: {count}",
      commitProgress: "Loaded commits: {count} of {total}",
      loadingCommits: "Loading commits…",
      reloadFailed: "Could not refresh the commits.",
      loadingMore: "Loading more…",
      loadMoreFailed: "Could not load more commits.",
      allLoaded: "All commits loaded.",
      emptyCommitsTitle: "No commits yet",
      emptyCommits: "This repository has no commits yet.",
      untitled: "Untitled commit",
      unknownAuthor: "Unknown author",
      commit: "Commit",
      author: "Author",
      authored: "Authored",
      committer: "Committer",
      committed: "Committed",
      date: "Date",
      parents: "Parents",
      jumpToParent: "Jump to parent commit",
      loadingCommit: "Loading commit…",
      cardTitle: "Git History",
      initialLoadSizeLabel: "Initial load",
      initialLoadSizeHint: "How many commits to load when a history view opens.",
      loadMoreSizeLabel: "Load more",
      loadMoreSizeHint: "How many additional commits load when you scroll to the end of the loaded history.",
      saved: "Saved.",
      invalidLoadSize: "Enter a whole number from 1 to 5000.",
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
      "error.commit-not-loaded": "That parent commit is not in the loaded history. Refresh to check again.",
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
      loadingWorkspaces: "正在加载工作区…",
      noWorkspacesTitle: "还没有工作区",
      noWorkspaces: "请先在 DSH 中创建工作区，再回来查看 Git 历史。",
      noGitWorkspacesTitle: "没有 Git 工作区",
      noGitWorkspaces: "你的工作区中还没有 Git 仓库。",
      skippedNonGitOne: "已跳过 1 个不是 Git 仓库的工作区。",
      skippedNonGit: "已跳过 {count} 个不是 Git 仓库的工作区。",
      commitCount: "已加载提交：{count} 个",
      commitProgress: "已加载 {count} / {total} 个提交",
      loadingCommits: "正在加载提交…",
      reloadFailed: "无法刷新提交记录。",
      loadingMore: "正在加载更多…",
      loadMoreFailed: "无法加载更多提交。",
      allLoaded: "已加载全部提交。",
      emptyCommitsTitle: "还没有提交",
      emptyCommits: "这个仓库还没有任何提交。",
      untitled: "无标题提交",
      unknownAuthor: "未知作者",
      commit: "提交",
      author: "作者",
      authored: "作者时间",
      committer: "提交者",
      committed: "提交时间",
      date: "日期",
      parents: "父提交",
      jumpToParent: "跳转到父提交",
      loadingCommit: "正在加载提交…",
      cardTitle: "Git 历史",
      initialLoadSizeLabel: "首次加载",
      initialLoadSizeHint: "打开 Git 历史时加载多少个提交。",
      loadMoreSizeLabel: "加载更多",
      loadMoreSizeHint: "滚动到已加载提交的末尾时，再加载多少个提交。",
      saved: "已保存。",
      invalidLoadSize: "请输入 1 到 5000 之间的整数。",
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
      "error.commit-not-loaded": "已加载的历史中没有这个父提交，请刷新后重试。",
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
      const normalizeCount = (key) => {
        const candidate = record[key];
        const limit = SETTINGS_LIMITS[key];
        return typeof candidate === "number" && Number.isInteger(candidate) && candidate >= limit.min && candidate <= limit.max ? candidate : DEFAULT_SETTINGS[key];
      };
      return {
        initialLoadSize: normalizeCount("initialLoadSize"),
        loadMoreSize: normalizeCount("loadMoreSize")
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
      const commit = {
        hash,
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
      if (record.current === true) commit.current = true;
      return commit;
    }
    function normalizeCommitPage(body) {
      const record = asObject(body);
      const workspace = asObject(record.workspace);
      const settings = normalizeSettings(record.settings);
      const offset = typeof record.offset === "number" && Number.isInteger(record.offset) && record.offset >= 0 ? record.offset : 0;
      const limit = typeof record.limit === "number" && Number.isInteger(record.limit) && record.limit > 0 ? record.limit : offset === 0 ? settings.initialLoadSize : settings.loadMoreSize;
      const commits = Array.isArray(record.commits) ? record.commits.map(normalizeCommit).filter((commit) => commit !== null) : [];
      const total = typeof record.total === "number" && Number.isInteger(record.total) && record.total >= 0 ? record.total : null;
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
        total,
        refs: normalizeRefs(record.refs),
        commits
      };
    }

    // src/history-view.tsx
    var import_react6 = require("react");

    // src/auto-load-more.ts
    var import_react = require("react");
    function isAtScrollEnd(viewport, marker) {
      return marker.top <= viewport.bottom && marker.bottom >= viewport.top;
    }
    function useAutoLoadMore({ rootRef, markerRef, enabled, onReachEnd, recheckKey }) {
      const onReachEndRef = (0, import_react.useRef)(onReachEnd);
      onReachEndRef.current = onReachEnd;
      (0, import_react.useEffect)(() => {
        if (!enabled) return;
        const root = rootRef.current;
        const marker = markerRef.current;
        if (root === null || marker === null) return;
        const check = () => {
          if (isAtScrollEnd(root.getBoundingClientRect(), marker.getBoundingClientRect())) {
            onReachEndRef.current();
          }
        };
        if (typeof IntersectionObserver === "undefined") {
          root.addEventListener("scroll", check, { passive: true });
          check();
          return () => root.removeEventListener("scroll", check);
        }
        const observer = new IntersectionObserver(check, { root });
        observer.observe(marker);
        check();
        return () => observer.disconnect();
      }, [rootRef, markerRef, enabled, recheckKey]);
    }

    // src/commit-jump.ts
    function nextCommitJumpAction(input) {
      if (!input.ready) return "wait";
      if (input.commits.some((commit) => commit.hash === input.target)) return "open";
      if (input.busy || input.loadFailed) return "wait";
      return input.hasMore ? "load" : "missing";
    }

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
        minute: "2-digit",
        hourCycle: "h23"
      }).format(date);
    }
    function formatCommitDate(seconds) {
      return formatDateTime(seconds);
    }
    function shortCommitHash(hash) {
      return hash.slice(0, 8);
    }

    // src/commit-row.tsx
    var import_jsx_runtime = require("react/jsx-runtime");
    function formatPerson(name, email, unknown) {
      return `${name || unknown}${email !== "" ? ` <${email}>` : ""}`;
    }
    function CommitRow({
      t,
      commit,
      index,
      current,
      expanded,
      onToggle,
      onParentClick,
      pendingParent = null,
      parentError = null,
      onParentRetry = null
    }) {
      const sameDate = commit.authorDate === commit.commitDate;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "li",
        {
          className: C("commit"),
          "data-commit-hash": commit.hash,
          "data-current": current ? "true" : void 0,
          "data-expanded": expanded ? "true" : void 0,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: C("commit-summary"), "aria-expanded": expanded, onClick: onToggle, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-anchor"), "data-graph-anchor": index, "aria-hidden": "true" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: C("commit-main"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-subject"), title: commit.subject || t("untitled"), children: commit.subject || t("untitled") }),
                commit.refs.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-refs"), children: commit.refs.map((ref, index2) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                  "span",
                  {
                    className: C("commit-ref"),
                    "data-kind": ref.kind,
                    "data-current": ref.current ? "true" : void 0,
                    children: ref.name
                  },
                  `${ref.kind}:${ref.name}:${index2}`
                )) }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: C("commit-meta"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-hash"), children: shortCommitHash(commit.hash) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-author"), children: commit.authorName || t("unknownAuthor") }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-date"), children: formatCommitDate(commit.authorDate) })
              ] })
            ] }),
            expanded ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-detail"), children: [
              commit.body !== "" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: C("commit-body"), children: commit.body }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", { className: C("commit-facts"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("commit") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { className: C("mono"), children: commit.hash })
                ] }),
                commit.parents.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("parents") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", { className: C("mono"), children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-parents"), children: commit.parents.map((parent) => {
                      const pending = pendingParent === parent;
                      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                        "button",
                        {
                          type: "button",
                          className: C("commit-parent"),
                          "aria-label": `${t("jumpToParent")} ${parent}`,
                          "aria-busy": pending ? "true" : void 0,
                          disabled: pending,
                          onClick: () => onParentClick(parent),
                          children: parent
                        },
                        parent
                      );
                    }) }),
                    parentError !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: C("commit-parents-status"), role: "alert", children: [
                      parentError,
                      onParentRetry === null ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
                        " ",
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: C("commit-parents-retry"), onClick: onParentRetry, children: t("retry") })
                      ] })
                    ] }) : pendingParent !== null && commit.parents.includes(pendingParent) ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: C("commit-parents-status"), role: "status", children: t("loadingCommit") }) : null
                  ] })
                ] }) : null,
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("author") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: formatPerson(commit.authorName, commit.authorEmail, t("unknownAuthor")) })
                ] }),
                sameDate ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("authored") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: formatCommitDate(commit.authorDate) })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("committer") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: formatPerson(commit.committerName, commit.committerEmail, t("unknownAuthor")) })
                ] }),
                sameDate ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("committed") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: formatCommitDate(commit.commitDate) })
                ] }),
                sameDate ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: C("commit-fact"), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: t("date") }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: formatCommitDate(commit.commitDate) })
                ] }) : null
              ] })
            ] }) : null
          ]
        }
      );
    }

    // src/commit-graph.tsx
    var import_react2 = require("react");

    // src/graph-layout.ts
    var GRAPH_PALETTE_SIZE = 8;
    var GRAPH_MAX_WIDTH = 176;
    function firstFreeColumn(columns) {
      for (let x = 0; x < columns.length; x += 1) {
        if (columns[x] === void 0) return x;
      }
      return columns.length;
    }
    function pickColour(columns) {
      const used = new Array(GRAPH_PALETTE_SIZE).fill(0);
      for (const column of columns) {
        if (column !== void 0) used[column.colour % GRAPH_PALETTE_SIZE] += 1;
      }
      let best = 0;
      for (let colour = 1; colour < GRAPH_PALETTE_SIZE; colour += 1) {
        if (used[colour] < used[best]) best = colour;
      }
      return best;
    }
    function layoutCommitGraph(commits) {
      const vertices = [];
      const edges = [];
      const columns = [];
      for (let row = 0; row < commits.length; row += 1) {
        const commit = commits[row];
        const matches = [];
        for (let x2 = 0; x2 < columns.length; x2 += 1) {
          if (columns[x2]?.target === commit.hash) matches.push(x2);
        }
        const continuing = matches.length > 0;
        const x = continuing ? matches[0] : firstFreeColumn(columns);
        const colour = continuing ? columns[x].colour : pickColour(columns);
        if (row > 0) {
          for (let columnX = 0; columnX < columns.length; columnX += 1) {
            const column = columns[columnX];
            if (column === void 0) continue;
            const endX = column.target === commit.hash ? x : columnX;
            edges.push({
              colour: column.colour,
              from: { x: column.fromX, row: row - 1 },
              to: { x: endX, row }
            });
            column.fromX = endX;
          }
        }
        for (const matched of matches) columns[matched] = void 0;
        vertices.push({ x, colour });
        const [firstParent, ...otherParents] = commit.parents;
        if (firstParent !== void 0) {
          while (columns.length <= x) columns.push(void 0);
          columns[x] = { target: firstParent, colour, fromX: x };
        }
        for (const parent of otherParents) {
          const extraX = firstFreeColumn(columns);
          const extraColour = pickColour(columns);
          columns[extraX] = { target: parent, colour: extraColour, fromX: x };
        }
      }
      const bottomRow = commits.length;
      for (let columnX = 0; columnX < columns.length; columnX += 1) {
        const column = columns[columnX];
        if (column === void 0) continue;
        edges.push({
          colour: column.colour,
          from: { x: column.fromX, row: bottomRow - 1 },
          to: { x: columnX, row: bottomRow }
        });
      }
      return { laneCount: columns.length, vertices, edges };
    }
    function graphRail(laneCount) {
      const lanes = Math.max(1, Math.floor(laneCount));
      const laneGap = lanes <= 8 ? 16 : lanes <= 14 ? 12 : 9;
      const offsetX = 14;
      const wanted = offsetX * 2 + (lanes - 1) * laneGap;
      return {
        laneGap,
        offsetX,
        width: Math.min(wanted, GRAPH_MAX_WIDTH),
        clipped: wanted > GRAPH_MAX_WIDTH
      };
    }
    function numberText(value) {
      const rounded = Math.round(value * 10) / 10;
      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    }
    function buildGraphPaths(layout, rowY, bottomY, rail) {
      const paths = [];
      const verticalRuns = /* @__PURE__ */ new Map();
      const yAt = (row) => row >= rowY.length ? bottomY : rowY[row];
      const xAt = (lane) => rail.offsetX + lane * rail.laneGap;
      const flush = (run) => {
        paths.push({
          colour: run.colour,
          d: `M${numberText(run.x)} ${numberText(run.startY)}L${numberText(run.x)} ${numberText(run.endY)}`
        });
      };
      for (const edge of layout.edges) {
        const x1 = xAt(edge.from.x);
        const x2 = xAt(edge.to.x);
        const y1 = yAt(edge.from.row);
        const y2 = yAt(edge.to.row);
        if (x1 === x2) {
          const key = `${edge.colour}:${edge.from.x}`;
          const run = verticalRuns.get(key);
          if (run !== void 0 && run.endRow === edge.from.row) {
            run.endRow = edge.to.row;
            run.endY = y2;
          } else {
            if (run !== void 0) flush(run);
            verticalRuns.set(key, {
              colour: edge.colour,
              x: x1,
              startRow: edge.from.row,
              endRow: edge.to.row,
              startY: y1,
              endY: y2
            });
          }
          continue;
        }
        const bend = Math.min(18, Math.max(0, (y2 - y1) * 0.75));
        const control1 = numberText(y1 + bend);
        const control2 = numberText(y2 - bend);
        paths.push({
          colour: edge.colour,
          d: `M${numberText(x1)} ${numberText(y1)}C${numberText(x1)} ${control1} ${numberText(x2)} ${control2} ${numberText(x2)} ${numberText(y2)}`
        });
      }
      for (const run of verticalRuns.values()) flush(run);
      return paths;
    }

    // src/commit-graph.tsx
    var import_jsx_runtime2 = require("react/jsx-runtime");
    var GRAPH_GUTTER_VARIABLE = "--dsh-plugin-git-history-gutter";
    function useCommitGraphGeometry(listRef, layout, expandedHash, railWidth) {
      const [geometry, setGeometry] = (0, import_react2.useState)(null);
      (0, import_react2.useLayoutEffect)(() => {
        const list = listRef.current;
        if (list === null) return;
        const measure = () => {
          const anchors = list.querySelectorAll("[data-graph-anchor]");
          if (anchors.length !== layout.vertices.length) return;
          const listTop = list.getBoundingClientRect().top + list.clientTop;
          const ys = new Array(layout.vertices.length);
          for (const anchor of anchors) {
            const index = Number(anchor.dataset.graphAnchor);
            if (!Number.isInteger(index) || index < 0 || index >= ys.length) return;
            ys[index] = anchor.getBoundingClientRect().top - listTop;
          }
          const height = list.clientHeight;
          setGeometry((previous) => {
            if (previous !== null && previous.height === height && previous.ys.length === ys.length && previous.ys.every((value, index) => Math.abs(value - ys[index]) < 0.25)) {
              return previous;
            }
            return { ys, height };
          });
        };
        measure();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(measure);
        observer.observe(list);
        for (const anchor of list.querySelectorAll("[data-graph-anchor]")) observer.observe(anchor);
        return () => observer.disconnect();
      }, [listRef, layout, expandedHash, railWidth]);
      return geometry;
    }
    function graphColour(colour) {
      return `var(--dsh-plugin-git-history-graph-${colour % GRAPH_PALETTE_SIZE})`;
    }
    function CommitGraphOverlay({
      layout,
      rail,
      geometry,
      headIndex,
      expandedIndex
    }) {
      const paths = (0, import_react2.useMemo)(
        () => geometry === null || geometry.ys.length !== layout.vertices.length ? [] : buildGraphPaths(layout, geometry.ys, geometry.height, rail),
        [layout, rail, geometry]
      );
      if (geometry === null || geometry.ys.length !== layout.vertices.length) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        "svg",
        {
          className: C("graph"),
          width: rail.width,
          height: geometry.height,
          viewBox: `0 0 ${rail.width} ${geometry.height}`,
          "data-clipped": rail.clipped ? "true" : void 0,
          "aria-hidden": "true",
          focusable: "false",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("g", { className: C("graph-lines"), children: paths.map((path, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: path.d, stroke: graphColour(path.colour) }, index)) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("g", { className: C("graph-vertices"), children: layout.vertices.map((vertex, index) => {
              const current = headIndex === index;
              const expanded = expandedIndex === index;
              return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                "circle",
                {
                  cx: rail.offsetX + vertex.x * rail.laneGap,
                  cy: geometry.ys[index],
                  r: current || expanded ? 4.5 : 4,
                  fill: current ? "var(--dsw-alias-bg-layer-1)" : graphColour(vertex.colour),
                  stroke: current ? graphColour(vertex.colour) : "none",
                  strokeWidth: current ? 2 : void 0,
                  "data-head": current ? "true" : void 0,
                  "data-expanded": expanded ? "true" : void 0
                },
                index
              );
            }) })
          ]
        }
      );
    }

    // ../../node_modules/lucide-react/dist/esm/createLucideIcon.mjs
    var import_react5 = require("react");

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
    var import_react4 = require("react");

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
    var import_react3 = require("react");
    var LucideContext = (0, import_react3.createContext)({});
    var useLucideContext = () => (0, import_react3.useContext)(LucideContext);

    // ../../node_modules/lucide-react/dist/esm/Icon.mjs
    var Icon = (0, import_react4.forwardRef)(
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
        return (0, import_react4.createElement)(
          name,
          {
            ref,
            ...svgAttributes
          },
          [
            ...builtIconNode.map(([tag, attrs]) => (0, import_react4.createElement)(tag, attrs)),
            ...Array.isArray(children) ? children : [children]
          ]
        );
      }
    );

    // ../../node_modules/lucide-react/dist/esm/createLucideIcon.mjs
    function createLucideIcon(iconDataOrName, iconNode = [], aliases = []) {
      const iconData = typeof iconDataOrName === "string" ? toLucideIconData(iconDataOrName, iconNode, aliases) : iconDataOrName;
      const Component = (0, import_react5.forwardRef)(
        ({ className, ...props }, ref) => (0, import_react5.createElement)(Icon, {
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

    // ../../node_modules/lucide-react/dist/esm/icons/check.mjs
    var __iconData2 = {
      name: "check",
      size: 24,
      node: [["path", { d: "M20 6 9 17l-5-5", key: "1gmf2c" }]]
    };
    __iconData2.node;
    var Check = createLucideIcon(__iconData2);

    // ../../node_modules/lucide-react/dist/esm/icons/loader-circle.mjs
    var __iconData3 = {
      name: "loader-circle",
      size: 24,
      node: [["path", { d: "M21 12a9 9 0 1 1-6.219-8.56", key: "13zald" }]],
      aliases: ["loader-2"]
    };
    __iconData3.node;
    var LoaderCircle = createLucideIcon(__iconData3);

    // ../../node_modules/lucide-react/dist/esm/icons/refresh-cw.mjs
    var __iconData4 = {
      name: "refresh-cw",
      size: 24,
      node: [
        ["path", { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", key: "v9h5vc" }],
        ["path", { d: "M21 3v5h-5", key: "1q7to0" }],
        ["path", { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", key: "3uifl3" }],
        ["path", { d: "M8 16H3v5", key: "1cv678" }]
      ]
    };
    __iconData4.node;
    var RefreshCw = createLucideIcon(__iconData4);

    // src/ui.tsx
    var import_jsx_runtime3 = require("react/jsx-runtime");
    function PageHeader({
      t,
      workspace = null,
      count = null,
      total = null,
      onSwitch = null,
      onRefresh = null,
      refreshing = false
    }) {
      const countText = count === null ? null : total === null ? String(count) : `${count} / ${total}`;
      const countLabel = count === null ? null : total === null ? t("commitCount").replace("{count}", String(count)) : t("commitProgress").replace("{count}", String(count)).replace("{total}", String(total));
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("header", { className: C("header"), children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: C("title-row"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h1", { className: C("title"), children: t("title") }),
        workspace !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: C("current-workspace-group"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: C("current-workspace"), title: workspace.root ?? workspace.path, children: [
            workspace.title || workspace.path,
            countLabel !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
              " ",
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: C("current-workspace-count"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { "aria-hidden": "true", children: countText }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: C("visually-hidden"), children: countLabel })
              ] })
            ] }) : null
          ] }),
          onSwitch !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "button",
            {
              type: "button",
              className: `${C("icon-button")} ${C("switch-workspace")}`,
              "aria-label": t("switchWorkspace"),
              title: t("switchWorkspace"),
              onClick: onSwitch,
              children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ArrowLeftRight, { size: 14, strokeWidth: 2, "aria-hidden": "true", focusable: "false" })
            }
          ) : null,
          onRefresh !== null ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "button",
            {
              type: "button",
              className: `${C("icon-button")} ${C("refresh")}`,
              "aria-label": refreshing ? t("refreshing") : t("refresh"),
              title: refreshing ? t("refreshing") : t("refresh"),
              "aria-busy": refreshing ? "true" : void 0,
              disabled: refreshing,
              onClick: onRefresh,
              children: refreshing ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(LoaderCircle, { size: 14, strokeWidth: 2, "aria-hidden": "true", focusable: "false" }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(RefreshCw, { size: 14, strokeWidth: 2, "aria-hidden": "true", focusable: "false" })
            }
          ) : null
        ] }) : null
      ] }) });
    }
    function PageState({ children }) {
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: C("state"), children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: C("state-card"), children }) });
    }

    // src/view-memory.ts
    var viewMemory = { workspaceId: null, state: null, history: null, scrollTop: 0 };
    function clearSelectionData() {
      viewMemory.history = null;
      viewMemory.scrollTop = 0;
    }
    function rememberWorkspace(workspaceId) {
      if (viewMemory.workspaceId !== workspaceId) clearSelectionData();
      viewMemory.workspaceId = workspaceId;
    }
    function rememberWelcomePage() {
      viewMemory.workspaceId = null;
      clearSelectionData();
    }
    function forgetWorkspace(workspaceId) {
      if (viewMemory.workspaceId !== workspaceId) return;
      viewMemory.workspaceId = null;
      clearSelectionData();
    }
    function rememberPluginState(state) {
      viewMemory.state = state;
    }
    function rememberHistory(history) {
      if (viewMemory.workspaceId !== history.workspaceId) return;
      viewMemory.history = history;
    }
    function recallHistory(workspaceId) {
      const history = viewMemory.history;
      if (viewMemory.workspaceId !== workspaceId || history === null || history.workspaceId !== workspaceId) return null;
      return history;
    }
    function rememberScrollTop(workspaceId, scrollTop) {
      if (viewMemory.workspaceId !== workspaceId) return;
      viewMemory.scrollTop = scrollTop > 0 ? scrollTop : 0;
    }
    function recallScrollTop(workspaceId) {
      if (viewMemory.workspaceId !== workspaceId) return 0;
      return viewMemory.scrollTop;
    }

    // src/window-return.ts
    function onWindowReturn(onReturn) {
      if (typeof window === "undefined" || typeof document === "undefined") return () => {
      };
      const handler = () => {
        if (document.visibilityState !== "visible" || !document.hasFocus()) return;
        onReturn();
      };
      window.addEventListener("focus", handler);
      document.addEventListener("visibilitychange", handler);
      return () => {
        window.removeEventListener("focus", handler);
        document.removeEventListener("visibilitychange", handler);
      };
    }

    // src/history-view.tsx
    var import_jsx_runtime4 = require("react/jsx-runtime");
    function GitHistoryView({
      t,
      workspace,
      settings,
      onSwitchWorkspace
    }) {
      const cachedHistory = recallHistory(workspace.id);
      const [commits, setCommits] = (0, import_react6.useState)(() => cachedHistory?.commits ?? []);
      const [hasMore, setHasMore] = (0, import_react6.useState)(() => cachedHistory?.hasMore ?? false);
      const [total, setTotal] = (0, import_react6.useState)(() => cachedHistory?.total ?? null);
      const [nextOffset, setNextOffset] = (0, import_react6.useState)(() => cachedHistory?.nextOffset ?? 0);
      const [listState, setListState] = (0, import_react6.useState)(
        () => cachedHistory === null ? "loading" : "ready"
      );
      const [listError, setListError] = (0, import_react6.useState)(null);
      const [reloadError, setReloadError] = (0, import_react6.useState)(null);
      const [loadingMore, setLoadingMore] = (0, import_react6.useState)(false);
      const [moreError, setMoreError] = (0, import_react6.useState)(null);
      const [refreshing, setRefreshing] = (0, import_react6.useState)(false);
      const [firstPageBusy, setFirstPageBusy] = (0, import_react6.useState)(false);
      const [expandedHash, setExpandedHash] = (0, import_react6.useState)(null);
      const [jumpTarget, setJumpTarget] = (0, import_react6.useState)(null);
      const [jumpError, setJumpError] = (0, import_react6.useState)(null);
      const [loadRevision, setLoadRevision] = (0, import_react6.useState)(0);
      const commitsRef = (0, import_react6.useRef)(cachedHistory?.commits ?? []);
      const hasPageRef = (0, import_react6.useRef)(cachedHistory !== null);
      const listRef = (0, import_react6.useRef)(null);
      const contentRef = (0, import_react6.useRef)(null);
      const moreMarkerRef = (0, import_react6.useRef)(null);
      const pageRequest = (0, import_react6.useRef)(0);
      const loadingMoreRef = (0, import_react6.useRef)(false);
      const refreshingRef = (0, import_react6.useRef)(false);
      const firstPageBusyRef = (0, import_react6.useRef)(false);
      const aliveRef = (0, import_react6.useRef)(true);
      const initialLoadSizeRef = (0, import_react6.useRef)(settings.initialLoadSize);
      const jumpFocusRef = (0, import_react6.useRef)(null);
      const graphLayout = (0, import_react6.useMemo)(() => layoutCommitGraph(commits), [commits]);
      const graphPathRail = (0, import_react6.useMemo)(() => graphRail(graphLayout.laneCount), [graphLayout.laneCount]);
      const graphGeometry = useCommitGraphGeometry(listRef, graphLayout, expandedHash, graphPathRail.width);
      const headIndex = (0, import_react6.useMemo)(
        () => commits.findIndex(
          (commit) => commit.current === true || commit.refs.some((ref) => ref.kind === "branch" && ref.current === true)
        ),
        [commits]
      );
      const expandedIndex = (0, import_react6.useMemo)(
        () => expandedHash === null ? -1 : commits.findIndex((commit) => commit.hash === expandedHash),
        [commits, expandedHash]
      );
      const listStyle = { [GRAPH_GUTTER_VARIABLE]: `${graphPathRail.width}px` };
      (0, import_react6.useLayoutEffect)(() => {
        const content = contentRef.current;
        if (content === null) return;
        const remembered = recallScrollTop(workspace.id);
        if (remembered > 0) content.scrollTop = remembered;
      }, [workspace.id]);
      (0, import_react6.useLayoutEffect)(() => {
        const target = jumpFocusRef.current;
        if (target === null || expandedHash !== target) return;
        jumpFocusRef.current = null;
        const list = listRef.current;
        if (list === null) return;
        let row;
        for (const candidate of list.querySelectorAll("[data-commit-hash]")) {
          if (candidate.dataset.commitHash === target) {
            row = candidate;
            break;
          }
        }
        if (row === void 0) return;
        row.scrollIntoView({ block: "center", inline: "nearest" });
        row.querySelector(`.${C("commit-summary")}`)?.focus({ preventScroll: true });
      }, [expandedHash]);
      const onContentScroll = (0, import_react6.useCallback)(() => {
        const content = contentRef.current;
        if (content !== null) rememberScrollTop(workspace.id, content.scrollTop);
      }, [workspace.id]);
      const loadFirstPage = (0, import_react6.useCallback)(
        async (options = {}) => {
          if (!aliveRef.current) return;
          const id = ++pageRequest.current;
          firstPageBusyRef.current = true;
          setFirstPageBusy(true);
          const quiet = options.quiet === true && hasPageRef.current;
          const refreshTarget = options.refreshLoaded === true ? commitsRef.current.length : 0;
          if (!quiet) {
            setListState("loading");
            setListError(null);
          }
          loadingMoreRef.current = false;
          setLoadingMore(false);
          setMoreError(null);
          setReloadError(null);
          try {
            const first = normalizeCommitPage(
              await apiRequest(`${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=0`)
            );
            if (id !== pageRequest.current) return;
            let freshCommits = first.commits;
            let freshHasMore = first.hasMore;
            let freshNextOffset = first.commits.length;
            if (refreshTarget > freshCommits.length) {
              const seen = new Set(freshCommits.map((commit) => commit.hash));
              while (freshCommits.length < refreshTarget && freshHasMore && freshNextOffset > 0) {
                const page = normalizeCommitPage(
                  await apiRequest(
                    `${ROUTES.commits}?workspaceId=${encodeURIComponent(workspace.id)}&offset=${freshNextOffset}`
                  )
                );
                if (id !== pageRequest.current) return;
                const added = [];
                for (const commit of page.commits) {
                  if (seen.has(commit.hash)) continue;
                  seen.add(commit.hash);
                  added.push(commit);
                }
                freshCommits = [...freshCommits, ...added];
                freshHasMore = page.hasMore;
                freshNextOffset += page.commits.length;
                if (page.commits.length === 0) {
                  freshHasMore = false;
                  break;
                }
              }
            }
            hasPageRef.current = true;
            commitsRef.current = freshCommits;
            setCommits(freshCommits);
            setHasMore(freshHasMore);
            setTotal(first.total);
            setNextOffset(freshNextOffset);
            setListState("ready");
            setListError(null);
            setJumpError(null);
            rememberHistory({
              workspaceId: workspace.id,
              commits: freshCommits,
              hasMore: freshHasMore,
              total: first.total,
              nextOffset: freshNextOffset
            });
            setExpandedHash(
              (previous) => previous !== null && freshCommits.some((commit) => commit.hash === previous) ? previous : null
            );
          } catch (error) {
            if (id !== pageRequest.current) return;
            if (hasPageRef.current) {
              setListState("ready");
              setReloadError(error);
            } else {
              setListState("error");
              setListError(error);
            }
          } finally {
            if (id === pageRequest.current) {
              setFirstPageBusy(false);
              setLoadRevision((revision) => revision + 1);
            }
          }
        },
        [workspace.id]
      );
      (0, import_react6.useEffect)(() => {
        if (!loadingMore) loadingMoreRef.current = false;
        if (!firstPageBusy) firstPageBusyRef.current = false;
        if (!refreshing) refreshingRef.current = false;
      });
      (0, import_react6.useEffect)(() => {
        aliveRef.current = true;
        void loadFirstPage({ quiet: true, refreshLoaded: true });
        return () => {
          aliveRef.current = false;
          pageRequest.current += 1;
        };
      }, [loadFirstPage]);
      (0, import_react6.useEffect)(() => {
        if (initialLoadSizeRef.current === settings.initialLoadSize) return;
        initialLoadSizeRef.current = settings.initialLoadSize;
        void loadFirstPage({ quiet: true });
      }, [settings.initialLoadSize, loadFirstPage]);
      const refresh = (0, import_react6.useCallback)(async () => {
        if (!aliveRef.current || refreshingRef.current) return;
        refreshingRef.current = true;
        setRefreshing(true);
        try {
          await loadFirstPage({ quiet: true, refreshLoaded: true });
        } finally {
          if (aliveRef.current) setRefreshing(false);
        }
      }, [loadFirstPage]);
      (0, import_react6.useEffect)(() => onWindowReturn(() => void refresh()), [refresh]);
      const loadMore = (0, import_react6.useCallback)(async () => {
        if (!aliveRef.current || !hasMore || loadingMoreRef.current || firstPageBusyRef.current || refreshingRef.current) {
          return;
        }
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
          const diverged = total !== null && (merged.length > total || !page.hasMore && merged.length < total || page.hasMore && merged.length >= total);
          if (diverged) {
            await refresh();
            return;
          }
          commitsRef.current = merged;
          const nextTotal = page.total ?? total;
          const loadedOffset = nextOffset + page.commits.length;
          setCommits(merged);
          setHasMore(page.hasMore);
          setTotal(nextTotal);
          setNextOffset(loadedOffset);
          rememberHistory({
            workspaceId: workspace.id,
            commits: merged,
            hasMore: page.hasMore,
            total: nextTotal,
            nextOffset: loadedOffset
          });
        } catch (error) {
          if (id !== pageRequest.current) return;
          setMoreError(error);
        } finally {
          if (id === pageRequest.current) {
            setLoadingMore(false);
          }
        }
      }, [workspace.id, hasMore, nextOffset, total, loadFirstPage, refresh]);
      const retryLoadMore = (0, import_react6.useCallback)(() => {
        setMoreError(null);
        void loadMore();
      }, [loadMore]);
      const jumpToCommit = (0, import_react6.useCallback)((hash) => {
        setJumpError(null);
        setJumpTarget(hash);
      }, []);
      (0, import_react6.useEffect)(() => {
        if (jumpTarget === null) return;
        const action = nextCommitJumpAction({
          commits,
          target: jumpTarget,
          ready: listState === "ready",
          busy: loadingMore || firstPageBusy || refreshing,
          hasMore,
          loadFailed: moreError !== null
        });
        if (action === "open") {
          jumpFocusRef.current = jumpTarget;
          setExpandedHash(jumpTarget);
          setJumpTarget(null);
        } else if (action === "load") {
          void loadMore();
        } else if (action === "missing") {
          setJumpTarget(null);
          setJumpError(new RequestError("The parent commit is not in the loaded history.", "commit-not-loaded"));
        }
      }, [jumpTarget, commits, listState, loadingMore, firstPageBusy, refreshing, hasMore, moreError, loadMore]);
      const autoLoadMoreEnabled = listState === "ready" && hasMore && moreError === null && !loadingMore && !refreshing && !firstPageBusy;
      useAutoLoadMore({
        rootRef: contentRef,
        markerRef: moreMarkerRef,
        enabled: autoLoadMoreEnabled,
        onReachEnd: () => {
          if (!autoLoadMoreEnabled || loadingMoreRef.current || firstPageBusyRef.current || refreshingRef.current || moreError !== null || !hasMore) {
            return;
          }
          void loadMore();
        },
        recheckKey: `${loadRevision}:${commits.length}:${expandedHash ?? ""}`
      });
      const jumpErrorText = jumpTarget !== null && moreError !== null ? `${t("loadMoreFailed")} ${describeError(moreError, t)}` : jumpError !== null ? describeError(jumpError, t) : null;
      const jumpCanRetry = jumpTarget !== null && moreError !== null;
      const pendingParent = jumpTarget !== null && !commits.some((commit) => commit.hash === jumpTarget) ? jumpTarget : null;
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          PageHeader,
          {
            t,
            workspace,
            count: listState === "ready" ? commits.length : null,
            total: listState === "ready" ? total : null,
            onSwitch: onSwitchWorkspace,
            onRefresh: () => void refresh(),
            refreshing: refreshing || firstPageBusy || listState === "loading"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { ref: contentRef, className: C("content"), onScroll: onContentScroll, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("history"), children: [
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
            expandedHash === null && jumpErrorText !== null ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("notice"), role: "alert", children: [
              jumpErrorText,
              " ",
              jumpCanRetry ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: C("button"), onClick: retryLoadMore, children: t("retry") }) : null
            ] }) : null,
            commits.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: C("empty"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: C("empty-title"), children: t("emptyCommitsTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: C("empty-text"), children: t("emptyCommits") })
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("ul", { ref: listRef, className: C("commits"), style: listStyle, children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                CommitGraphOverlay,
                {
                  layout: graphLayout,
                  rail: graphPathRail,
                  geometry: graphGeometry,
                  headIndex: headIndex >= 0 ? headIndex : null,
                  expandedIndex: expandedIndex >= 0 ? expandedIndex : null
                }
              ),
              commits.map((commit, index) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                CommitRow,
                {
                  t,
                  commit,
                  index,
                  current: index === headIndex,
                  expanded: expandedHash === commit.hash,
                  onToggle: () => {
                    setJumpError(null);
                    setJumpTarget(null);
                    setExpandedHash((previous) => previous === commit.hash ? null : commit.hash);
                  },
                  onParentClick: jumpToCommit,
                  pendingParent,
                  parentError: jumpErrorText,
                  onParentRetry: jumpCanRetry ? retryLoadMore : null
                },
                commit.hash
              ))
            ] }),
            hasMore ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { ref: moreMarkerRef, className: C("more"), children: moreError !== null && jumpTarget === null ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { className: C("more-error"), role: "alert", children: [
                t("loadMoreFailed"),
                " ",
                describeError(moreError, t)
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: C("button"), onClick: retryLoadMore, children: t("retry") })
            ] }) : loadingMore ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: C("more-status"), role: "status", children: t("loadingMore") }) : null }) : commits.length > 0 && (total === null || commits.length === total) ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: C("list-note"), children: t("allLoaded") }) : null
          ] }) : null
        ] }) })
      ] });
    }

    // src/icons.tsx
    var import_jsx_runtime5 = require("react/jsx-runtime");
    function GitHistoryIcon({ size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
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
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "6", cy: "5", r: "2.2" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "6", cy: "19", r: "2.2" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "18", cy: "7", r: "2.2" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M6 7.2v9.6" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M18 9.2c0 4.2-3.2 5.8-7.2 5.8H6" })
          ]
        }
      );
    }
    function RepositoryIcon({ size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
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
          children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M2.5 4.5A1.5 1.5 0 0 1 4 3h2.2l1.3 1.5H12A1.5 1.5 0 0 1 13.5 6v5.5A1.5 1.5 0 0 1 12 13H4a1.5 1.5 0 0 1-1.5-1.5v-7Z" })
        }
      );
    }
    function ChevronIcon({ open, size = 16 }) {
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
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
          children: open ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "m4 6 4 4 4-4" }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "m6 4 4 4-4 4" })
        }
      );
    }

    // src/welcome.tsx
    var import_jsx_runtime6 = require("react/jsx-runtime");
    function GitHistoryWelcome({
      t,
      state,
      onOpen
    }) {
      const workspaces = state.phase === "ready" ? state.workspaces : [];
      const gitWorkspaces = workspaces.filter((workspace) => workspace.isGitRepo);
      const skipped = workspaces.length - gitWorkspaces.length;
      return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PageHeader, { t }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: `${C("content")} ${C("content-home")}`, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: C("home"), "aria-labelledby": "dsh-plugin-git-history-home-title", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("home-hero"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("home-mark"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(GitHistoryIcon, { size: 48 }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h2", { id: "dsh-plugin-git-history-home-title", className: C("home-title"), children: t("homeTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("home-intro"), children: t("homeIntro") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("home-section"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: C("home-section-title"), children: t("gitWorkspaces") }),
            state.phase === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: C("home-loading"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("empty-text"), role: "status", children: t("loadingWorkspaces") }) }) : state.phase === "error" ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("home-state"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("empty-text"), role: "alert", children: describeError(state.error, t) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: C("button"), onClick: state.onRetry, children: t("retry") })
            ] }) : gitWorkspaces.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: C("home-empty"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("home-empty-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(RepositoryIcon, { size: 22 }) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("empty-title"), children: workspaces.length === 0 ? t("noWorkspacesTitle") : t("noGitWorkspacesTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("empty-text"), children: workspaces.length === 0 ? t("noWorkspaces") : t("noGitWorkspaces") })
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("ul", { className: C("workspace-list"), children: gitWorkspaces.map((workspace) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("li", { className: C("workspace-row"), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("button", { type: "button", className: C("workspace-open"), onClick: () => onOpen(workspace.id), children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("workspace-icon"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(RepositoryIcon, {}) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: C("workspace-text"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("workspace-name"), children: workspace.title || workspace.path }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("workspace-path"), children: workspace.path })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: C("workspace-open-hint"), "aria-hidden": "true", children: "→" })
            ] }) }, workspace.id)) }),
            state.phase === "ready" && skipped > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: C("home-note"), children: skipped === 1 ? t("skippedNonGitOne") : t("skippedNonGit").replace("{count}", String(skipped)) }) : null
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
    var import_jsx_runtime7 = require("react/jsx-runtime");
    function GitHistoryPanel({ t }) {
      const tr = typeof t === "function" ? t : (key) => en[key] ?? key;
      const [phase, setPhase] = (0, import_react7.useState)(
        () => viewMemory.state === null ? "loading" : "ready"
      );
      const [state, setState] = (0, import_react7.useState)(() => viewMemory.state);
      const [stateError, setStateError] = (0, import_react7.useState)(null);
      const [workspaceId, setWorkspaceId] = (0, import_react7.useState)(() => viewMemory.workspaceId);
      const stateRequest = (0, import_react7.useRef)(0);
      const loadState = (0, import_react7.useCallback)(async () => {
        const id = ++stateRequest.current;
        setStateError(null);
        setPhase((previous) => previous === "ready" ? "ready" : "loading");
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
          setPhase((previous) => previous === "ready" ? "ready" : "error");
        }
      }, []);
      (0, import_react7.useEffect)(() => {
        void loadState();
        return () => {
          stateRequest.current += 1;
        };
      }, [loadState]);
      (0, import_react7.useEffect)(() => {
        if (state === null) return;
        rememberPluginState(state);
      }, [state]);
      (0, import_react7.useEffect)(
        () => onSettingsChanged((settings) => {
          const normalized = normalizeSettings(settings);
          setState((previous) => previous === null ? previous : { ...previous, settings: normalized });
        }),
        []
      );
      const openWorkspace = (0, import_react7.useCallback)((id) => {
        rememberWorkspace(id);
        setWorkspaceId(id);
      }, []);
      const openWelcome = (0, import_react7.useCallback)(() => {
        rememberWelcomePage();
        setWorkspaceId(null);
        void loadState();
      }, [loadState]);
      if (state !== null) {
        const active = state.workspaces.find((workspace) => workspace.id === workspaceId && workspace.isGitRepo);
        if (active !== void 0) {
          return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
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
        return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(GitHistoryWelcome, { t: tr, state: { phase: "ready", workspaces: state.workspaces }, onOpen: openWorkspace });
      }
      if (workspaceId === null) {
        return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          GitHistoryWelcome,
          {
            t: tr,
            state: phase === "error" ? { phase: "error", error: stateError, onRetry: () => void loadState() } : { phase: "loading" },
            onOpen: openWorkspace
          }
        );
      }
      if (phase === "loading") {
        return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: C("page"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PageHeader, { t: tr }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PageState, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { role: "status", children: tr("loading") }) })
        ] });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: C("page"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PageHeader, { t: tr }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(PageState, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { role: "alert", children: describeError(stateError, tr) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: C("button"), onClick: () => void loadState(), children: tr("retry") })
        ] })
      ] });
    }

    // src/settings-card.tsx
    var import_react8 = require("react");
    var import_jsx_runtime8 = require("react/jsx-runtime");
    var CONFIRMATION_DURATION_MS = 3e3;
    function parseCount(text, key) {
      const trimmed = text.trim();
      const value = Number(trimmed);
      const limit = SETTINGS_LIMITS[key];
      if (!/^[0-9]+$/.test(trimmed) || !Number.isInteger(value) || value < limit.min || value > limit.max) {
        return null;
      }
      return value;
    }
    function settingsKey(settings) {
      return `${settings.initialLoadSize}:${settings.loadMoreSize}`;
    }
    function GitHistorySettingsCard(props) {
      const t = typeof props.t === "function" ? props.t : (key) => en[key] ?? key;
      const [open, setOpen] = (0, import_react8.useState)(false);
      const [phase, setPhase] = (0, import_react8.useState)("loading");
      const [loadError, setLoadError] = (0, import_react8.useState)(null);
      const [initialLoadSize, setInitialLoadSize] = (0, import_react8.useState)(String(DEFAULT_SETTINGS.initialLoadSize));
      const [loadMoreSize, setLoadMoreSize] = (0, import_react8.useState)(String(DEFAULT_SETTINGS.loadMoreSize));
      const [confirmations, setConfirmations] = (0, import_react8.useState)({
        initialLoadSize: false,
        loadMoreSize: false
      });
      const [saveError, setSaveError] = (0, import_react8.useState)(null);
      const request = (0, import_react8.useRef)(0);
      const alive = (0, import_react8.useRef)(true);
      const savingRef = (0, import_react8.useRef)(false);
      const failedKey = (0, import_react8.useRef)(null);
      const persistedRef = (0, import_react8.useRef)({ ...DEFAULT_SETTINGS });
      const pendingSave = (0, import_react8.useRef)(null);
      const confirmationTimers = (0, import_react8.useRef)({});
      const latestValues = (0, import_react8.useRef)({ initialLoadSize, loadMoreSize });
      latestValues.current = { initialLoadSize, loadMoreSize };
      const bodyId = (0, import_react8.useId)();
      const initialLoadId = (0, import_react8.useId)();
      const initialLoadHintId = (0, import_react8.useId)();
      const initialLoadErrorId = (0, import_react8.useId)();
      const loadMoreId = (0, import_react8.useId)();
      const loadMoreHintId = (0, import_react8.useId)();
      const loadMoreErrorId = (0, import_react8.useId)();
      const load = (0, import_react8.useCallback)(async () => {
        const id = ++request.current;
        setPhase("loading");
        setLoadError(null);
        try {
          const body = asObject(await apiRequest(ROUTES.settings));
          if (id !== request.current) return;
          const settings = normalizeSettings(body.settings);
          setInitialLoadSize(String(settings.initialLoadSize));
          setLoadMoreSize(String(settings.loadMoreSize));
          persistedRef.current = settings;
          pendingSave.current = null;
          setSaveError(null);
          failedKey.current = null;
          setPhase("ready");
        } catch (error) {
          if (id !== request.current) return;
          setLoadError(error);
          setPhase("error");
        }
      }, []);
      (0, import_react8.useEffect)(() => {
        alive.current = true;
        void load();
        return () => {
          alive.current = false;
          request.current += 1;
          for (const timer of Object.values(confirmationTimers.current)) {
            if (timer !== void 0) window.clearTimeout(timer);
          }
          confirmationTimers.current = {};
        };
      }, [load]);
      const persist = (0, import_react8.useCallback)(async (candidate, key) => {
        if (!alive.current || savingRef.current) return;
        savingRef.current = true;
        setSaveError(null);
        try {
          const body = asObject(
            await apiRequest(ROUTES.settings, {
              method: "POST",
              body: JSON.stringify({ settings: candidate })
            })
          );
          const settings = normalizeSettings(body.settings);
          if (!alive.current) return;
          const latest = latestValues.current;
          if (parseCount(latest.initialLoadSize, "initialLoadSize") === candidate.initialLoadSize && parseCount(latest.loadMoreSize, "loadMoreSize") === candidate.loadMoreSize) {
            setInitialLoadSize(String(settings.initialLoadSize));
            setLoadMoreSize(String(settings.loadMoreSize));
          }
          const previous = persistedRef.current;
          failedKey.current = null;
          persistedRef.current = settings;
          announceSettings(settings);
          const savedFields = [];
          if (settings.initialLoadSize !== previous.initialLoadSize) savedFields.push("initialLoadSize");
          if (settings.loadMoreSize !== previous.loadMoreSize) savedFields.push("loadMoreSize");
          if (savedFields.length > 0) {
            setConfirmations((current) => {
              const next = { ...current };
              for (const field of savedFields) next[field] = true;
              return next;
            });
            for (const field of savedFields) {
              const timer = confirmationTimers.current[field];
              if (timer !== void 0) window.clearTimeout(timer);
              confirmationTimers.current[field] = window.setTimeout(() => {
                delete confirmationTimers.current[field];
                if (!alive.current) return;
                setConfirmations((current) => current[field] ? { ...current, [field]: false } : current);
              }, CONFIRMATION_DURATION_MS);
            }
          }
        } catch (error) {
          if (!alive.current) return;
          failedKey.current = key;
          setSaveError(error);
        } finally {
          savingRef.current = false;
          if (alive.current) {
            const next = pendingSave.current;
            pendingSave.current = null;
            const latest = latestValues.current;
            if (next !== null && settingsKey(next) !== settingsKey(persistedRef.current) && parseCount(latest.initialLoadSize, "initialLoadSize") === next.initialLoadSize && parseCount(latest.loadMoreSize, "loadMoreSize") === next.loadMoreSize) {
              void persist(next, settingsKey(next));
            }
          }
        }
      }, []);
      const saveNow = () => {
        const initialLoadNumber2 = parseCount(initialLoadSize, "initialLoadSize");
        const loadMoreNumber2 = parseCount(loadMoreSize, "loadMoreSize");
        if (initialLoadNumber2 === null || loadMoreNumber2 === null) return;
        const candidate = { initialLoadSize: initialLoadNumber2, loadMoreSize: loadMoreNumber2 };
        if (savingRef.current) {
          pendingSave.current = candidate;
          return;
        }
        if (settingsKey(candidate) === settingsKey(persistedRef.current)) {
          return;
        }
        failedKey.current = null;
        void persist(candidate, settingsKey(candidate));
      };
      const submit = (event) => {
        event.preventDefault();
        saveNow();
      };
      const changeValue = (key, value) => {
        failedKey.current = null;
        setSaveError(null);
        const timer = confirmationTimers.current[key];
        if (timer !== void 0) {
          window.clearTimeout(timer);
          delete confirmationTimers.current[key];
        }
        setConfirmations((current) => current[key] ? { ...current, [key]: false } : current);
        if (key === "initialLoadSize") setInitialLoadSize(value);
        else setLoadMoreSize(value);
      };
      const retry = () => {
        failedKey.current = null;
        setSaveError(null);
        saveNow();
      };
      const initialLoadNumber = parseCount(initialLoadSize, "initialLoadSize");
      const loadMoreNumber = parseCount(loadMoreSize, "loadMoreSize");
      return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("section", { className: C("card"), "aria-label": t("cardTitle"), children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
          "button",
          {
            type: "button",
            className: C("card-head"),
            "aria-expanded": open,
            "aria-controls": bodyId,
            onClick: () => setOpen((value) => !value),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: C("card-title"), children: t("cardTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: C("card-chevron"), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(ChevronIcon, { open }) })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { id: bodyId, className: C("card-body"), hidden: !open, children: [
          phase === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: C("settings-note"), role: "status", children: t("loadingSettings") }) : null,
          phase === "error" ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-load-error"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { role: "alert", children: describeError(loadError, t) }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", className: C("button"), onClick: () => void load(), children: t("retry") })
          ] }) : null,
          phase === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("form", { className: C("settings"), onSubmit: submit, noValidate: true, children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-row"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-row-text"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("label", { className: C("settings-label"), htmlFor: initialLoadId, children: t("initialLoadSizeLabel") }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { id: initialLoadHintId, className: C("settings-hint"), children: t("initialLoadSizeHint") }),
                initialLoadNumber === null ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { id: initialLoadErrorId, className: C("settings-error"), role: "alert", children: t("invalidLoadSize") }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-control"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "span",
                  {
                    className: C("settings-confirm"),
                    role: confirmations.initialLoadSize ? "status" : void 0,
                    "aria-label": confirmations.initialLoadSize ? t("saved") : void 0,
                    children: confirmations.initialLoadSize ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Check, { size: 16, "aria-hidden": "true" }) : null
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "input",
                  {
                    id: initialLoadId,
                    className: C("input"),
                    type: "number",
                    inputMode: "numeric",
                    min: SETTINGS_LIMITS.initialLoadSize.min,
                    max: SETTINGS_LIMITS.initialLoadSize.max,
                    step: 1,
                    value: initialLoadSize,
                    "aria-invalid": initialLoadNumber === null ? true : void 0,
                    "aria-describedby": initialLoadNumber === null ? `${initialLoadHintId} ${initialLoadErrorId}` : initialLoadHintId,
                    onChange: (event) => changeValue("initialLoadSize", event.target.value),
                    onBlur: saveNow
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-row"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-row-text"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("label", { className: C("settings-label"), htmlFor: loadMoreId, children: t("loadMoreSizeLabel") }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { id: loadMoreHintId, className: C("settings-hint"), children: t("loadMoreSizeHint") }),
                loadMoreNumber === null ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { id: loadMoreErrorId, className: C("settings-error"), role: "alert", children: t("invalidLoadSize") }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-control"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "span",
                  {
                    className: C("settings-confirm"),
                    role: confirmations.loadMoreSize ? "status" : void 0,
                    "aria-label": confirmations.loadMoreSize ? t("saved") : void 0,
                    children: confirmations.loadMoreSize ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Check, { size: 16, "aria-hidden": "true" }) : null
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  "input",
                  {
                    id: loadMoreId,
                    className: C("input"),
                    type: "number",
                    inputMode: "numeric",
                    min: SETTINGS_LIMITS.loadMoreSize.min,
                    max: SETTINGS_LIMITS.loadMoreSize.max,
                    step: 1,
                    value: loadMoreSize,
                    "aria-invalid": loadMoreNumber === null ? true : void 0,
                    "aria-describedby": loadMoreNumber === null ? `${loadMoreHintId} ${loadMoreErrorId}` : loadMoreHintId,
                    onChange: (event) => changeValue("loadMoreSize", event.target.value),
                    onBlur: saveNow
                  }
                )
              ] })
            ] }),
            saveError !== null ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: C("settings-actions"), children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: C("settings-error"), role: "alert", children: describeError(saveError, t) }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", className: C("button"), onClick: retry, children: t("retry") })
            ] }) : null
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
        text: () => "/* src/client.css */\n.dsh-plugin-git-history-page {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n  box-sizing: border-box;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  --dsh-plugin-git-history-graph-0: #0969da;\n  --dsh-plugin-git-history-graph-1: #1a7f37;\n  --dsh-plugin-git-history-graph-2: #bc4c00;\n  --dsh-plugin-git-history-graph-3: #8250df;\n  --dsh-plugin-git-history-graph-4: #bf3989;\n  --dsh-plugin-git-history-graph-5: #1b7c83;\n  --dsh-plugin-git-history-graph-6: #9a6700;\n  --dsh-plugin-git-history-graph-7: #57606a;\n}\nbody[data-ds-dark-theme] .dsh-plugin-git-history-page {\n  --dsh-plugin-git-history-graph-0: #4493f8;\n  --dsh-plugin-git-history-graph-1: #3fb950;\n  --dsh-plugin-git-history-graph-2: #f0883e;\n  --dsh-plugin-git-history-graph-3: #ab7df8;\n  --dsh-plugin-git-history-graph-4: #f778ba;\n  --dsh-plugin-git-history-graph-5: #39c5cf;\n  --dsh-plugin-git-history-graph-6: #d29922;\n  --dsh-plugin-git-history-graph-7: #8b949e;\n}\n.dsh-plugin-git-history-header {\n  flex: none;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  box-sizing: border-box;\n  padding: 28px clamp(20px, 4vw, 48px) 14px;\n}\nhtml[data-platform=darwin] .dsh-plugin-git-history-header {\n  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));\n}\n.dsh-plugin-git-history-title-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n}\n.dsh-plugin-git-history-title {\n  margin: 0;\n  font-size: 20px;\n  line-height: 28px;\n  font-weight: 500;\n}\n.dsh-plugin-git-history-current-workspace-group {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n  max-width: 100%;\n}\n.dsh-plugin-git-history-current-workspace {\n  min-width: 0;\n  max-width: 100%;\n  padding: 3px 10px;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 999px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-current-workspace-count {\n  margin-left: 2px;\n  font-variant-numeric: tabular-nums;\n}\n.dsh-plugin-git-history-visually-hidden {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  margin: -1px;\n  padding: 0;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  white-space: nowrap;\n  border: 0;\n}\n.dsh-plugin-git-history-button {\n  flex: none;\n  height: 32px;\n  padding: 0 12px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 6px;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover-solid);\n}\n.dsh-plugin-git-history-button:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.dsh-plugin-git-history-icon-button {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  font: inherit;\n  font-size: 18px;\n  line-height: 1;\n  color: var(--dsw-alias-label-primary);\n  background: transparent;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-icon-button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n.dsh-plugin-git-history-icon-button:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.dsh-plugin-git-history-refresh[aria-busy=true] svg {\n  animation: dsh-plugin-git-history-refresh-spin 0.8s linear infinite;\n}\n@keyframes dsh-plugin-git-history-refresh-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}\n.dsh-plugin-git-history-button:focus-visible,\n.dsh-plugin-git-history-icon-button:focus-visible,\n.dsh-plugin-git-history-workspace-open:focus-visible,\n.dsh-plugin-git-history-commit-summary:focus-visible,\n.dsh-plugin-git-history-commit-parent:focus-visible,\n.dsh-plugin-git-history-commit-parents-retry:focus-visible,\n.dsh-plugin-git-history-card-head:focus-visible,\n.dsh-plugin-git-history-input:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 2px;\n}\n.dsh-plugin-git-history-content {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  box-sizing: border-box;\n  padding: 8px clamp(20px, 4vw, 48px) 48px;\n}\n.dsh-plugin-git-history-content-home {\n  display: flex;\n  flex-direction: column;\n}\n.dsh-plugin-git-history-state {\n  flex: 1;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  box-sizing: border-box;\n  min-height: 0;\n  padding: 32px;\n}\n.dsh-plugin-git-history-history .dsh-plugin-git-history-state {\n  min-height: 220px;\n}\n.dsh-plugin-git-history-state-card {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 12px;\n  max-width: 520px;\n  font-size: 13px;\n  line-height: 1.6;\n  text-align: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-state-card p {\n  margin: 0;\n}\n.dsh-plugin-git-history-home {\n  display: flex;\n  flex-direction: column;\n  gap: 28px;\n  width: 100%;\n  max-width: 760px;\n  margin: auto;\n  padding: clamp(12px, 4vh, 40px) 0 24px;\n}\n.dsh-plugin-git-history-home-hero {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 10px;\n  text-align: center;\n}\n.dsh-plugin-git-history-home-mark {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-git-history-home-title {\n  margin: 0;\n  font-size: 24px;\n  line-height: 32px;\n  font-weight: 600;\n}\n.dsh-plugin-git-history-home-intro {\n  margin: 0;\n  max-width: 460px;\n  font-size: 14px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-home-section {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n.dsh-plugin-git-history-home-section-title {\n  margin: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n}\n.dsh-plugin-git-history-home-empty,\n.dsh-plugin-git-history-home-state {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n  padding: 28px 20px;\n  text-align: center;\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 12px;\n}\n.dsh-plugin-git-history-home-state {\n  gap: 12px;\n}\n.dsh-plugin-git-history-home-loading {\n  padding: 28px 20px;\n  text-align: center;\n}\n.dsh-plugin-git-history-home-state .dsh-plugin-git-history-empty-text {\n  max-width: 100%;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-home-empty-icon {\n  display: inline-flex;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-empty-title {\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.dsh-plugin-git-history-empty-text {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-workspace-list {\n  list-style: none;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  margin: 0;\n  padding: 0;\n}\n.dsh-plugin-git-history-workspace-open {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  width: 100%;\n  padding: 12px 14px;\n  font: inherit;\n  color: inherit;\n  text-align: left;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-workspace-open:hover {\n  background: var(--dsw-alias-interactive-bg-hover-solid);\n  border-color: var(--dsw-alias-border-l2);\n}\n.dsh-plugin-git-history-workspace-icon {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-workspace-text {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  flex: 1;\n  min-width: 0;\n}\n.dsh-plugin-git-history-workspace-name {\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 500;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-workspace-path {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-workspace-open-hint {\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-home-note {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-history {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  width: 100%;\n  max-width: 1120px;\n  min-width: 0;\n  margin: 0 auto;\n  container-name: git-history;\n  container-type: inline-size;\n}\n.dsh-plugin-git-history-notice {\n  padding: 10px 12px;\n  font-size: 12px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-state-error-primary);\n  border-radius: 8px;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-commits {\n  position: relative;\n  list-style: none;\n  display: flex;\n  flex-direction: column;\n  margin: 0;\n  padding: 0;\n  overflow: hidden;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n}\n.dsh-plugin-git-history-commit {\n  min-width: 0;\n  border-bottom: 1px solid var(--dsw-alias-border-l1);\n}\n.dsh-plugin-git-history-commit:last-child {\n  border-bottom: 0;\n}\n.dsh-plugin-git-history-commit[data-expanded=true] {\n  background: var(--dsw-alias-interactive-bg-active);\n}\n.dsh-plugin-git-history-commit-summary {\n  position: relative;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  box-sizing: border-box;\n  width: 100%;\n  min-height: 32px;\n  padding: 6px 12px 6px calc(var(--dsh-plugin-git-history-gutter, 0px) + 10px);\n  font: inherit;\n  color: inherit;\n  text-align: left;\n  background: transparent;\n  border: 0;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-commit-summary:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n.dsh-plugin-git-history-commit-anchor {\n  position: absolute;\n  top: 16px;\n  left: 0;\n  width: 0;\n  height: 0;\n  pointer-events: none;\n}\n.dsh-plugin-git-history-graph {\n  position: absolute;\n  top: 0;\n  left: 0;\n  z-index: 1;\n  display: block;\n  overflow: hidden;\n  pointer-events: none;\n}\n.dsh-plugin-git-history-graph[data-clipped=true] {\n  -webkit-mask-image:\n    linear-gradient(\n      to right,\n      #000 calc(100% - 22px),\n      transparent);\n  mask-image:\n    linear-gradient(\n      to right,\n      #000 calc(100% - 22px),\n      transparent);\n}\n.dsh-plugin-git-history-graph path {\n  fill: none;\n  stroke-width: 1.75;\n  stroke-linecap: round;\n  stroke-linejoin: round;\n}\n.dsh-plugin-git-history-graph circle {\n  shape-rendering: geometricPrecision;\n}\n.dsh-plugin-git-history-commit-main {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: 1;\n  min-width: 0;\n}\n.dsh-plugin-git-history-commit-subject {\n  flex: 0 1 auto;\n  min-width: 0;\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 400;\n  color: var(--dsw-alias-label-primary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.dsh-plugin-git-history-commit[data-current=true] .dsh-plugin-git-history-commit-subject {\n  font-weight: 600;\n}\n.dsh-plugin-git-history-commit[data-expanded=true] .dsh-plugin-git-history-commit-subject {\n  white-space: normal;\n  overflow: visible;\n  text-overflow: clip;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-commit-refs {\n  display: flex;\n  flex: 0 0 auto;\n  flex-wrap: nowrap;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n  max-width: 55%;\n  overflow: hidden;\n}\n.dsh-plugin-git-history-commit-ref {\n  display: inline-flex;\n  flex: none;\n  box-sizing: border-box;\n  max-width: 100%;\n  padding: 0 5px;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 4px;\n  white-space: nowrap;\n}\n.dsh-plugin-git-history-commit-ref[data-kind=branch] {\n  border-color: var(--dsw-alias-brand-primary);\n}\n.dsh-plugin-git-history-commit-ref[data-kind=remote] {\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-commit-ref[data-kind=tag] {\n  border-color: var(--dsw-alias-state-warn-primary);\n}\n.dsh-plugin-git-history-commit-ref[data-current=true] {\n  background: var(--dsw-alias-interactive-bg-active);\n  font-weight: 600;\n}\n.dsh-plugin-git-history-commit-meta {\n  display: flex;\n  flex: none;\n  flex-wrap: nowrap;\n  align-items: center;\n  gap: 10px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  white-space: nowrap;\n}\n.dsh-plugin-git-history-commit-hash {\n  padding: 0 4px;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 11px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 4px;\n}\n@container git-history (max-width: 900px) {\n  .dsh-plugin-git-history-commit-author {\n    display: none;\n  }\n}\n@container git-history (max-width: 720px) {\n  .dsh-plugin-git-history-commit-date {\n    display: none;\n  }\n}\n@container git-history (max-width: 460px) {\n  .dsh-plugin-git-history-commit-meta {\n    display: none;\n  }\n}\n.dsh-plugin-git-history-commit-detail {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 0 12px 14px calc(var(--dsh-plugin-git-history-gutter, 0px) + 10px);\n}\n.dsh-plugin-git-history-commit-body {\n  margin: 0;\n  padding: 10px 12px;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 12px;\n  line-height: 1.6;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  background: var(--dsw-alias-bg-base);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 6px;\n}\n.dsh-plugin-git-history-commit-facts {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n}\n.dsh-plugin-git-history-commit-fact {\n  display: grid;\n  grid-template-columns: minmax(64px, 90px) minmax(0, 1fr);\n  gap: 8px;\n}\n.dsh-plugin-git-history-commit-fact dt {\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-commit-fact dd {\n  min-width: 0;\n  margin: 0;\n  overflow-wrap: anywhere;\n}\n.dsh-plugin-git-history-commit-parents {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  column-gap: 12px;\n  row-gap: 2px;\n  min-width: 0;\n}\n.dsh-plugin-git-history-commit-parent,\n.dsh-plugin-git-history-commit-parents-retry {\n  flex: 0 1 auto;\n  min-width: 0;\n  max-width: 100%;\n  margin: 0;\n  padding: 0;\n  font: inherit;\n  color: var(--dsw-alias-brand-primary);\n  text-align: left;\n  text-decoration: underline;\n  text-underline-offset: 2px;\n  overflow-wrap: anywhere;\n  background: transparent;\n  border: 0;\n  border-radius: 3px;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-commit-parent:hover:not(:disabled),\n.dsh-plugin-git-history-commit-parents-retry:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  text-decoration-thickness: 2px;\n}\n.dsh-plugin-git-history-commit-parent:disabled {\n  opacity: 0.6;\n  cursor: progress;\n}\n.dsh-plugin-git-history-commit-parents-status {\n  display: block;\n  margin-top: 2px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-mono {\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Consolas,\n    monospace;\n  font-size: 11px;\n}\n.dsh-plugin-git-history-empty {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 28px 20px;\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 10px;\n}\n.dsh-plugin-git-history-more {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  padding: 4px 0 8px;\n}\n.dsh-plugin-git-history-more-error {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-state-error-primary);\n}\n.dsh-plugin-git-history-more-status {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-list-note {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  text-align: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-plugin-git-history-card {\n  box-sizing: border-box;\n  width: 100%;\n  min-width: 0;\n  padding: 0 16px;\n  border: 0.5px solid var(--dsw-alias-settings-card-stroke, rgba(128, 128, 128, 0.32));\n  border-radius: var(--dsw-radius-xl, 14px);\n  background: var(--dsw-alias-settings-card-fill, transparent);\n  overflow: hidden;\n}\n.dsh-plugin-git-history-card-head {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  width: calc(100% + 32px);\n  margin: 0 -16px;\n  padding: 16px;\n  border: 0;\n  background: none;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.dsh-plugin-git-history-card-head:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.08));\n}\n.dsh-plugin-git-history-card-head:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4a7dff));\n  outline-offset: -2px;\n}\n.dsh-plugin-git-history-card-title {\n  flex: 1;\n  min-width: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 500;\n}\n.dsh-plugin-git-history-card-chevron {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-tertiary, #6b7280);\n}\n.dsh-plugin-git-history-card-body {\n  display: flex;\n  flex-direction: column;\n  margin: 0 -16px;\n  padding: 0 16px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-git-history-card-body[hidden] {\n  display: none;\n}\n.dsh-plugin-git-history-settings {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  min-width: 0;\n  font-size: 14px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary, #111417);\n}\n.dsh-plugin-git-history-settings-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n  padding: 16px 0;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-git-history-settings > .dsh-plugin-git-history-settings-row:first-child {\n  border-top: 0;\n}\n.dsh-plugin-git-history-settings-row-text {\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n}\n.dsh-plugin-git-history-settings-row-text .dsh-plugin-git-history-settings-error {\n  margin-top: 4px;\n}\n.dsh-plugin-git-history-settings-label {\n  font-size: 14px;\n  line-height: 20px;\n}\n.dsh-plugin-git-history-settings-hint {\n  margin-top: 4px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-input {\n  box-sizing: border-box;\n  flex: none;\n  width: 112px;\n  height: 32px;\n  padding: 0 10px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary, #111417);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n  border-radius: 6px;\n}\n.dsh-plugin-git-history-input:disabled {\n  opacity: 0.55;\n}\n.dsh-plugin-git-history-settings-control {\n  display: flex;\n  flex: none;\n  align-items: center;\n  gap: 8px;\n}\n.dsh-plugin-git-history-settings-confirm {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 16px;\n  height: 16px;\n  color: var(--dsw-alias-state-success-primary);\n}\n.dsh-plugin-git-history-settings-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 10px;\n  padding: 16px 0;\n  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));\n}\n.dsh-plugin-git-history-settings-error {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-error-primary, #e5484d);\n}\n.dsh-plugin-git-history-settings-note {\n  margin: 0;\n  padding: 16px 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-settings-load-error {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 16px 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary, #4b5563);\n}\n.dsh-plugin-git-history-settings-load-error p {\n  margin: 0;\n}\n",
      },
    },
  }),
});
