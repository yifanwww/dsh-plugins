/**
 * Browser half of dsh-plugin-github.
 *
 * The Host serves this file to the Web/Desktop page, where it registers one
 * module under the package name. The GitHub tab in the left sidebar and its
 * main panel live here. All GitHub access happens in the Host half; this file
 * only reads and saves settings through the plugin's authenticated routes.
 *
 * Only baseline module-table entries are required: React and this plugin's
 * own code. Everything else, including the small markdown sanitizer, is local.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-github',
  factory(require) {
    const React = require('react');
    const { useCallback, useEffect, useMemo, useRef, useState } = React;
    const h = React.createElement;

    const NS = 'dsh-plugin-github';
    const PANEL_ID = 'github';
    // Document-relative on purpose: DSH serves the page with `<base href="./">`,
    // so these follow a deployment mounted under a path prefix.
    const ROUTES = Object.freeze({
      state: 'api/dsh-plugin-github/state',
      settings: 'api/dsh-plugin-github/settings',
      items: 'api/dsh-plugin-github/items',
      detail: 'api/dsh-plugin-github/detail',
    });
    const C = (name) => `dsh-plugin-github-${name}`;
    const BLOCKED_TAGS = new Set([
      'script',
      'style',
      'iframe',
      'frame',
      'frameset',
      'object',
      'embed',
      'form',
      'input',
      'button',
      'textarea',
      'select',
      'option',
      'link',
      'meta',
      'base',
      'svg',
      'math',
      'video',
      'audio',
      'source',
      'track',
      'canvas',
      'template',
      'noscript',
    ]);
    const ALLOWED_ATTRIBUTES = new Set([
      'href',
      'src',
      'alt',
      'title',
      'colspan',
      'rowspan',
      'start',
      'align',
      'lang',
      'dir',
      'width',
      'height',
    ]);
    // GitHub mark from GitHub Octicons (MIT); see THIRD_PARTY_NOTICES.md.
    const GITHUB_MARK_PATH =
      'M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656';

    const en = {
      panel: 'GitHub',
      title: 'GitHub',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      settings: 'Settings',
      retry: 'Retry',
      loadingSettings: 'Loading GitHub settings…',
      setupTitle: 'Connect GitHub',
      setupIntro: 'Read issues and pull requests from selected repositories. This view is read-only for now.',
      tokenField: 'Fine-grained token',
      tokenOptional: 'Use a different token',
      tokenPlaceholder: 'github_pat_…',
      tokenStored: 'A token is stored in DSH.',
      tokenFromGh: 'Using the token from the signed-in GitHub CLI (gh).',
      tokenFromEnv: 'The host environment provides a token:',
      tokenMissing: 'No token is configured.',
      tokenStoreUnavailable:
        'DSH’s credential store is unavailable, so a token can only come from GITHUB_TOKEN or GH_TOKEN in the host environment.',
      tokenHelp:
        'Use a fine-grained token with repository access to these repositories and Read-only access to Issues and Pull requests. GitHub adds Metadata access automatically.',
      createToken: 'Create a fine-grained token',
      repositoriesField: 'Repositories',
      repositoriesPlaceholder: 'octocat/hello-world',
      repositoriesHelp: 'One per line or comma-separated. GitHub URLs also work.',
      save: 'Save',
      saving: 'Saving…',
      cancel: 'Cancel',
      removeToken: 'Remove stored token',
      needRepositories: 'Add at least one repository.',
      needToken: 'Add a token.',
      scopeGroupLabel: 'Scope',
      scopeAll: 'All',
      scopeNeeds: 'Needs me',
      scopeNeedsHint: 'Assigned to you or awaiting your review',
      filterType: 'Item type',
      kindAll: 'All types',
      kindIssue: 'Issues',
      kindPull: 'Pull requests',
      filterState: 'State',
      stateOpen: 'Open',
      stateClosed: 'Closed',
      stateMerged: 'Merged',
      stateAll: 'Open and closed',
      filterSearch: 'Filter items',
      searchPlaceholder: 'Filter by title, number, or author',
      listLabel: 'Issues and pull requests',
      loadingItems: 'Loading issues and pull requests…',
      loadingDetail: 'Loading the item…',
      refreshed: 'Refreshed',
      staleResults: 'Showing the previous results.',
      emptyAllTitle: 'No items to show',
      emptyAll: 'No issues or pull requests match these filters.',
      emptyNeedsTitle: 'Nothing needs you',
      emptyNeeds: 'No assigned items or review requests match these filters.',
      emptyViewer: 'GitHub did not report the signed-in user, so "Needs me" cannot be checked.',
      selectItem: 'Select an issue or pull request to read it.',
      openOnGitHub: 'Open on GitHub',
      back: 'Back to the list',
      noDescription: 'No description.',
      comments: 'Comments',
      noComments: 'No comments.',
      commentsUnavailable: 'Comments could not be loaded.',
      commentsTruncated: 'Showing the first 100 comments. Open the item on GitHub for the full thread.',
      truncated: 'Showing at most the 100 most recently updated issues and pull requests from each repository.',
      updated: 'Updated',
      labels: 'Labels',
      assignees: 'Assignees',
      files: 'files',
      draft: 'Draft',
      reviewRequested: 'Review requested',
      assigned: 'Assigned',
      untitled: 'Untitled',
      'error.token-missing': 'Add a GitHub token in Settings.',
      'error.repositories-missing': 'Add at least one repository in Settings.',
      'error.token-unauthenticated': 'GitHub rejected the token. Check that it is valid and not expired.',
      'error.forbidden':
        'The token cannot access this repository. It needs Read-only access to Issues and Pull requests.',
      'error.not-found':
        'GitHub could not find that repository or item with this token. Check the name and the token’s repository access.',
      'error.rate-limited': 'GitHub’s API rate limit was reached. Try again later.',
      rateLimitedUntil: 'The limit resets at',
      'error.network': 'Could not reach GitHub. Check the network connection.',
      'error.timeout': 'GitHub took too long to answer. Try again.',
      'error.github-error': 'GitHub returned an error.',
      'error.cancelled': 'The request was cancelled.',
      'error.invalid-request': 'The request was not valid.',
      'error.invalid-settings': 'The settings request was not valid.',
      'error.invalid-repositories': 'These repositories are not valid:',
      'error.invalid-token': 'The token is empty or contains characters that cannot be used.',
      'error.invalid-repo': 'That repository is not configured.',
      'error.invalid-number': 'That item number is not valid.',
      'error.invalid-state': 'That state filter is not valid.',
      'error.too-many-repositories': 'At most 20 repositories are supported here.',
      'error.credentials-unavailable':
        'DSH’s credential store is unavailable. Set GITHUB_TOKEN or GH_TOKEN in the host environment instead.',
      'error.credentials-error': 'Could not read or write the DSH credential store.',
      'error.storage-error': 'Could not read or write the plugin’s settings file.',
      'error.internal': 'Unexpected plugin error.',
    };

    const zh = {
      panel: 'GitHub',
      title: 'GitHub',
      refresh: '刷新',
      refreshing: '刷新中…',
      settings: '设置',
      retry: '重试',
      loadingSettings: '正在加载 GitHub 设置…',
      setupTitle: '连接 GitHub',
      setupIntro: '查看所选仓库中的 Issue 和 Pull request。目前为只读视图。',
      tokenField: '细粒度令牌',
      tokenOptional: '使用其他令牌',
      tokenPlaceholder: 'github_pat_…',
      tokenStored: '令牌已保存在 DSH 中。',
      tokenFromGh: '正在使用已登录的 GitHub CLI（gh）提供的令牌。',
      tokenFromEnv: '主机环境变量提供了令牌：',
      tokenMissing: '尚未配置令牌。',
      tokenStoreUnavailable: 'DSH 的凭据存储不可用，只能使用主机环境中的 GITHUB_TOKEN 或 GH_TOKEN。',
      tokenHelp:
        '使用一个可访问这些仓库、并拥有 Issue 和 Pull request 只读权限的细粒度令牌。GitHub 会自动附带 Metadata 权限。',
      createToken: '创建细粒度令牌',
      repositoriesField: '仓库',
      repositoriesPlaceholder: 'octocat/hello-world',
      repositoriesHelp: '每行一个或用逗号分隔，也可以填写 GitHub 地址。',
      save: '保存',
      saving: '保存中…',
      cancel: '取消',
      removeToken: '移除已保存的令牌',
      needRepositories: '至少添加一个仓库。',
      needToken: '请填写令牌。',
      scopeGroupLabel: '范围',
      scopeAll: '全部',
      scopeNeeds: '需要我处理',
      scopeNeedsHint: '分配给你或正在等待你评审',
      filterType: '条目类型',
      kindAll: '全部类型',
      kindIssue: 'Issue',
      kindPull: 'Pull request',
      filterState: '状态',
      stateOpen: '开启',
      stateClosed: '已关闭',
      stateMerged: '已合并',
      stateAll: '开启和已关闭',
      filterSearch: '筛选条目',
      searchPlaceholder: '按标题、编号或作者筛选',
      listLabel: 'Issue 和 Pull request',
      loadingItems: '正在加载 Issue 和 Pull request…',
      loadingDetail: '正在加载条目…',
      refreshed: '已刷新',
      staleResults: '正在显示上一次的结果。',
      emptyAllTitle: '没有可显示的条目',
      emptyAll: '没有符合筛选条件的 Issue 或 Pull request。',
      emptyNeedsTitle: '没有需要你处理的条目',
      emptyNeeds: '没有符合筛选条件的指派条目或评审请求。',
      emptyViewer: 'GitHub 没有返回当前登录用户，无法判断“需要我处理”。',
      selectItem: '选择一条 Issue 或 Pull request 来阅读。',
      openOnGitHub: '在 GitHub 上打开',
      back: '返回列表',
      noDescription: '没有描述。',
      comments: '评论',
      noComments: '暂无评论。',
      commentsUnavailable: '无法加载评论。',
      commentsTruncated: '仅显示前 100 条评论。请到 GitHub 查看完整讨论。',
      truncated: '每个仓库最多显示最近更新的 100 条 Issue 和 Pull request。',
      updated: '更新于',
      labels: '标签',
      assignees: '负责人',
      files: '个文件',
      draft: '草稿',
      reviewRequested: '等待评审',
      assigned: '已分配',
      untitled: '无标题',
      'error.token-missing': '请在设置中添加 GitHub 令牌。',
      'error.repositories-missing': '请在设置中至少添加一个仓库。',
      'error.token-unauthenticated': 'GitHub 拒绝了这个令牌。请检查令牌是否有效、是否已过期。',
      'error.forbidden': '该令牌无法访问这个仓库。它需要 Issue 和 Pull request 的只读权限。',
      'error.not-found': '使用该令牌找不到这个仓库或条目。请检查名称和令牌的仓库访问范围。',
      'error.rate-limited': '已达到 GitHub API 速率限制，请稍后再试。',
      rateLimitedUntil: '限制重置时间：',
      'error.network': '无法连接 GitHub，请检查网络。',
      'error.timeout': 'GitHub 响应超时，请重试。',
      'error.github-error': 'GitHub 返回了错误。',
      'error.cancelled': '请求已取消。',
      'error.invalid-request': '请求无效。',
      'error.invalid-settings': '设置请求无效。',
      'error.invalid-repositories': '以下仓库无效：',
      'error.invalid-token': '令牌为空，或包含无法使用的字符。',
      'error.invalid-repo': '该仓库未配置。',
      'error.invalid-number': '条目编号无效。',
      'error.invalid-state': '状态筛选值无效。',
      'error.too-many-repositories': '这里最多支持 20 个仓库。',
      'error.credentials-unavailable': 'DSH 的凭据存储不可用。请在主机环境变量中设置 GITHUB_TOKEN 或 GH_TOKEN。',
      'error.credentials-error': '无法读取或写入 DSH 的凭据存储。',
      'error.storage-error': '无法读取或写入插件的设置文件。',
      'error.internal': '插件发生了意外错误。',
    };

    const STYLES = `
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

    function hasOwn(object, key) {
      return Object.prototype.hasOwnProperty.call(object, key);
    }

    function describeError(error, t) {
      const code = typeof error?.code === 'string' ? error.code : '';
      const key = `error.${code}`;
      if (code !== '' && hasOwn(en, key)) {
        if (code === 'invalid-repositories' && Array.isArray(error.invalid) && error.invalid.length > 0) {
          return `${t(key)} ${error.invalid.join(', ')}`;
        }
        if (code === 'rate-limited' && formatDateTime(error.resetAt) !== '') {
          return `${t(key)} ${t('rateLimitedUntil')} ${formatDateTime(error.resetAt)}`;
        }
        return t(key);
      }
      if (typeof error?.message === 'string' && error.message.trim() !== '') return error.message;
      return t('error.internal');
    }

    function errorNotice(error, tone = 'error') {
      return {
        tone,
        code: error?.code,
        message: error?.message,
        invalid: error?.invalid,
        status: error?.status,
        resetAt: error?.resetAt,
      };
    }

    function normalizeState(body) {
      const token = body?.token !== null && typeof body?.token === 'object' ? body.token : {};
      return {
        configured: body?.configured === true,
        repositories: Array.isArray(body?.repositories)
          ? body.repositories.filter((repository) => typeof repository === 'string')
          : [],
        token: {
          configured: token.configured === true,
          source: typeof token.source === 'string' ? token.source : null,
          canStore: token.canStore === true,
        },
      };
    }

    const TIMEOUT_AVAILABLE = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function';

    async function apiRequest(path, init) {
      let response;
      try {
        response = await fetch(path, {
          cache: 'no-store',
          ...(TIMEOUT_AVAILABLE ? { signal: AbortSignal.timeout(300000) } : {}),
          ...init,
          headers: {
            accept: 'application/json',
            ...(init?.body === undefined ? {} : { 'content-type': 'application/json' }),
            ...(init?.headers ?? {}),
          },
        });
      } catch (error) {
        const wrapped = new Error(String(error?.message ?? error));
        wrapped.code = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timeout' : 'network';
        throw wrapped;
      }

      let body;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      if (body === null || body.ok !== true) {
        const info = body !== null && body.error !== null && typeof body.error === 'object' ? body.error : {};
        const error = new Error(
          typeof info.message === 'string' && info.message !== '' ? info.message : `HTTP ${response.status}`,
        );
        if (typeof info.code === 'string') error.code = info.code;
        if (Array.isArray(info.invalid)) error.invalid = info.invalid;
        if (info.status !== undefined) error.status = info.status;
        if (info.resetAt !== undefined) error.resetAt = info.resetAt;
        throw error;
      }
      return body;
    }

    function parseDate(value) {
      if (typeof value !== 'string' || value === '') return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    function formatShortDate(value) {
      const date = parseDate(value);
      if (date === null) return '';
      const sameYear = date.getFullYear() === new Date().getFullYear();
      return new Intl.DateTimeFormat(
        undefined,
        sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' },
      ).format(date);
    }

    function formatDateTime(value) {
      const date = parseDate(value);
      if (date === null) return '';
      return new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    }

    function sanitizeGitHubHtml(html, baseUrl = 'https://github.com') {
      if (typeof html !== 'string' || html.trim() === '') return '';
      if (typeof window.DOMParser !== 'function') return '';
      const parsed = new window.DOMParser().parseFromString(html, 'text/html');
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
            if (name === 'href' || name === 'src') {
              let url;
              try {
                url = new URL(attribute.value.trim(), baseUrl);
              } catch {
                child.removeAttribute(attribute.name);
                continue;
              }
              if (url.protocol !== 'https:' && url.protocol !== 'http:') {
                child.removeAttribute(attribute.name);
                continue;
              }
              child.setAttribute(attribute.name, url.href);
            }
          }
          if (tag === 'a' && child.hasAttribute('href')) {
            child.setAttribute('target', '_blank');
            child.setAttribute('rel', 'noopener noreferrer');
          }
          clean(child);
        }
      };
      clean(parsed.body);
      return parsed.body.innerHTML;
    }

    function useNarrowLayout() {
      const query = '(max-width: 900px)';
      const read = () =>
        typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
      const [narrow, setNarrow] = useState(read);
      useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
        const media = window.matchMedia(query);
        const update = () => setNarrow(media.matches);
        if (typeof media.addEventListener === 'function') media.addEventListener('change', update);
        else if (typeof media.addListener === 'function') media.addListener(update);
        update();
        return () => {
          if (typeof media.removeEventListener === 'function') media.removeEventListener('change', update);
          else if (typeof media.removeListener === 'function') media.removeListener(update);
        };
      }, []);
      return narrow;
    }

    function KindIcon({ kind, size = 14 }) {
      const edge = typeof size === 'number' ? size : 14;
      if (kind === 'pull') {
        return h(
          'svg',
          {
            width: edge,
            height: edge,
            viewBox: '0 0 16 16',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 1.5,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            'aria-hidden': 'true',
          },
          h('circle', { cx: 4, cy: 3.2, r: 1.6, fill: 'currentColor', stroke: 'none' }),
          h('circle', { cx: 4, cy: 12.8, r: 1.6, fill: 'currentColor', stroke: 'none' }),
          h('circle', { cx: 12, cy: 3.2, r: 1.6, fill: 'currentColor', stroke: 'none' }),
          h('path', { d: 'M4 4.8v6.4' }),
          h('path', { d: 'M4 9.2h2a6 6 0 0 0 6-6' }),
        );
      }
      return h(
        'svg',
        {
          width: edge,
          height: edge,
          viewBox: '0 0 16 16',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          'aria-hidden': 'true',
        },
        h('circle', { cx: 8, cy: 8, r: 6 }),
        h('circle', { cx: 8, cy: 8, r: 1.5, fill: 'currentColor', stroke: 'none' }),
      );
    }

    function GitHubPanelIcon({ size }) {
      const edge = typeof size === 'number' ? size : 16;
      return h(
        'svg',
        {
          width: edge,
          height: edge,
          viewBox: '0 0 16 16',
          fill: 'currentColor',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('path', { d: GITHUB_MARK_PATH }),
      );
    }

    function PageHeader({ t, actions }) {
      return h(
        'header',
        { className: C('header') },
        h('h1', { className: C('title') }, t('title')),
        Array.isArray(actions) && actions.length > 0 ? h('div', { className: C('header-actions') }, actions) : null,
      );
    }

    function Notices({ t, notices }) {
      if (!Array.isArray(notices) || notices.length === 0) return null;
      return h(
        'div',
        { className: C('notices') },
        notices.map((notice, index) => {
          const { tone, repo, ...error } = notice;
          return h(
            'div',
            {
              key: index,
              className: `${C('notice')} ${C('notice-' + (tone === 'warn' ? 'warn' : 'error'))}`,
            },
            repo ? h('span', { className: C('notice-repo') }, `${repo} — `) : null,
            describeError(error, t),
          );
        }),
      );
    }

    function StateBadge({ state, t }) {
      const label = state === 'merged' ? t('stateMerged') : state === 'closed' ? t('stateClosed') : t('stateOpen');
      return h(
        'span',
        { className: C('state-badge'), 'data-state': state },
        h('span', { className: C('state-dot'), 'aria-hidden': 'true' }),
        label,
      );
    }

    function RichText({ html, text, baseUrl }) {
      const clean = useMemo(() => sanitizeGitHubHtml(html, baseUrl), [html, baseUrl]);
      if (clean !== '') {
        return h('div', {
          className: C('markdown'),
          dangerouslySetInnerHTML: { __html: clean },
        });
      }
      if (typeof text === 'string' && text.trim() !== '') {
        return h('pre', { className: C('plain') }, text);
      }
      return null;
    }

    function SettingsForm({ t, state, onSave, onCancel, onClearToken }) {
      const [repositoriesText, setRepositoriesText] = useState(() => (state.repositories ?? []).join('\n'));
      const [token, setToken] = useState('');
      const [busy, setBusy] = useState(null);
      const [error, setError] = useState(null);
      const tokenConfigured = state.token.configured === true;
      const canStore = state.token.canStore === true;
      const source = typeof state.token.source === 'string' ? state.token.source : null;
      const sourceKey =
        source === 'stored'
          ? 'tokenStored'
          : source === 'gh'
            ? 'tokenFromGh'
            : source !== null
              ? 'tokenFromEnv'
              : 'tokenMissing';
      const sourceCode = source !== null && source !== 'stored' && source !== 'gh' ? source : null;
      const cannotSave = busy !== null || (!tokenConfigured && !canStore);

      const submit = async (event) => {
        event.preventDefault();
        if (busy !== null) return;
        if (repositoriesText.trim() === '') {
          setError(t('needRepositories'));
          return;
        }
        if (!tokenConfigured && !canStore) {
          setError(t('error.credentials-unavailable'));
          return;
        }
        const trimmedToken = token.trim();
        if (!tokenConfigured && trimmedToken === '') {
          setError(t('needToken'));
          return;
        }
        if (trimmedToken !== '' && !canStore) {
          setError(t('error.credentials-unavailable'));
          return;
        }
        setBusy('save');
        setError(null);
        try {
          await onSave({
            repositories: repositoriesText,
            ...(trimmedToken !== '' ? { token: trimmedToken } : {}),
          });
          setToken('');
        } catch (failure) {
          setError(describeError(failure, t));
        } finally {
          setBusy(null);
        }
      };

      const remove = async () => {
        if (busy !== null || typeof onClearToken !== 'function') return;
        setBusy('clear');
        setError(null);
        try {
          await onClearToken();
          setToken('');
        } catch (failure) {
          setError(describeError(failure, t));
        } finally {
          setBusy(null);
        }
      };

      return h(
        'form',
        {
          className: C('setup'),
          onSubmit: submit,
          'aria-busy': busy !== null ? 'true' : undefined,
        },
        h('h2', { className: C('setup-title') }, t('setupTitle')),
        h('p', { className: C('setup-intro') }, t('setupIntro')),
        h(
          'div',
          { className: C('token-status') },
          h('span', null, t(sourceKey)),
          sourceCode !== null ? h('code', { className: C('code') }, sourceCode) : null,
          !canStore ? h('span', null, t('tokenStoreUnavailable')) : null,
        ),
        h(
          'div',
          { className: C('field') },
          h(
            'label',
            { className: C('field-label'), htmlFor: 'dsh-plugin-github-token' },
            tokenConfigured ? t('tokenOptional') : t('tokenField'),
          ),
          h('input', {
            id: 'dsh-plugin-github-token',
            className: C('input'),
            type: 'password',
            name: 'token',
            value: token,
            placeholder: t('tokenPlaceholder'),
            autoComplete: 'off',
            spellCheck: false,
            disabled: busy !== null || !canStore,
            onChange: (event) => setToken(event.target.value),
          }),
          h(
            'p',
            { className: C('hint') },
            t('tokenHelp'),
            ' ',
            h(
              'a',
              {
                className: C('link'),
                href: 'https://github.com/settings/personal-access-tokens/new',
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              t('createToken'),
            ),
          ),
        ),
        h(
          'div',
          { className: C('field') },
          h(
            'label',
            { className: C('field-label'), htmlFor: 'dsh-plugin-github-repositories' },
            t('repositoriesField'),
          ),
          h('textarea', {
            id: 'dsh-plugin-github-repositories',
            className: C('textarea'),
            name: 'repositories',
            rows: 4,
            value: repositoriesText,
            placeholder: t('repositoriesPlaceholder'),
            spellCheck: false,
            disabled: busy !== null,
            onChange: (event) => setRepositoriesText(event.target.value),
          }),
          h('p', { className: C('hint') }, t('repositoriesHelp')),
        ),
        error !== null ? h('p', { className: C('form-error'), role: 'alert' }, error) : null,
        h(
          'div',
          { className: C('form-actions') },
          h(
            'button',
            { type: 'submit', className: `${C('button')} ${C('button-primary')}`, disabled: cannotSave },
            busy === 'save' ? t('saving') : t('save'),
          ),
          onCancel
            ? h(
                'button',
                { type: 'button', className: C('button'), disabled: busy !== null, onClick: onCancel },
                t('cancel'),
              )
            : null,
          source === 'stored' && typeof onClearToken === 'function'
            ? h(
                'button',
                {
                  type: 'button',
                  className: `${C('button')} ${C('button-quiet')}`,
                  disabled: busy !== null,
                  onClick: remove,
                },
                t('removeToken'),
              )
            : null,
        ),
      );
    }

    function ItemRow({ t, item, selected, onSelect }) {
      const badges = [];
      if (item.draft) badges.push(h('span', { key: 'draft', className: C('pill') }, t('draft')));
      if (item.state === 'closed' || item.state === 'merged') {
        badges.push(h('span', { key: 'state' }, h(StateBadge, { state: item.state, t })));
      }
      const reasons = Array.isArray(item.needsMe) ? item.needsMe : [];
      if (reasons.includes('review'))
        badges.push(h('span', { key: 'review', className: C('pill') }, t('reviewRequested')));
      if (reasons.includes('assigned'))
        badges.push(h('span', { key: 'assigned', className: C('pill') }, t('assigned')));
      const meta = [`${item.repo}#${item.number}`, `@${item.author}`, formatShortDate(item.updatedAt)]
        .filter((part) => part !== '')
        .join(' · ');
      return h(
        'li',
        null,
        h(
          'button',
          {
            type: 'button',
            className: C('row'),
            'aria-current': selected ? 'true' : undefined,
            onClick: (event) => onSelect(item, event.currentTarget),
          },
          h('span', { className: C('row-icon'), 'aria-hidden': 'true' }, h(KindIcon, { kind: item.kind })),
          h(
            'span',
            { className: C('row-main') },
            h('span', { className: C('row-title') }, item.title || t('untitled')),
            h('span', { className: C('row-meta'), title: formatDateTime(item.updatedAt) }, meta),
            badges.length > 0 ? h('span', { className: C('row-badges') }, badges) : null,
          ),
        ),
      );
    }

    function DetailPane({ t, selected, detail, onBack, onRetry, headingRef }) {
      if (selected === null) {
        return h('div', { className: C('empty') }, h('p', { className: C('empty-text') }, t('selectItem')));
      }

      const back = h(
        'button',
        {
          type: 'button',
          className: `${C('icon-button')} ${C('back')}`,
          'aria-label': t('back'),
          title: t('back'),
          onClick: onBack,
        },
        '←',
      );
      const fallbackTitle = selected.title || t('untitled');
      const fallbackLink =
        typeof selected.url === 'string' && selected.url !== ''
          ? h(
              'a',
              { className: C('link'), href: selected.url, target: '_blank', rel: 'noopener noreferrer' },
              t('openOnGitHub'),
            )
          : null;

      if (detail === null || detail.status === 'loading') {
        return h(
          'div',
          { className: C('detail') },
          h(
            'div',
            { className: C('detail-top') },
            back,
            h(
              'div',
              { className: C('detail-heading') },
              h('h2', { ref: headingRef, tabIndex: -1, className: C('detail-title') }, fallbackTitle),
              h('p', { className: C('muted'), role: 'status' }, t('loadingDetail')),
            ),
            fallbackLink ? h('div', { className: C('detail-actions') }, fallbackLink) : null,
          ),
        );
      }

      if (detail.status === 'error') {
        return h(
          'div',
          { className: C('detail') },
          h(
            'div',
            { className: C('detail-top') },
            back,
            h(
              'div',
              { className: C('detail-heading') },
              h('h2', { ref: headingRef, tabIndex: -1, className: C('detail-title') }, fallbackTitle),
            ),
            fallbackLink ? h('div', { className: C('detail-actions') }, fallbackLink) : null,
          ),
          h(Notices, { t, notices: [errorNotice(detail.error)] }),
          h(
            'div',
            { className: C('form-actions') },
            h('button', { type: 'button', className: C('button'), onClick: onRetry }, t('retry')),
          ),
        );
      }

      const data = detail.data ?? {};
      const issue = data.issue ?? {};
      const pull = data.pull ?? null;
      const comments = Array.isArray(data.comments) ? data.comments : [];
      const commentsTotal = Number.isFinite(data.commentsTotal) ? data.commentsTotal : comments.length;
      const warnings = Array.isArray(data.warnings)
        ? data.warnings.map((warning) => ({ ...warning, tone: 'warn' }))
        : [];
      const title = issue.title || fallbackTitle;
      const url = issue.url || selected.url;
      const link =
        typeof url === 'string' && url !== ''
          ? h('a', { className: C('link'), href: url, target: '_blank', rel: 'noopener noreferrer' }, t('openOnGitHub'))
          : null;
      const labels = Array.isArray(issue.labels) ? issue.labels : [];
      const assignees = Array.isArray(issue.assignees) ? issue.assignees : [];
      const hasBody =
        (typeof issue.bodyHtml === 'string' && issue.bodyHtml.trim() !== '') ||
        (typeof issue.body === 'string' && issue.body.trim() !== '');

      const metaItems = [
        h(StateBadge, { key: 'state', state: issue.state ?? selected.state ?? 'open', t }),
        issue.draft ? h('span', { key: 'draft', className: C('pill') }, t('draft')) : null,
        h('span', { key: 'number' }, `${issue.repo ?? selected.repo}#${issue.number ?? selected.number}`),
        h('span', { key: 'author' }, `@${issue.author ?? 'ghost'}`),
        issue.updatedAt ? h('span', { key: 'updated' }, `${t('updated')} ${formatDateTime(issue.updatedAt)}`) : null,
      ].filter(Boolean);

      const facts = [];
      if (labels.length > 0) {
        facts.push(
          h(
            'div',
            { key: 'labels', className: C('fact') },
            h('span', { className: C('fact-label') }, t('labels')),
            h(
              'div',
              { className: C('pills') },
              labels.map((label, index) =>
                h('span', { key: `${label.name ?? 'label'}-${index}`, className: C('pill') }, label.name ?? ''),
              ),
            ),
          ),
        );
      }
      if (assignees.length > 0) {
        facts.push(
          h(
            'div',
            { key: 'assignees', className: C('fact') },
            h('span', { className: C('fact-label') }, t('assignees')),
            h(
              'div',
              { className: C('pills') },
              assignees.map((login, index) =>
                h('span', { key: `${login}-${index}`, className: C('pill') }, `@${login}`),
              ),
            ),
          ),
        );
      }

      const pullFacts = [];
      if (pull !== null) {
        if (pull.headRef && pull.baseRef) {
          pullFacts.push(h('code', { key: 'branches', className: C('code') }, `${pull.headRef} → ${pull.baseRef}`));
        }
        if (pull.changedFiles !== null && pull.changedFiles !== undefined) {
          pullFacts.push(h('span', { key: 'files' }, `${pull.changedFiles} ${t('files')}`));
        }
        if (pull.additions !== null || pull.deletions !== null) {
          pullFacts.push(h('span', { key: 'lines' }, `+${pull.additions ?? 0} −${pull.deletions ?? 0}`));
        }
      }

      return h(
        'article',
        { className: C('detail') },
        h(
          'div',
          { className: C('detail-top') },
          back,
          h(
            'div',
            { className: C('detail-heading') },
            h('h2', { ref: headingRef, tabIndex: -1, className: C('detail-title') }, title),
            h('div', { className: C('detail-meta') }, metaItems),
          ),
          link ? h('div', { className: C('detail-actions') }, link) : null,
        ),
        warnings.length > 0 ? h(Notices, { t, notices: warnings }) : null,
        facts.length > 0 ? h('div', { className: C('facts') }, facts) : null,
        pullFacts.length > 0 ? h('div', { className: C('pull-facts') }, pullFacts) : null,
        hasBody
          ? h(RichText, { html: issue.bodyHtml, text: issue.body, baseUrl: url || 'https://github.com' })
          : h('p', { className: C('muted') }, t('noDescription')),
        h(
          'section',
          { className: C('detail-section') },
          h(
            'h3',
            { className: C('detail-section-title') },
            `${t('comments')}${commentsTotal > 0 ? ` (${commentsTotal})` : ''}`,
          ),
          data.commentsLoaded === false
            ? h('p', { className: C('muted') }, t('commentsUnavailable'))
            : comments.length === 0
              ? h('p', { className: C('muted') }, t('noComments'))
              : comments.map((comment, index) =>
                  h(
                    'div',
                    { key: comment.id ?? index, className: C('comment') },
                    h(
                      'div',
                      { className: C('comment-head') },
                      h('span', { className: C('comment-author') }, `@${comment.author ?? 'ghost'}`),
                      comment.createdAt ? h('span', null, formatDateTime(comment.createdAt)) : null,
                    ),
                    h(RichText, {
                      html: comment.bodyHtml,
                      text: comment.body,
                      baseUrl: comment.url || url || 'https://github.com',
                    }),
                  ),
                ),
          data.commentsLoaded !== false && data.commentsTruncated === true
            ? h('p', { className: C('muted') }, t('commentsTruncated'))
            : null,
        ),
      );
    }

    function GitHubPanel({ t }) {
      const tr = typeof t === 'function' ? t : (key) => en[key] ?? key;
      const [phase, setPhase] = useState('loading');
      const [state, setState] = useState(null);
      const [stateError, setStateError] = useState(null);
      const [showSettings, setShowSettings] = useState(false);
      const [list, setList] = useState(null);
      const [listLoading, setListLoading] = useState(false);
      const [listError, setListError] = useState(null);
      const [listState, setListState] = useState('open');
      const [scope, setScope] = useState('all');
      const [kind, setKind] = useState('all');
      const [search, setSearch] = useState('');
      const [selected, setSelected] = useState(null);
      const [detail, setDetail] = useState(null);
      const [refreshTick, setRefreshTick] = useState(0);
      const stateRequest = useRef(0);
      const listRequest = useRef(0);
      const detailRequest = useRef(0);
      const detailPane = useRef(null);
      const detailHeading = useRef(null);
      const returnFocusTo = useRef(null);
      const restoreFocus = useRef(false);
      const narrow = useNarrowLayout();
      const configured = state?.configured === true;

      const applyState = useCallback((body) => {
        const next = normalizeState(body);
        setState(next);
        setStateError(null);
        setPhase('ready');
        setShowSettings(next.configured !== true);
      }, []);

      const loadState = useCallback(async () => {
        const id = ++stateRequest.current;
        setPhase('loading');
        setStateError(null);
        try {
          const body = await apiRequest(ROUTES.state);
          if (id !== stateRequest.current) return;
          applyState(body);
        } catch (error) {
          if (id !== stateRequest.current) return;
          setStateError(error);
          setPhase('error');
        }
      }, [applyState]);

      useEffect(() => {
        loadState();
      }, [loadState]);

      const loadList = useCallback(async () => {
        const id = ++listRequest.current;
        setListLoading(true);
        setListError(null);
        try {
          const body = await apiRequest(`${ROUTES.items}?state=${encodeURIComponent(listState)}`);
          if (id !== listRequest.current) return;
          setList({
            items: Array.isArray(body.items) ? body.items : [],
            viewer: typeof body.viewer === 'string' ? body.viewer : null,
            errors: Array.isArray(body.errors) ? body.errors : [],
            warnings: Array.isArray(body.warnings) ? body.warnings : [],
            truncated: body.truncated === true,
            fetchedAt: typeof body.fetchedAt === 'string' ? body.fetchedAt : null,
          });
        } catch (error) {
          if (id !== listRequest.current) return;
          setListError(error);
        } finally {
          if (id === listRequest.current) setListLoading(false);
        }
      }, [listState]);

      useEffect(() => {
        if (phase !== 'ready' || !configured || showSettings) return;
        loadList();
      }, [phase, configured, showSettings, listState, refreshTick, loadList]);

      useEffect(() => {
        if (selected === null) {
          detailRequest.current += 1;
          setDetail(null);
          return undefined;
        }
        const id = ++detailRequest.current;
        setDetail({ status: 'loading', data: null, error: null });
        let active = true;
        apiRequest(
          `${ROUTES.detail}?repo=${encodeURIComponent(selected.repo)}&number=${encodeURIComponent(selected.number)}`,
        )
          .then((body) => {
            if (!active || id !== detailRequest.current) return;
            setDetail({ status: 'ready', data: body, error: null });
          })
          .catch((error) => {
            if (!active || id !== detailRequest.current) return;
            setDetail({ status: 'error', data: null, error });
          });
        return () => {
          active = false;
        };
      }, [selected, refreshTick]);

      useEffect(() => {
        if (selected !== null && detailPane.current !== null) detailPane.current.scrollTop = 0;
      }, [selected]);

      const selectItem = useCallback((item, trigger) => {
        returnFocusTo.current = trigger ?? null;
        setSelected(item);
      }, []);

      const goBack = useCallback(() => {
        if (narrow) restoreFocus.current = true;
        setSelected(null);
      }, [narrow]);

      useEffect(() => {
        if (!narrow || selected === null) return;
        const heading = detailHeading.current;
        if (heading !== null && typeof heading.focus === 'function') heading.focus();
      }, [narrow, selected]);

      useEffect(() => {
        if (selected !== null || !restoreFocus.current) return;
        restoreFocus.current = false;
        if (!narrow) return;
        const row = returnFocusTo.current;
        if (row !== null && row.isConnected !== false && typeof row.focus === 'function') row.focus();
      }, [narrow, selected]);

      const changeListState = useCallback(
        (value) => {
          if (value === listState) return;
          setListState(value);
          setList(null);
          setListError(null);
          setSelected(null);
        },
        [listState],
      );

      const refresh = useCallback(() => {
        setRefreshTick((tick) => tick + 1);
      }, []);

      const saveSettings = useCallback(
        async (payload) => {
          const body = await apiRequest(ROUTES.settings, { method: 'POST', body: JSON.stringify(payload) });
          applyState(body);
          setRefreshTick((tick) => tick + 1);
        },
        [applyState],
      );

      const clearStoredToken = useCallback(async () => {
        const body = await apiRequest(ROUTES.settings, {
          method: 'POST',
          body: JSON.stringify({ repositories: state?.repositories ?? [], clearToken: true }),
        });
        applyState(body);
        setRefreshTick((tick) => tick + 1);
      }, [applyState, state]);

      const openSettings = useCallback(() => setShowSettings(true), []);
      const closeSettings = useCallback(() => setShowSettings(false), []);

      const listNotices = useMemo(() => {
        const notices = [];
        if (listError !== null) notices.push(errorNotice(listError));
        if (list !== null) {
          for (const error of list.errors) notices.push({ tone: 'error', ...error });
          for (const warning of list.warnings) notices.push({ tone: 'warn', ...warning });
        }
        return notices;
      }, [list, listError]);

      const visibleItems = useMemo(() => {
        const items = list?.items ?? [];
        const query = search.trim().toLowerCase();
        return items.filter((item) => {
          if (scope === 'needs' && !(Array.isArray(item.needsMe) && item.needsMe.length > 0)) return false;
          if (kind !== 'all' && item.kind !== kind) return false;
          if (query === '') return true;
          const haystack =
            `${item.repo ?? ''}#${item.number ?? ''} ${item.title ?? ''} ${item.author ?? ''}`.toLowerCase();
          return haystack.includes(query);
        });
      }, [list, scope, kind, search]);

      const headerActions =
        phase === 'ready' && configured && !showSettings
          ? [
              h(
                'button',
                {
                  key: 'refresh',
                  type: 'button',
                  className: C('button'),
                  disabled: listLoading,
                  onClick: refresh,
                },
                listLoading ? tr('refreshing') : tr('refresh'),
              ),
              h(
                'button',
                {
                  key: 'settings',
                  type: 'button',
                  className: C('button'),
                  onClick: openSettings,
                },
                tr('settings'),
              ),
            ]
          : null;

      let content;
      if (phase === 'loading') {
        content = h(
          'div',
          { className: C('state'), role: 'status' },
          h('div', { className: C('state-card') }, h('p', null, tr('loadingSettings'))),
        );
      } else if (phase === 'error') {
        content = h(
          'div',
          { className: C('state') },
          h(
            'div',
            { className: C('state-card') },
            h('p', { role: 'alert' }, describeError(stateError, tr)),
            h('button', { type: 'button', className: C('button'), onClick: loadState }, tr('retry')),
          ),
        );
      } else if (showSettings || !configured) {
        content = h(
          'div',
          { className: C('content') },
          h(SettingsForm, {
            t: tr,
            state: state ?? normalizeState({}),
            onSave: saveSettings,
            onCancel: configured ? closeSettings : undefined,
            onClearToken: clearStoredToken,
          }),
        );
      } else {
        const listChildren = [];
        if (list === null) {
          if (listError !== null) {
            listChildren.push(
              h(
                'div',
                { key: 'load-error', className: C('inline-block') },
                h(Notices, { t: tr, notices: listNotices }),
                h(
                  'div',
                  { className: C('form-actions') },
                  h(
                    'button',
                    { type: 'button', className: `${C('button')} ${C('button-primary')}`, onClick: refresh },
                    tr('retry'),
                  ),
                  h('button', { type: 'button', className: C('button'), onClick: openSettings }, tr('settings')),
                ),
              ),
            );
          } else {
            listChildren.push(
              h(
                'div',
                { key: 'loading', className: C('state'), role: 'status' },
                h('div', { className: C('state-card') }, h('p', null, tr('loadingItems'))),
              ),
            );
          }
        } else {
          if (listLoading) {
            listChildren.push(
              h(
                'p',
                { key: 'refreshing', className: C('list-status'), role: 'status', 'aria-live': 'polite' },
                tr('refreshing'),
              ),
            );
          }
          if (listNotices.length > 0) {
            listChildren.push(
              h('div', { key: 'notices', className: C('list-notices') }, h(Notices, { t: tr, notices: listNotices })),
            );
          }
          if (listError !== null) {
            listChildren.push(h('p', { key: 'stale', className: C('list-status') }, tr('staleResults')));
          }
          if (visibleItems.length > 0) {
            listChildren.push(
              h(
                'ul',
                { key: 'list', className: C('list') },
                visibleItems.map((item) =>
                  h(ItemRow, {
                    key: item.key,
                    t: tr,
                    item,
                    selected: selected !== null && selected.key === item.key,
                    onSelect: selectItem,
                  }),
                ),
              ),
            );
          } else if (list.items.length > 0 || listNotices.length === 0) {
            const needs = scope === 'needs';
            let text = needs ? tr('emptyNeeds') : tr('emptyAll');
            if (needs && list.viewer === null) text = tr('emptyViewer');
            listChildren.push(
              h(
                'div',
                { key: 'empty', className: C('empty') },
                h('span', { className: C('empty-title') }, needs ? tr('emptyNeedsTitle') : tr('emptyAllTitle')),
                h('p', { className: C('empty-text') }, text),
              ),
            );
          }
          if (list.truncated) {
            listChildren.push(h('p', { key: 'truncated', className: C('footer-note') }, tr('truncated')));
          }
          if (typeof list.fetchedAt === 'string' && formatDateTime(list.fetchedAt) !== '') {
            listChildren.push(
              h(
                'p',
                { key: 'refreshed', className: C('footer-note') },
                `${tr('refreshed')} ${formatDateTime(list.fetchedAt)}`,
              ),
            );
          }
        }

        const toolbar = h(
          'div',
          { key: 'toolbar', className: C('toolbar') },
          h(
            'div',
            { className: C('toolbar-group') },
            h(
              'div',
              { className: C('segmented'), role: 'group', 'aria-label': tr('scopeGroupLabel') },
              h(
                'button',
                {
                  type: 'button',
                  'aria-pressed': scope === 'all' ? 'true' : 'false',
                  onClick: () => setScope('all'),
                },
                tr('scopeAll'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  'aria-pressed': scope === 'needs' ? 'true' : 'false',
                  'aria-label': `${tr('scopeNeeds')} — ${tr('scopeNeedsHint')}`,
                  title: tr('scopeNeedsHint'),
                  onClick: () => setScope('needs'),
                },
                tr('scopeNeeds'),
              ),
            ),
          ),
          h(
            'div',
            { className: `${C('toolbar-group')} ${C('toolbar-filters')}` },
            h(
              'select',
              {
                className: C('select'),
                'aria-label': tr('filterType'),
                value: kind,
                onChange: (event) => setKind(event.target.value),
              },
              h('option', { value: 'all' }, tr('kindAll')),
              h('option', { value: 'issue' }, tr('kindIssue')),
              h('option', { value: 'pull' }, tr('kindPull')),
            ),
            h(
              'select',
              {
                className: C('select'),
                'aria-label': tr('filterState'),
                value: listState,
                onChange: (event) => changeListState(event.target.value),
              },
              h('option', { value: 'open' }, tr('stateOpen')),
              h('option', { value: 'closed' }, tr('stateClosed')),
              h('option', { value: 'all' }, tr('stateAll')),
            ),
            h('input', {
              className: C('search'),
              type: 'search',
              value: search,
              'aria-label': tr('filterSearch'),
              placeholder: tr('searchPlaceholder'),
              onChange: (event) => setSearch(event.target.value),
            }),
          ),
        );

        const layout = h(
          'div',
          {
            key: 'layout',
            className: C('layout'),
            'data-detail-open': selected !== null ? 'true' : 'false',
          },
          h(
            'section',
            {
              className: C('list-pane'),
              'aria-label': tr('listLabel'),
              'aria-busy': listLoading ? 'true' : undefined,
            },
            listChildren,
          ),
          h(
            'section',
            { className: C('detail-pane'), ref: detailPane },
            h(DetailPane, {
              t: tr,
              selected,
              detail,
              headingRef: detailHeading,
              onBack: goBack,
              onRetry: refresh,
            }),
          ),
        );

        content = [toolbar, layout];
      }

      return h('div', { className: C('page') }, h(PageHeader, { t: tr, actions: headerActions }), content);
    }

    function installStyles() {
      const style = window.document.createElement('style');
      style.setAttribute('data-plugin', 'dsh-plugin-github');
      style.textContent = STYLES;
      window.document.head.append(style);
      return () => style.remove();
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'github: dictionaries');
        ctx.effect(installStyles, 'github: styles');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: PANEL_ID,
              locale: NS,
            },
            GitHubPanel,
          ),
        );
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 20,
              locale: NS,
              label: () => t('panel'),
            },
            GitHubPanelIcon,
          ),
        );
      },
    };
  },
});
