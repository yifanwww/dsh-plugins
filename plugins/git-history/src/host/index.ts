/**
 * Host half of @dshai/git-history.
 *
 * The Host owns every Git call. It reads DSH's workspace list, probes each
 * workspace directory with Git, and answers authenticated Fetch routes for the
 * browser half: the workspace list and settings, one page of commits and refs
 * for a workspace, and the plugin's settings. Workspaces are addressed by
 * their registry id — the browser never passes a filesystem path.
 */

import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';
import type { Workspace, WorkspaceRegistry } from '@deepseek-ai/dsh-workspace';

import { GitError, createGitRunner, probeWorkspace, publicError, readRepository, type GitRunner } from './git.js';
import { readSettings, settingsDirectory, updateSettings } from './settings.js';

export const name = 'git-history';

/** The authenticated Fetch registry is the browser-to-Host channel. */
export const inject = ['connection'];

/** Browser-callable Host routes. */
export const ROUTES = Object.freeze({
  state: '/api/dsh-plugin-git-history/state',
  settings: '/api/dsh-plugin-git-history/settings',
  commits: '/api/dsh-plugin-git-history/commits',
});

const WORKSPACE_CONCURRENCY = 4;
const OFFSET_PATTERN = /^(0|[1-9][0-9]{0,8})$/;

type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;
type WorkspaceRegistryLike = Pick<WorkspaceRegistry, 'list'>;
type RouteHandler = (request: Request) => Promise<Response>;

interface WorkspaceView {
  id: string;
  title: string;
  path: string;
}

type WorkspaceEntry = WorkspaceView & ({ isGitRepo: true; root: string } | { isGitRepo: false });

function getSubprocess(ctx: Context): SubprocessLike | undefined {
  try {
    const service: unknown = typeof ctx.get === 'function' ? ctx.get('subprocess') : undefined;
    return service as SubprocessLike | undefined;
  } catch {
    return undefined;
  }
}

function getWorkspaceRegistry(ctx: Context): WorkspaceRegistryLike {
  let registry: unknown;
  try {
    registry = typeof ctx.get === 'function' ? ctx.get('workspaceRegistry') : undefined;
  } catch {
    registry = undefined;
  }
  if (registry === undefined) registry = ctx.workspaceRegistry;
  if (
    registry === undefined ||
    registry === null ||
    typeof (registry as { readonly list?: unknown }).list !== 'function'
  ) {
    throw new GitError('The DSH workspace service is unavailable.', { code: 'workspace-unavailable' });
  }
  return registry as WorkspaceRegistryLike;
}

/** The workspace records the browser may see: id, title, and path only. */
function listWorkspaces(ctx: Context): Workspace[] {
  const workspaces = getWorkspaceRegistry(ctx).list();
  return Array.isArray(workspaces) ? (workspaces as Workspace[]) : [];
}

function publicWorkspace(workspace: Workspace): WorkspaceView {
  return {
    id: String(workspace.id),
    title: typeof workspace.title === 'string' ? workspace.title : '',
    path: typeof workspace.path === 'string' ? workspace.path : '',
  };
}

function getRunner(ctx: Context): GitRunner {
  return createGitRunner(getSubprocess(ctx));
}

