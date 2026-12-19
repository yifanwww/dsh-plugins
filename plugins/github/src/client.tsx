import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { ArrowLeftRight, Trash as TrashIcon } from 'lucide-react';
import './client.css';

type Translate = (key: string) => string;
type ItemKind = 'issue' | 'pull';
type ItemState = 'open' | 'closed' | 'merged';
type ListState = 'open' | 'closed' | 'all';
type Scope = 'all' | 'needs';
type KindFilter = 'all' | ItemKind;

type GhStatus = 'ready' | 'unauthenticated' | 'missing' | 'unavailable';

interface GhState {
  status: GhStatus;
  message: string | null;
  signIn: string | null;
}

interface PluginState {
  configured: boolean;
  repositories: string[];
  gh: GhState;
}

interface ErrorPayload {
  code?: string;
  message?: string;
  invalid?: string[];
  status?: number;
  resetAt?: string;
}

interface ApiProblem extends ErrorPayload {
  repo?: string;
}

interface Notice {
  tone: 'error' | 'warn';
  repo?: string;
  code?: string;
  message?: string;
  invalid?: string[];
  status?: number;
  resetAt?: string;
}

interface Label {
  name: string;
  color?: string;
}

interface ItemSummary {
  key: string;
  repo: string;
  number: number;
  kind: ItemKind;
  state: ItemState;
  draft: boolean;
  title: string;
  author: string;
  labels: Label[];
  assignees: string[];
  comments: number;
  updatedAt: string | null;
  createdAt: string | null;
  url: string | null;
  needsMe: string[];
}

interface DetailIssue extends ItemSummary {
  closedAt: string | null;
  body: string;
  bodyHtml: string | null;
}

interface PullDetail {
  draft: boolean;
  merged: boolean;
  mergeableState: string | null;
  baseRef: string | null;
  headRef: string | null;
  commits: number | null;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  requestedReviewers: string[];
}

interface Comment {
  id?: number | string;
  author: string;
  createdAt: string | null;
  updatedAt: string | null;
  body: string;
  bodyHtml: string | null;
  url: string | null;
}

interface DetailData {
  issue: DetailIssue;
  pull: PullDetail | null;
  comments: Comment[];
  commentsTotal: number;
  commentsLoaded: boolean;
  commentsTruncated: boolean;
  warnings: ApiProblem[];
}

interface ListData {
  items: ItemSummary[];
  viewer: string | null;
  errors: ApiProblem[];
  warnings: ApiProblem[];
  truncated: boolean;
  fetchedAt: string | null;
}

interface ListResponse {
  items?: ItemSummary[];
  viewer?: string | null;
  errors?: ApiProblem[];
  warnings?: ApiProblem[];
  truncated?: boolean;
  fetchedAt?: string | null;
}

type DetailState =
  | { status: 'loading'; data: null; error: null }
  | { status: 'error'; data: null; error: unknown }
  | { status: 'ready'; data: DetailData; error: null };

interface RepositoriesPayload {
  repositories: string[];
}

interface SlotRegistrationOptions {
  name: string;
  key?: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<any>): () => void;
  };
}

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
const C = (name: string) => `dsh-plugin-github-${name}`;
// Remember the repository the user last opened for this page session. A module
// value survives the panel unmounting when the user switches pages, but not an
// app restart, so a fresh start opens on the welcome page.
let rememberedRepository: string | null = null;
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

const en: Record<string, string> = {
  panel: 'GitHub',
  title: 'GitHub',
  refresh: 'Refresh',
  refreshing: 'Refreshing…',
  retry: 'Retry',
  loadingSettings: 'Loading GitHub…',
  homeTitle: 'Welcome to GitHub',
  homeIntro: 'Choose a repository to browse its issues and pull requests.',
  ghUnauthenticated: 'The GitHub CLI (gh) is not signed in. Run this command on the host, then reopen the panel:',
  ghMissing: 'The GitHub CLI (gh) is not installed on the host. Install it, then run gh auth login.',
  ghUnavailable: 'The GitHub CLI (gh) could not be started.',
  storedRepositories: 'Your repositories',
  addRepository: 'Add repository',
  adding: 'Adding…',
  add: 'Add',
  repositoryField: 'Repository',
  repositoryPlaceholder: 'octocat/hello-world',
  repositoryHelp: 'Enter owner/name or a GitHub URL.',
  repositoryExists: 'That repository is already stored.',
  needRepository: 'Enter a repository.',
  switchRepository: 'Switch repository',
  removeRepository: 'Remove',
  removing: 'Removing…',
  noRepositoriesTitle: 'No repositories yet',
  noRepositories: 'Add your first repository to start browsing issues and pull requests.',
  cancel: 'Cancel',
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
  'error.repositories-missing': 'No repositories are stored. Add one from the GitHub page.',
  'error.gh-missing': 'The GitHub CLI (gh) is not installed on the host, or it is not on PATH.',
  'error.gh-unavailable': 'The GitHub CLI (gh) could not be started.',
  'error.gh-unauthenticated': 'The GitHub CLI (gh) is not signed in. Run gh auth login on the host.',
  'error.gh-timeout': 'The GitHub CLI did not finish in time. Try again.',
  'error.gh-output-too-large': 'The GitHub CLI returned more data than the plugin can read.',
  'error.forbidden':
    'The signed-in GitHub CLI account cannot access this repository. It needs access to Issues and Pull requests.',
  'error.not-found':
    'GitHub could not find that repository or item for the signed-in GitHub CLI account. Check the name and the account’s repository access.',
  'error.rate-limited': 'GitHub’s API rate limit was reached. Try again later.',
  rateLimitedUntil: 'The limit resets at',
  'error.network': 'Could not reach GitHub. Check the network connection.',
  'error.timeout': 'GitHub took too long to answer. Try again.',
  'error.github-error': 'GitHub returned an error.',
  'error.cancelled': 'The request was cancelled.',
  'error.invalid-request': 'The request was not valid.',
  'error.invalid-settings': 'The settings request was not valid.',
  'error.invalid-repositories': 'These repositories are not valid:',
  'error.invalid-repo': 'That repository is not configured.',
  'error.invalid-number': 'That item number is not valid.',
  'error.invalid-state': 'That state filter is not valid.',
  'error.too-many-repositories': 'At most 20 repositories are supported here.',
  'error.storage-error': 'Could not read or write the plugin’s settings file.',
  'error.internal': 'Unexpected plugin error.',
};

const zh: Record<string, string> = {
  panel: 'GitHub',
  title: 'GitHub',
  refresh: '刷新',
  refreshing: '刷新中…',
  retry: '重试',
  loadingSettings: '正在加载 GitHub…',
  homeTitle: '欢迎使用 GitHub',
  homeIntro: '选择一个仓库，查看其中的 Issue 和 Pull request。',
  ghUnauthenticated: 'GitHub CLI（gh）尚未登录。请在主机上运行以下命令，然后重新打开面板：',
  ghMissing: '主机上未安装 GitHub CLI（gh）。请先安装，再运行 gh auth login。',
  ghUnavailable: '无法启动 GitHub CLI（gh）。',
  storedRepositories: '你的仓库',
  addRepository: '添加仓库',
  adding: '添加中…',
  add: '添加',
  repositoryField: '仓库',
  repositoryPlaceholder: 'octocat/hello-world',
  repositoryHelp: '输入 owner/name 或 GitHub 地址。',
  repositoryExists: '该仓库已在列表中。',
  needRepository: '请输入仓库。',
  switchRepository: '切换仓库',
  removeRepository: '移除',
  removing: '移除中…',
  noRepositoriesTitle: '还没有仓库',
  noRepositories: '添加你的第一个仓库，开始查看 Issue 和 Pull request。',
  cancel: '取消',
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
  'error.repositories-missing': '还没有保存仓库，请在 GitHub 页面添加。',
  'error.gh-missing': '主机上未安装 GitHub CLI（gh），或它不在 PATH 中。',
  'error.gh-unavailable': '无法启动 GitHub CLI（gh）。',
  'error.gh-unauthenticated': 'GitHub CLI（gh）尚未登录。请在主机上运行 gh auth login。',
  'error.gh-timeout': 'GitHub CLI 响应超时，请重试。',
  'error.gh-output-too-large': 'GitHub CLI 返回的数据超过了插件可读取的大小。',
  'error.forbidden': '已登录的 GitHub CLI 账号无法访问这个仓库。该账号需要 Issue 和 Pull request 的访问权限。',
  'error.not-found': '已登录的 GitHub CLI 账号找不到这个仓库或条目。请检查名称和该账号的仓库访问权限。',
  'error.rate-limited': '已达到 GitHub API 速率限制，请稍后再试。',
  rateLimitedUntil: '限制重置时间：',
  'error.network': '无法连接 GitHub，请检查网络。',
  'error.timeout': 'GitHub 响应超时，请重试。',
  'error.github-error': 'GitHub 返回了错误。',
  'error.cancelled': '请求已取消。',
  'error.invalid-request': '请求无效。',
  'error.invalid-settings': '设置请求无效。',
  'error.invalid-repositories': '以下仓库无效：',
  'error.invalid-repo': '该仓库未配置。',
  'error.invalid-number': '条目编号无效。',
  'error.invalid-state': '状态筛选值无效。',
  'error.too-many-repositories': '这里最多支持 20 个仓库。',
  'error.storage-error': '无法读取或写入插件的设置文件。',
  'error.internal': '插件发生了意外错误。',
};

function asObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function hasOwn(object: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function errorPayload(error: unknown): ErrorPayload {
  const record = asObject(error);
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
    invalid: Array.isArray(record.invalid)
      ? record.invalid.filter((value): value is string => typeof value === 'string')
      : undefined,
    status: typeof record.status === 'number' ? record.status : undefined,
    resetAt: typeof record.resetAt === 'string' ? record.resetAt : undefined,
  };
}

function describeError(error: unknown, t: Translate): string {
  const info = errorPayload(error);
  const code = info.code ?? '';
  const key = `error.${code}`;
  if (code !== '' && hasOwn(en, key)) {
    if (code === 'invalid-repositories' && Array.isArray(info.invalid) && info.invalid.length > 0) {
      return `${t(key)} ${info.invalid.join(', ')}`;
    }
    if (code === 'rate-limited' && formatDateTime(info.resetAt) !== '') {
      return `${t(key)} ${t('rateLimitedUntil')} ${formatDateTime(info.resetAt)}`;
    }
    return t(key);
  }
  if (typeof info.message === 'string' && info.message.trim() !== '') return info.message;
  return t('error.internal');
}