async function mapWithConcurrency<T, R>(
  values: readonly T[],
  limit: number,
  worker: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(values.length);
  let next = 0;
  const run = async () => {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await worker(values[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, run));
  return results;
}

/**
 * Probe every workspace and say which directories Git recognizes.
 * Missing Git is fatal; an ordinary "not a repository" exit is just false.
 */
async function workspaceEntries(ctx: Context, runner: GitRunner, signal: AbortSignal): Promise<WorkspaceEntry[]> {
  const workspaces = listWorkspaces(ctx);
  return mapWithConcurrency<Workspace, WorkspaceEntry>(workspaces, WORKSPACE_CONCURRENCY, async (workspace) => {
    const base = publicWorkspace(workspace);
    if (base.path === '') return { ...base, isGitRepo: false };
    try {
      const probe = await probeWorkspace(runner, base.path, { signal });
      return probe.isGitRepo ? { ...base, isGitRepo: true, root: probe.root } : { ...base, isGitRepo: false };
    } catch (error) {
      if (
        error instanceof GitError &&
        (error.code === 'git-missing' || error.code === 'git-unavailable' || error.code === 'cancelled')
      ) {
        throw error;
      }
      return { ...base, isGitRepo: false };
    }
  });
}

function findWorkspace(ctx: Context, workspaceId: string): WorkspaceView {
  if (typeof workspaceId !== 'string' || workspaceId === '') {
    throw new GitError('The workspaceId parameter is required.', { code: 'invalid-workspace' });
  }
  const workspace = listWorkspaces(ctx).find((entry) => String(entry.id) === workspaceId);
  if (workspace === undefined) {
    throw new GitError('That workspace was not found.', { code: 'workspace-not-found' });
  }
  const base = publicWorkspace(workspace);
  if (base.path === '') throw new GitError('That workspace has no directory.', { code: 'not-a-repository' });
  return base;
}

async function assertRepository(runner: GitRunner, workspacePath: string, signal: AbortSignal): Promise<string> {
  const probe = await probeWorkspace(runner, workspacePath, { signal });
  if (!probe.isGitRepo) {
    throw new GitError('That workspace is not a Git repository.', { code: 'not-a-repository' });
  }
  return probe.root;
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function okResponse(payload: object = {}): Response {
  return jsonResponse(200, { ok: true, ...payload });
}

function errorStatus(error: unknown): number {
  if (!(error instanceof GitError)) return 500;
  if (
    error.code === 'invalid-request' ||
    error.code === 'invalid-settings' ||
    error.code === 'invalid-workspace' ||
    error.code === 'invalid-offset' ||
    error.code === 'not-a-repository'
  ) {
    return 400;
  }
  if (error.code === 'workspace-not-found') return 404;
  if (error.code === 'cancelled') return 499;
  if (error.code === 'storage-error' || error.code === 'workspace-unavailable') return 500;
  return 502;
}

function errorResponse(error: unknown): Response {
  return jsonResponse(errorStatus(error), { ok: false, error: publicError(error) });
}

function guarded(ctx: Context, label: string, handler: RouteHandler): RouteHandler {
  return async (request: Request): Promise<Response> => {
    try {
      return await handler(request);
    } catch (error) {
      if (!(error instanceof GitError)) {
        const message = error instanceof Error ? error.message : String(error);
        ctx.logger?.warn?.(`git-history: ${label} route failed: ${message}`);
      }
      return errorResponse(error);
    }
  };
}

function requestUrl(request: Request): URL {
  try {
    return new URL(request.url, 'http://dsh.local');
  } catch {
    throw new GitError('The request URL is invalid.', { code: 'invalid-request' });
  }
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new GitError('The request body must be JSON.', { code: 'invalid-request' });
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new GitError('The request body must be a JSON object.', { code: 'invalid-request' });
  }
  return body as Record<string, unknown>;
}

async function handleState(ctx: Context, directory: string, request: Request): Promise<Response> {
  const runner = getRunner(ctx);
  const [settings, workspaces] = await Promise.all([
    readSettings(directory),
    workspaceEntries(ctx, runner, request.signal),
  ]);
  return okResponse({ settings, workspaces });
}

async function handleGetSettings(directory: string): Promise<Response> {
  return okResponse({ settings: await readSettings(directory) });
}

async function handleSaveSettings(directory: string, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const settings = await updateSettings(directory, body.settings);
  return okResponse({ settings });
}

async function handleCommits(ctx: Context, directory: string, request: Request): Promise<Response> {
  const url = requestUrl(request);
  const workspace = findWorkspace(ctx, url.searchParams.get('workspaceId') ?? '');
  const offsetText = url.searchParams.get('offset') ?? '0';
  if (!OFFSET_PATTERN.test(offsetText)) {
    throw new GitError('The offset parameter is not valid.', { code: 'invalid-offset' });
  }
  const offset = Number(offsetText);
  const runner = getRunner(ctx);
  const root = await assertRepository(runner, workspace.path, request.signal);
  const settings = await readSettings(directory);
  const limit = offset === 0 ? settings.initialLoadSize : settings.loadMoreSize;
  const page = await readRepository(runner, workspace.path, {
    offset,
    limit,
    signal: request.signal,
  });
  return okResponse({
    workspace,
    root,
    offset,
    limit,
    settings,
    ...page,
  });
}

/**
 * Build the Host routes. Exported so tests can exercise the handlers against
 * a temporary settings directory without touching the real profile.
 * @param ctx - Host context.
 * @param directory - directory from settingsDirectory().
 * @returns the Host route table.
 */
export function createRoutes(ctx: Context, directory: string = settingsDirectory()): ConnectionFetchRoute[] {
  return [
    {
      path: ROUTES.state,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'state', (request) => handleState(ctx, directory, request)),
    },
    {
      path: ROUTES.settings,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'settings', (request) =>
        request.method === 'POST' ? handleSaveSettings(directory, request) : handleGetSettings(directory),
      ),
    },
    {
      path: ROUTES.commits,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'commits', (request) => handleCommits(ctx, directory, request)),
    },
  ];
}

/**
 * Register the Host routes. If the profile has no authenticated Fetch
 * registry, the row stays active but reports that the routes were not
 * registered instead of throwing during composition.
 * @param ctx - Host context.
 */
export function apply(ctx: Context): void {
  if (ctx.connection === undefined || typeof ctx.connection.fetch?.register !== 'function') {
    ctx.logger?.warn?.('git-history: connection.fetch is unavailable; the Git History routes were not registered');
    return;
  }
  for (const route of createRoutes(ctx)) {
    ctx.effect(() => ctx.connection.fetch.register(route), `git-history: ${route.path}`);
  }
}