function errorNotice(error: unknown, tone: Notice['tone'] = 'error'): Notice {
  return { tone, ...errorPayload(error) };
}

function normalizeState(body: unknown): PluginState {
  const record = asObject(body);
  const gh = asObject(record.gh);
  const status = gh.status;
  return {
    configured: record.configured === true,
    repositories: Array.isArray(record.repositories)
      ? record.repositories.filter((repository): repository is string => typeof repository === 'string')
      : [],
    gh: {
      status:
        status === 'ready' || status === 'unauthenticated' || status === 'missing' || status === 'unavailable'
          ? status
          : 'unavailable',
      message: typeof gh.message === 'string' ? gh.message : null,
      signIn: typeof gh.signIn === 'string' ? gh.signIn : null,
    },
  };
}

const TIMEOUT_AVAILABLE = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function';

class RequestError extends Error {
  code?: string;
  invalid?: string[];
  status?: number;
  resetAt?: string;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      cache: 'no-store',
      ...(TIMEOUT_AVAILABLE ? { signal: AbortSignal.timeout(300000) } : {}),
      ...init,
      headers: {
        accept: 'application/json',
        ...(init?.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(init?.headers as Record<string, string> | undefined),
      },
    });
  } catch (error) {
    const details = asObject(error);
    const wrapped = new RequestError(String(details.message ?? error));
    wrapped.code = details.name === 'TimeoutError' || details.name === 'AbortError' ? 'timeout' : 'network';
    throw wrapped;
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const record = asObject(body);
  if (body === null || record.ok !== true) {
    const info = asObject(record.error);
    const error = new RequestError(
      typeof info.message === 'string' && info.message !== '' ? info.message : `HTTP ${response.status}`,
    );
    if (typeof info.code === 'string') error.code = info.code;
    if (Array.isArray(info.invalid)) {
      error.invalid = info.invalid.filter((value): value is string => typeof value === 'string');
    }
    if (typeof info.status === 'number') error.status = info.status;
    if (typeof info.resetAt === 'string') error.resetAt = info.resetAt;
    throw error;
  }
  return body as T;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatShortDate(value: unknown): string {
  const date = parseDate(value);
  if (date === null) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(
    undefined,
    sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' },
  ).format(date);
}

function formatDateTime(value: unknown): string {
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

function sanitizeGitHubHtml(html: unknown, baseUrl = 'https://github.com'): string {
  if (typeof html !== 'string' || html.trim() === '') return '';
  if (typeof window.DOMParser !== 'function') return '';
  const parsed = new window.DOMParser().parseFromString(html, 'text/html');
  const clean = (parent: Element): void => {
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
          let url: URL;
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

function useNarrowLayout(): boolean {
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

function KindIcon({ kind, size = 14 }: { kind: ItemKind; size?: number }) {
  const edge = typeof size === 'number' ? size : 14;
  if (kind === 'pull') {
    return (
      <svg
        width={edge}
        height={edge}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx={4} cy={3.2} r={1.6} fill="currentColor" stroke="none" />
        <circle cx={4} cy={12.8} r={1.6} fill="currentColor" stroke="none" />
        <circle cx={12} cy={3.2} r={1.6} fill="currentColor" stroke="none" />
        <path d="M4 4.8v6.4" />
        <path d="M4 9.2h2a6 6 0 0 0 6-6" />
      </svg>
    );
  }
  return (
    <svg
      width={edge}
      height={edge}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
    >
      <circle cx={8} cy={8} r={6} />
      <circle cx={8} cy={8} r={1.5} fill="currentColor" stroke="none" />
    </svg>
  );
}

function GitHubPanelIcon({ size }: { size?: number }) {
  const edge = typeof size === 'number' ? size : 16;
  return (
    <svg width={edge} height={edge} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <path d={GITHUB_MARK_PATH} />
    </svg>
  );
}

function RepositoryIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 2.5h7.5A1.5 1.5 0 0 1 12 4v9H4.5A1.5 1.5 0 0 1 3 11.5v-9Z" />
      <path d="M3 11.5A1.5 1.5 0 0 1 4.5 10H12" />
    </svg>
  );
}

function PageHeader({
  t,
  actions,
  repository,
  onSwitchRepository,
}: {
  t: Translate;
  actions: ReactNode | null;
  repository?: string | null;
  onSwitchRepository?: (() => void) | null;
}) {
  return (
    <header className={C('header')}>
      <div className={C('title-row')}>
        <h1 className={C('title')}>{t('title')}</h1>
        {typeof repository === 'string' && repository !== '' ? (
          <span className={C('current-repository')}>{repository}</span>
        ) : null}
        {typeof onSwitchRepository === 'function' ? (
          <button
            type="button"
            className={`${C('icon-button')} ${C('switch-repository')}`}
            aria-label={t('switchRepository')}
            title={t('switchRepository')}
            onClick={onSwitchRepository}
          >
            <ArrowLeftRight size={14} strokeWidth={2} aria-hidden="true" focusable="false" />
          </button>
        ) : null}
      </div>
      {Array.isArray(actions) && actions.length > 0 ? <div className={C('header-actions')}>{actions}</div> : null}
    </header>
  );
}

function Notices({ t, notices }: { t: Translate; notices: Notice[] }) {
  if (!Array.isArray(notices) || notices.length === 0) return null;
  return (
    <div className={C('notices')}>
      {notices.map((notice, index) => {
        const { tone, repo, ...error } = notice;
        return (
          <div key={index} className={`${C('notice')} ${C('notice-' + (tone === 'warn' ? 'warn' : 'error'))}`}>
            {repo ? <span className={C('notice-repo')}>{`${repo} — `}</span> : null}
            {describeError(error, t)}
          </div>
        );
      })}
    </div>
  );
}

function StateBadge({ state, t }: { state: ItemState; t: Translate }) {
  const label = state === 'merged' ? t('stateMerged') : state === 'closed' ? t('stateClosed') : t('stateOpen');
  return (
    <span className={C('state-badge')} data-state={state}>
      <span className={C('state-dot')} aria-hidden="true" />
      {label}
    </span>
  );
}

function RichText({
  html,
  text,
  baseUrl,
}: {
  html: string | null | undefined;
  text: string | null | undefined;
  baseUrl: string;
}) {
  const clean = useMemo(() => sanitizeGitHubHtml(html, baseUrl), [html, baseUrl]);
  if (clean !== '') {
    return <div className={C('markdown')} dangerouslySetInnerHTML={{ __html: clean }} />;
  }
  if (typeof text === 'string' && text.trim() !== '') {
    return <pre className={C('plain')}>{text}</pre>;
  }
  return null;
}

function GhStatus({ t, gh }: { t: Translate; gh: GhState }) {
  if (gh.status === 'ready') return null;
  const statusKey =
    gh.status === 'unauthenticated' ? 'ghUnauthenticated' : gh.status === 'missing' ? 'ghMissing' : 'ghUnavailable';
  const signIn = gh.status === 'unauthenticated' ? gh.signIn : null;
  const detail = gh.status === 'unavailable' && gh.message !== null && gh.message.trim() !== '' ? gh.message : null;
  return (
    <div className={C('gh-alert')} role="status">
      <span>{t(statusKey)}</span>
      {signIn !== null ? <code className={C('code')}>{signIn}</code> : null}
      {detail !== null ? <span>{detail}</span> : null}
    </div>
  );
}

function RepositoriesHome({
  t,
  state,
  onOpen,
  onAdd,
  onRemove,
}: {
  t: Translate;
  state: PluginState;
  onOpen: (repository: string) => void;
  onAdd: (repository: string) => Promise<boolean>;
  onRemove: (repository: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [repositoryText, setRepositoryText] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const busy = addBusy || removing !== null;

  const openAdd = () => {
    setAdding(true);
    setAddError(null);
  };

  const closeAdd = () => {
    if (addBusy) return;
    setAdding(false);
    setRepositoryText('');
    setAddError(null);
  };

  const submitAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (repositoryText.trim() === '') {
      setAddError(t('needRepository'));
      return;
    }
    setAddBusy(true);
    setAddError(null);
    try {
      const added = await onAdd(repositoryText.trim());
      if (!added) {
        setAddError(t('repositoryExists'));
        return;
      }
      setAdding(false);
      setRepositoryText('');
    } catch (failure) {
      setAddError(describeError(failure, t));
    } finally {
      setAddBusy(false);
    }
  };

  const remove = async (repository: string) => {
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

  return (
    <div className={`${C('content')} ${C('content-home')}`}>
      <section
        className={C('home')}
        aria-labelledby="dsh-plugin-github-home-title"
        aria-busy={busy ? 'true' : undefined}
      >
        <div className={C('home-hero')}>
          <span className={C('home-mark')} aria-hidden="true">
            <GitHubPanelIcon size={30} />
          </span>
          <h2 id="dsh-plugin-github-home-title" className={C('home-title')}>
            {t('homeTitle')}
          </h2>
          <p className={C('home-intro')}>{t('homeIntro')}</p>
          <GhStatus t={t} gh={state.gh} />
          {adding ? (
            <form className={C('add-form')} onSubmit={submitAdd} aria-busy={addBusy ? 'true' : undefined}>
              <div className={C('field')}>
                <label className={C('field-label')} htmlFor="dsh-plugin-github-add-repository">
                  {t('repositoryField')}
                </label>
                <input
                  id="dsh-plugin-github-add-repository"
                  className={C('input')}
                  name="repository"
                  type="text"
                  value={repositoryText}
                  placeholder={t('repositoryPlaceholder')}
                  spellCheck={false}
                  autoComplete="off"
                  autoFocus
                  disabled={busy}
                  onChange={(event) => setRepositoryText(event.target.value)}
                />
                <p className={C('hint')}>{t('repositoryHelp')}</p>
              </div>
              {addError !== null ? (
                <p className={C('form-error')} role="alert">
                  {addError}
                </p>
              ) : null}
              <div className={C('form-actions')}>
                <button type="submit" className={`${C('button')} ${C('button-primary')}`} disabled={busy}>
                  {addBusy ? t('adding') : t('add')}
                </button>
                <button type="button" className={C('button')} disabled={busy} onClick={closeAdd}>
                  {t('cancel')}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className={`${C('button')} ${C('button-primary')} ${C('home-add')}`}
              disabled={busy}
              onClick={openAdd}
            >
              <span className={C('home-add-icon')} aria-hidden="true">
                +
              </span>
              {t('addRepository')}
            </button>
          )}
        </div>
        <div className={C('home-section')}>
          <h3 className={C('home-section-title')}>{t('storedRepositories')}</h3>
          {removeError !== null ? (
            <p className={C('form-error')} role="alert">
              {removeError}
            </p>
          ) : null}
          {state.repositories.length === 0 ? (
            <div className={C('home-empty')}>
              <span className={C('home-empty-icon')} aria-hidden="true">
                <RepositoryIcon size={22} />
              </span>
              <span className={C('empty-title')}>{t('noRepositoriesTitle')}</span>
              <p className={C('empty-text')}>{t('noRepositories')}</p>
            </div>
          ) : (
            <ul className={C('repository-list')}>
              {state.repositories.map((repository) => (
                <li key={repository} className={C('repository-row')}>
                  <button
                    type="button"
                    className={C('repository-open')}
                    disabled={busy}
                    onClick={() => onOpen(repository)}
                  >
                    <span className={C('repository-icon')} aria-hidden="true">
                      <RepositoryIcon />
                    </span>
                    <span className={C('repository-name')}>{repository}</span>
                    <span className={C('repository-open-hint')} aria-hidden="true">
                      →
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`${C('button')} ${C('button-danger')} ${C('repository-remove')}`}
                    disabled={busy}
                    aria-label={removing === repository ? t('removing') : `${t('removeRepository')} ${repository}`}
                    title={removing === repository ? t('removing') : `${t('removeRepository')} ${repository}`}
                    onClick={() => remove(repository)}
                  >
                    <TrashIcon size={16} strokeWidth={2} aria-hidden="true" focusable="false" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function ItemRow({
  t,
  item,
  selected,
  onSelect,
}: {
  t: Translate;
  item: ItemSummary;
  selected: boolean;
  onSelect: (item: ItemSummary, trigger: HTMLElement | null) => void;
}) {
  const badges: ReactNode[] = [];
  if (item.draft) {
    badges.push(
      <span key="draft" className={C('pill')}>
        {t('draft')}
      </span>,
    );
  }
  if (item.state === 'closed' || item.state === 'merged') {
    badges.push(
      <span key="state">
        <StateBadge state={item.state} t={t} />
      </span>,
    );
  }
  const reasons = Array.isArray(item.needsMe) ? item.needsMe : [];
  if (reasons.includes('review')) {
    badges.push(
      <span key="review" className={C('pill')}>
        {t('reviewRequested')}
      </span>,
    );
  }
  if (reasons.includes('assigned')) {
    badges.push(
      <span key="assigned" className={C('pill')}>
        {t('assigned')}
      </span>,
    );
  }
  const meta = [`${item.repo}#${item.number}`, `@${item.author}`, formatShortDate(item.updatedAt)]
    .filter((part) => part !== '')
    .join(' · ');
  return (
    <li>
      <button
        type="button"
        className={C('row')}
        aria-current={selected ? 'true' : undefined}
        onClick={(event) => onSelect(item, event.currentTarget)}
      >
        <span className={C('row-icon')} aria-hidden="true">
          <KindIcon kind={item.kind} />
        </span>
        <span className={C('row-main')}>
          <span className={C('row-title')}>{item.title || t('untitled')}</span>
          <span className={C('row-meta')} title={formatDateTime(item.updatedAt)}>
            {meta}
          </span>
          {badges.length > 0 ? <span className={C('row-badges')}>{badges}</span> : null}
        </span>
      </button>
    </li>
  );
}

function DetailPane({
  t,
  selected,
  detail,
  onBack,
  onRetry,
  headingRef,
}: {
  t: Translate;
  selected: ItemSummary | null;
  detail: DetailState | null;
  onBack: () => void;
  onRetry: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  if (selected === null) {
    return (
      <div className={C('empty')}>
        <p className={C('empty-text')}>{t('selectItem')}</p>
      </div>
    );
  }

  const back = (
    <button
      type="button"
      className={`${C('icon-button')} ${C('back')}`}
      aria-label={t('back')}
      title={t('back')}
      onClick={onBack}
    >
      ←
    </button>
  );
  const fallbackTitle = selected.title || t('untitled');
  const fallbackLink =
    typeof selected.url === 'string' && selected.url !== '' ? (
      <a className={C('link')} href={selected.url} target="_blank" rel="noopener noreferrer">
        {t('openOnGitHub')}
      </a>
    ) : null;

  if (detail === null || detail.status === 'loading') {
    return (
      <div className={C('detail')}>
        <div className={C('detail-top')}>
          {back}
          <div className={C('detail-heading')}>
            <h2 ref={headingRef} tabIndex={-1} className={C('detail-title')}>
              {fallbackTitle}
            </h2>
            <p className={C('muted')} role="status">
              {t('loadingDetail')}
            </p>
          </div>
          {fallbackLink ? <div className={C('detail-actions')}>{fallbackLink}</div> : null}
        </div>
      </div>
    );
  }

  if (detail.status === 'error') {
    return (
      <div className={C('detail')}>
        <div className={C('detail-top')}>
          {back}
          <div className={C('detail-heading')}>
            <h2 ref={headingRef} tabIndex={-1} className={C('detail-title')}>
              {fallbackTitle}
            </h2>
          </div>
          {fallbackLink ? <div className={C('detail-actions')}>{fallbackLink}</div> : null}
        </div>
        <Notices t={t} notices={[errorNotice(detail.error)]} />
        <div className={C('form-actions')}>
          <button type="button" className={C('button')} onClick={onRetry}>
            {t('retry')}
          </button>
        </div>
      </div>
    );
  }

  const data = detail.data;
  const issue = data.issue;
  const pull = data.pull;
  const comments = Array.isArray(data.comments) ? data.comments : [];
  const commentsTotal = Number.isFinite(data.commentsTotal) ? data.commentsTotal : comments.length;
  const warnings = Array.isArray(data.warnings)
    ? data.warnings.map((warning) => ({ ...warning, tone: 'warn' as const }))
    : [];
  const title = issue.title || fallbackTitle;
  const url = issue.url || selected.url;
  const link =
    typeof url === 'string' && url !== '' ? (
      <a className={C('link')} href={url} target="_blank" rel="noopener noreferrer">
        {t('openOnGitHub')}
      </a>
    ) : null;
  const labels = Array.isArray(issue.labels) ? issue.labels : [];
  const assignees = Array.isArray(issue.assignees) ? issue.assignees : [];
  const hasBody =
    (typeof issue.bodyHtml === 'string' && issue.bodyHtml.trim() !== '') ||
    (typeof issue.body === 'string' && issue.body.trim() !== '');

  const metaItems = [
    <StateBadge key="state" state={issue.state ?? selected.state ?? 'open'} t={t} />,
    issue.draft ? (
      <span key="draft" className={C('pill')}>
        {t('draft')}
      </span>
    ) : null,
    <span key="number">{`${issue.repo ?? selected.repo}#${issue.number ?? selected.number}`}</span>,
    <span key="author">{`@${issue.author ?? 'ghost'}`}</span>,
    issue.updatedAt ? <span key="updated">{`${t('updated')} ${formatDateTime(issue.updatedAt)}`}</span> : null,
  ].filter((item) => item !== null);

  const facts: ReactNode[] = [];
  if (labels.length > 0) {
    facts.push(
      <div key="labels" className={C('fact')}>
        <span className={C('fact-label')}>{t('labels')}</span>
        <div className={C('pills')}>
          {labels.map((label, index) => (
            <span key={`${label.name ?? 'label'}-${index}`} className={C('pill')}>
              {label.name ?? ''}
            </span>
          ))}
        </div>
      </div>,
    );
  }
  if (assignees.length > 0) {
    facts.push(
      <div key="assignees" className={C('fact')}>
        <span className={C('fact-label')}>{t('assignees')}</span>
        <div className={C('pills')}>
          {assignees.map((login, index) => (
            <span key={`${login}-${index}`} className={C('pill')}>
              {`@${login}`}
            </span>
          ))}
        </div>
      </div>,
    );
  }

  const pullFacts: ReactNode[] = [];
  if (pull !== null) {
    if (pull.headRef && pull.baseRef) {
      pullFacts.push(
        <code key="branches" className={C('code')}>
          {`${pull.headRef} → ${pull.baseRef}`}
        </code>,
      );
    }
    if (pull.changedFiles !== null && pull.changedFiles !== undefined) {
      pullFacts.push(<span key="files">{`${pull.changedFiles} ${t('files')}`}</span>);
    }
    if (pull.additions !== null || pull.deletions !== null) {
      pullFacts.push(<span key="lines">{`+${pull.additions ?? 0} −${pull.deletions ?? 0}`}</span>);
    }
  }

  return (
    <article className={C('detail')}>
      <div className={C('detail-top')}>
        {back}
        <div className={C('detail-heading')}>
          <h2 ref={headingRef} tabIndex={-1} className={C('detail-title')}>
            {title}
          </h2>
          <div className={C('detail-meta')}>{metaItems}</div>
        </div>
        {link ? <div className={C('detail-actions')}>{link}</div> : null}
      </div>
      {warnings.length > 0 ? <Notices t={t} notices={warnings} /> : null}
      {facts.length > 0 ? <div className={C('facts')}>{facts}</div> : null}
      {pullFacts.length > 0 ? <div className={C('pull-facts')}>{pullFacts}</div> : null}
      {hasBody ? (
        <RichText html={issue.bodyHtml} text={issue.body} baseUrl={url || 'https://github.com'} />
      ) : (
        <p className={C('muted')}>{t('noDescription')}</p>
      )}
      <section className={C('detail-section')}>
        <h3 className={C('detail-section-title')}>
          {`${t('comments')}${commentsTotal > 0 ? ` (${commentsTotal})` : ''}`}
        </h3>
        {data.commentsLoaded === false ? (
          <p className={C('muted')}>{t('commentsUnavailable')}</p>
        ) : comments.length === 0 ? (
          <p className={C('muted')}>{t('noComments')}</p>
        ) : (
          comments.map((comment, index) => (
            <div key={comment.id ?? index} className={C('comment')}>
              <div className={C('comment-head')}>
                <span className={C('comment-author')}>{`@${comment.author ?? 'ghost'}`}</span>
                {comment.createdAt ? <span>{formatDateTime(comment.createdAt)}</span> : null}
              </div>
              <RichText
                html={comment.bodyHtml}
                text={comment.body}
                baseUrl={comment.url || url || 'https://github.com'}
              />
            </div>
          ))
        )}
        {data.commentsLoaded !== false && data.commentsTruncated === true ? (
          <p className={C('muted')}>{t('commentsTruncated')}</p>
        ) : null}
      </section>
    </article>
  );
}

function GitHubPanel({ t }: { t?: Translate }) {
  const tr: Translate = typeof t === 'function' ? t : (key) => en[key] ?? key;
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [state, setState] = useState<PluginState | null>(null);
  const [stateError, setStateError] = useState<unknown>(null);
  const [activeRepository, setActiveRepository] = useState<string | null>(rememberedRepository);
  const [home, setHome] = useState(() => rememberedRepository === null);
  const [list, setList] = useState<ListData | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<unknown>(null);
  const [listState, setListState] = useState<ListState>('open');
  const [scope, setScope] = useState<Scope>('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ItemSummary | null>(null);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const stateRequest = useRef(0);
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const detailPane = useRef<HTMLElement | null>(null);
  const detailHeading = useRef<HTMLHeadingElement | null>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const narrow = useNarrowLayout();

  const applyState = useCallback((body: unknown) => {
    const next = normalizeState(body);
    const remembered = rememberedRepository;
    if (
      remembered !== null &&
      !next.repositories.some((repository) => repository.toLowerCase() === remembered.toLowerCase())
    ) {
      rememberedRepository = null;
      setActiveRepository(null);
      setHome(true);
    }
    setState(next);
    setStateError(null);
    setPhase('ready');
  }, []);

  const loadState = useCallback(async () => {
    const id = ++stateRequest.current;
    setPhase('loading');
    setStateError(null);
    try {
      const body = await apiRequest<unknown>(ROUTES.state);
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
    if (activeRepository === null) return;
    const id = ++listRequest.current;
    setListLoading(true);
    setListError(null);
    try {
      const body = await apiRequest<ListResponse>(
        `${ROUTES.items}?state=${encodeURIComponent(listState)}&repo=${encodeURIComponent(activeRepository)}`,
      );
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
  }, [listState, activeRepository]);

  useEffect(() => {
    if (phase !== 'ready' || home || activeRepository === null) return;
    loadList();
  }, [phase, home, activeRepository, listState, refreshTick, loadList]);

  useEffect(() => {
    if (selected === null) {
      detailRequest.current += 1;
      setDetail(null);
      return undefined;
    }
    const id = ++detailRequest.current;
    setDetail({ status: 'loading', data: null, error: null });
    let active = true;
    apiRequest<DetailData>(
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

  const selectItem = useCallback((item: ItemSummary, trigger: HTMLElement | null) => {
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
    (value: ListState) => {
      if (value === listState) return;
      listRequest.current += 1;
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

  const saveRepositories = useCallback(
    async (repositories: string[]) => {
      const payload: RepositoriesPayload = { repositories };
      const body = await apiRequest<unknown>(ROUTES.settings, { method: 'POST', body: JSON.stringify(payload) });
      applyState(body);
      setRefreshTick((tick) => tick + 1);
      return normalizeState(body);
    },
    [applyState],
  );

  const addRepository = useCallback(
    async (repository: string) => {
      const before = state?.repositories ?? [];
      const next = await saveRepositories([...before, repository]);
      return next.repositories.length > before.length;
    },
    [saveRepositories, state],
  );

  const removeRepository = useCallback(
    async (repository: string) => {
      const before = state?.repositories ?? [];
      await saveRepositories(before.filter((entry) => entry.toLowerCase() !== repository.toLowerCase()));
    },
    [saveRepositories, state],
  );

  const openRepository = useCallback((repository: string) => {
    listRequest.current += 1;
    rememberedRepository = repository;
    setActiveRepository(repository);
    setHome(false);
    setList(null);
    setListError(null);
    setSelected(null);
  }, []);

  const openHome = useCallback(() => {
    listRequest.current += 1;
    setListLoading(false);
    setHome(true);
    setSelected(null);
  }, []);

  const listNotices = useMemo<Notice[]>(() => {
    const notices: Notice[] = [];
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
      if (activeRepository === null || item.repo.toLowerCase() !== activeRepository.toLowerCase()) return false;
      if (scope === 'needs' && !(Array.isArray(item.needsMe) && item.needsMe.length > 0)) return false;
      if (kind !== 'all' && item.kind !== kind) return false;
      if (query === '') return true;
      const haystack = `${item.repo ?? ''}#${item.number ?? ''} ${item.title ?? ''} ${item.author ?? ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [list, activeRepository, scope, kind, search]);

  const headerActions: ReactNode[] | null =
    phase === 'ready' && !home && activeRepository !== null
      ? [
          <button key="refresh" type="button" className={C('button')} disabled={listLoading} onClick={refresh}>
            {listLoading ? tr('refreshing') : tr('refresh')}
          </button>,
        ]
      : null;

  let content: ReactNode;
  if (phase === 'loading') {
    content = (
      <div className={C('state')} role="status">
        <div className={C('state-card')}>
          <p>{tr('loadingSettings')}</p>
        </div>
      </div>
    );
  } else if (phase === 'error') {
    content = (
      <div className={C('state')}>
        <div className={C('state-card')}>
          <p role="alert">{describeError(stateError, tr)}</p>
          <button type="button" className={C('button')} onClick={loadState}>
            {tr('retry')}
          </button>
        </div>
      </div>
    );
  } else if (home || activeRepository === null) {
    content = (
      <RepositoriesHome
        t={tr}
        state={state ?? normalizeState({})}
        onOpen={openRepository}
        onAdd={addRepository}
        onRemove={removeRepository}
      />
    );
  } else {
    const listChildren: ReactNode[] = [];
    if (list === null) {
      if (listError !== null) {
        listChildren.push(
          <div key="load-error" className={C('inline-block')}>
            <Notices t={tr} notices={listNotices} />
            <div className={C('form-actions')}>
              <button type="button" className={`${C('button')} ${C('button-primary')}`} onClick={refresh}>
                {tr('retry')}
              </button>
            </div>
          </div>,
        );
      } else {
        listChildren.push(
          <div key="loading" className={C('state')} role="status">
            <div className={C('state-card')}>
              <p>{tr('loadingItems')}</p>
            </div>
          </div>,
        );
      }
    } else {
      if (listLoading) {
        listChildren.push(
          <p key="refreshing" className={C('list-status')} role="status" aria-live="polite">
            {tr('refreshing')}
          </p>,
        );
      }
      if (listNotices.length > 0) {
        listChildren.push(
          <div key="notices" className={C('list-notices')}>
            <Notices t={tr} notices={listNotices} />
          </div>,
        );
      }
      if (listError !== null) {
        listChildren.push(
          <p key="stale" className={C('list-status')}>
            {tr('staleResults')}
          </p>,
        );
      }
      if (visibleItems.length > 0) {
        listChildren.push(
          <ul key="list" className={C('list')}>
            {visibleItems.map((item) => (
              <ItemRow
                key={item.key}
                t={tr}
                item={item}
                selected={selected !== null && selected.key === item.key}
                onSelect={selectItem}
              />
            ))}
          </ul>,
        );
      } else if (list.items.length > 0 || listNotices.length === 0) {
        const needs = scope === 'needs';
        let text = needs ? tr('emptyNeeds') : tr('emptyAll');
        if (needs && list.viewer === null) text = tr('emptyViewer');
        listChildren.push(
          <div key="empty" className={C('empty')}>
            <span className={C('empty-title')}>{needs ? tr('emptyNeedsTitle') : tr('emptyAllTitle')}</span>
            <p className={C('empty-text')}>{text}</p>
          </div>,
        );
      }
      if (list.truncated) {
        listChildren.push(
          <p key="truncated" className={C('footer-note')}>
            {tr('truncated')}
          </p>,
        );
      }
      if (typeof list.fetchedAt === 'string' && formatDateTime(list.fetchedAt) !== '') {
        listChildren.push(
          <p key="refreshed" className={C('footer-note')}>
            {`${tr('refreshed')} ${formatDateTime(list.fetchedAt)}`}
          </p>,
        );
      }
    }

    const toolbar = (
      <div key="toolbar" className={C('toolbar')}>
        <div className={C('toolbar-group')}>
          <div className={C('segmented')} role="group" aria-label={tr('scopeGroupLabel')}>
            <button type="button" aria-pressed={scope === 'all' ? 'true' : 'false'} onClick={() => setScope('all')}>
              {tr('scopeAll')}
            </button>
            <button
              type="button"
              aria-pressed={scope === 'needs' ? 'true' : 'false'}
              aria-label={`${tr('scopeNeeds')} — ${tr('scopeNeedsHint')}`}
              title={tr('scopeNeedsHint')}
              onClick={() => setScope('needs')}
            >
              {tr('scopeNeeds')}
            </button>
          </div>
        </div>
        <div className={`${C('toolbar-group')} ${C('toolbar-filters')}`}>
          <select
            className={C('select')}
            aria-label={tr('filterType')}
            value={kind}
            onChange={(event) => setKind(event.target.value as KindFilter)}
          >
            <option value="all">{tr('kindAll')}</option>
            <option value="issue">{tr('kindIssue')}</option>
            <option value="pull">{tr('kindPull')}</option>
          </select>
          <select
            className={C('select')}
            aria-label={tr('filterState')}
            value={listState}
            onChange={(event) => changeListState(event.target.value as ListState)}
          >
            <option value="open">{tr('stateOpen')}</option>
            <option value="closed">{tr('stateClosed')}</option>
            <option value="all">{tr('stateAll')}</option>
          </select>
          <input
            className={C('search')}
            type="search"
            value={search}
            aria-label={tr('filterSearch')}
            placeholder={tr('searchPlaceholder')}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>
    );

    const layout = (
      <div key="layout" className={C('layout')} data-detail-open={selected !== null ? 'true' : 'false'}>
        <section className={C('list-pane')} aria-label={tr('listLabel')} aria-busy={listLoading ? 'true' : undefined}>
          {listChildren}
        </section>
        <section className={C('detail-pane')} ref={detailPane}>
          <DetailPane
            t={tr}
            selected={selected}
            detail={detail}
            headingRef={detailHeading}
            onBack={goBack}
            onRetry={refresh}
          />
        </section>
      </div>
    );

    content = [toolbar, layout];
  }

  return (
    <div className={C('page')}>
      <PageHeader
        t={tr}
        actions={headerActions}
        repository={home ? null : activeRepository}
        onSwitchRepository={home ? null : openHome}
      />
      {content}
    </div>
  );
}

export const inject = ['slots', 'locale'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'github: dictionaries');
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
}
