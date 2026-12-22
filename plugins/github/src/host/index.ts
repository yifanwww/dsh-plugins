/**
 * Host half of @dshai/github.
 *
 * The Host is the only half that talks to GitHub. It reads the configured
 * repository list from a plugin-owned file, runs the GitHub CLI (`gh`) on the
 * Host through DSH's subprocess service, and answers four authenticated
 * routes for the browser half. `gh` uses its own stored sign-in, so no token
 * reaches the page or the plugin, and the routes only read Issues and Pull
 * requests.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';

import {
  GH_HOST,
  GitHubError,
  MAX_REPOSITORIES,
  assertState,
  createGhRunner,
  createGitHubClient,
  fetchItemDetail,
  fetchItems,
  fetchViewer,
  firstGhDiagnostic,
  normalizeRepository,
  parseRepositories,
  publicError,
  type GitHubClient,
} from './github.js';

export const name = 'github';

/** The authenticated Fetch registry is the browser-to-Host channel. */
export const inject = ['connection'];

/** Browser-callable Host routes. */
export const ROUTES = Object.freeze({
  state: '/api/dsh-plugin-github/state',
  settings: '/api/dsh-plugin-github/settings',
  items: '/api/dsh-plugin-github/items',
  detail: '/api/dsh-plugin-github/detail',
});

const STORAGE_NAMESPACE = 'dsh-plugin-github';
const CONFIG_FILE = 'config.json';
const ONE_NUMBER = /^[1-9][0-9]{0,9}$/;

type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;
type RouteHandler = (request: Request) => Promise<Response>;
type GhStatusValue = 'ready' | 'unauthenticated' | 'missing' | 'unavailable';

interface GhState {
  status: GhStatusValue;
  message: string | null;
  signIn: string | null;
}

interface StatePayload {
  configured: boolean;
  repositories: string[];
  gh: GhState;
}

/**
 * Directory holding the plugin's non-secret settings.
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns the storage directory.
 */
export function configDirectory(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  const dshHome = typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME : join(home, '.dsh');
  return join(dshHome, 'storages', STORAGE_NAMESPACE);
}

/**
 * Read the configured repositories. Missing or malformed storage behaves like
 * an empty list so the setup form can replace it.
 * @param directory - directory from configDirectory().
 * @returns normalized repositories.
 */
export async function readStoredRepositories(directory: string): Promise<string[]> {
  try {
    const raw = await readFile(join(directory, CONFIG_FILE), 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const list =
      parsed !== null && typeof parsed === 'object' && 'repositories' in parsed && Array.isArray(parsed.repositories)
        ? parsed.repositories
        : [];
    return parseRepositories(list).repositories;
  } catch {
    return [];
  }
}

/**
 * Persist the repository list atomically.
 * @param directory - directory from configDirectory().
 * @param repositories - normalized repositories.
 * @returns the written list.
 */
export async function writeStoredRepositories(directory: string, repositories: unknown): Promise<string[]> {
  const normalized = parseRepositories(repositories).repositories;
  const file = join(directory, CONFIG_FILE);
  const temporary = `${file}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(temporary, `${JSON.stringify({ repositories: normalized }, null, 2)}\n`, { mode: 0o600 });
    await rename(temporary, file);
  } catch {
    await unlink(temporary).catch(() => {});
    throw new GitHubError('Could not write the GitHub plugin settings.', { code: 'storage-error' });
  }
  return normalized;
}

function getSubprocess(ctx: Context): SubprocessLike | undefined {
  try {
    const service: unknown = typeof ctx.get === 'function' ? ctx.get('subprocess') : undefined;
    return service as SubprocessLike | undefined;
  } catch {
    return undefined;
  }
}

/**
 * Probe the GitHub CLI sign-in for github.com.
 *
 * `gh auth status --hostname github.com` exits 0 when the CLI is signed in.
 * Any other exit status reports the first diagnostic line and the sign-in
 * command; a CLI that cannot be found or started reports why.
 *
 * @param ctx - Host context carrying the optional subprocess service.
 * @returns the status, diagnostic, and sign-in command for the panel.
 */
async function probeGh(ctx: Context): Promise<GhState> {
  let runner;
  try {
    runner = createGhRunner(getSubprocess(ctx));
  } catch (error) {
    return {
      status: 'unavailable',
      message: error instanceof GitHubError ? error.message : 'The DSH subprocess service is unavailable.',
      signIn: null,
    };
  }

  try {
    const output = await runner(['auth', 'status', '--hostname', GH_HOST]);
    if (output.exitCode === 0) return { status: 'ready', message: null, signIn: null };
    return {
      status: 'unauthenticated',
      message: firstGhDiagnostic(output) ?? 'The GitHub CLI is not signed in.',
      signIn: `gh auth login --hostname ${GH_HOST}`,
    };
  } catch (error) {
    if (error instanceof GitHubError) {
      return {
        status: error.code === 'gh-missing' ? 'missing' : 'unavailable',
        message: error.message,
        signIn: null,
      };
    }
    return { status: 'unavailable', message: 'The GitHub CLI could not be started.', signIn: null };
  }
}

/**
 * Create the GitHub client for one route call.
 * @param ctx - Host context carrying the subprocess service.
 * @param signal - cancellation of the browser request.
 * @returns the client that runs `gh api` for each read.
 */
function createGhClient(ctx: Context, signal: AbortSignal): GitHubClient {
  return createGitHubClient(createGhRunner(getSubprocess(ctx)), { signal });
}

async function statePayload(ctx: Context, directory: string): Promise<StatePayload> {
  const repositories = await readStoredRepositories(directory);
  const gh = await probeGh(ctx);
  return {
    configured: gh.status === 'ready' && repositories.length > 0,
    repositories,
    gh,
  };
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

function errorResponse(error: unknown): Response {
  let status = 500;
  if (error instanceof GitHubError) {
    if (
      [
        'invalid-request',
        'invalid-settings',
        'invalid-repositories',
        'invalid-repo',
        'invalid-number',
        'invalid-state',
        'too-many-repositories',
        'repositories-missing',
      ].includes(error.code)
    ) {
      status = 400;
    } else if (
      [
        'gh-missing',
        'gh-unavailable',
        'gh-unauthenticated',
        'gh-timeout',
        'gh-output-too-large',
        'forbidden',
        'not-found',
        'rate-limited',
        'github-error',
      ].includes(error.code)
    ) {
      status = 502;
    }
  }
  return jsonResponse(status, { ok: false, error: publicError(error) });
}

function guarded(ctx: Context, label: string, handler: RouteHandler): RouteHandler {
  return async (request: Request): Promise<Response> => {
    try {
      return await handler(request);
    } catch (error) {
      if (!(error instanceof GitHubError)) {
        const message = error instanceof Error ? error.message : String(error);
        ctx.logger?.warn?.(`github: ${label} route failed: ${message}`);
      }
      return errorResponse(error);
    }
  };
}

function requestUrl(request: Request): URL {
  try {
    return new URL(request.url, 'http://dsh.local');
  } catch {
    throw new GitHubError('The request URL is invalid.', { code: 'invalid-request' });
  }
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new GitHubError('The request body must be JSON.', { code: 'invalid-request' });
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new GitHubError('The request body must be a JSON object.', { code: 'invalid-request' });
  }
  return body as Record<string, unknown>;
}

function parseSettingsRepositories(value: unknown): string[] {
  if (typeof value !== 'string' && !Array.isArray(value)) {
    throw new GitHubError('The settings request needs a repositories value.', { code: 'invalid-settings' });
  }
  const parsed = parseRepositories(value);
  if (parsed.invalid.length > 0) {
    throw new GitHubError('Some repositories are not valid.', {
      code: 'invalid-repositories',
      invalid: parsed.invalid,
    });
  }
  if (parsed.tooMany) {
    throw new GitHubError(`At most ${MAX_REPOSITORIES} repositories are supported.`, { code: 'too-many-repositories' });
  }
  return parsed.repositories;
}

async function handleState(ctx: Context, directory: string): Promise<Response> {
  return okResponse(await statePayload(ctx, directory));
}

async function handleSettings(ctx: Context, directory: string, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const repositories = parseSettingsRepositories(body.repositories);
  await writeStoredRepositories(directory, repositories);
  const gh = await probeGh(ctx);
  return okResponse({
    configured: gh.status === 'ready' && repositories.length > 0,
    repositories,
    gh,
  });
}

async function handleItems(ctx: Context, directory: string, request: Request): Promise<Response> {
  const url = requestUrl(request);
  const state = url.searchParams.get('state') ?? 'open';
  assertState(state);

  let repositories = await readStoredRepositories(directory);
  if (repositories.length === 0) {
    throw new GitHubError('No repositories are configured.', { code: 'repositories-missing' });
  }
  const requestedText = url.searchParams.get('repo');
  if (requestedText !== null) {
    const requested = normalizeRepository(requestedText);
    if (requested === undefined) {
      throw new GitHubError('The repository parameter is not valid.', { code: 'invalid-repo' });
    }
    const configured = repositories.find((entry) => entry.toLowerCase() === requested.toLowerCase());
    if (configured === undefined) {
      throw new GitHubError('That repository is not configured.', { code: 'invalid-repo' });
    }
    repositories = [configured];
  }

  const client = createGhClient(ctx, request.signal);
  const viewer = await fetchViewer(client);
  const list = await fetchItems(client, repositories, state, viewer);
  return okResponse({ viewer: viewer?.login ?? null, ...list, fetchedAt: new Date().toISOString() });
}

async function handleDetail(ctx: Context, directory: string, request: Request): Promise<Response> {
  const url = requestUrl(request);
  const requested = normalizeRepository(url.searchParams.get('repo') ?? '');
  if (requested === undefined) {
    throw new GitHubError('The repository parameter is not valid.', { code: 'invalid-repo' });
  }
  const numberText = url.searchParams.get('number') ?? '';
  if (!ONE_NUMBER.test(numberText)) {
    throw new GitHubError('The item number is not valid.', { code: 'invalid-number' });
  }

  const repositories = await readStoredRepositories(directory);
  const configured = repositories.find((entry) => entry.toLowerCase() === requested.toLowerCase());
  if (configured === undefined) {
    throw new GitHubError('That repository is not configured.', { code: 'invalid-repo' });
  }

  const client = createGhClient(ctx, request.signal);
  const detail = await fetchItemDetail(client, configured, Number(numberText));
  return okResponse(detail);
}

/**
 * Register the Host routes. If the profile has no authenticated Fetch
 * registry, the row stays active but reports that the routes were not
 * registered instead of throwing during composition.
 * @param ctx - Host context.
 */
export function apply(ctx: Context): void {
  if (ctx.connection === undefined || typeof ctx.connection.fetch?.register !== 'function') {
    ctx.logger?.warn?.('github: connection.fetch is unavailable; the GitHub routes were not registered');
    return;
  }

  const directory = configDirectory();
  const routes: ConnectionFetchRoute[] = [
    {
      path: ROUTES.state,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'state', () => handleState(ctx, directory)),
    },
    {
      path: ROUTES.settings,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'settings', (request) => handleSettings(ctx, directory, request)),
    },
    {
      path: ROUTES.items,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'items', (request) => handleItems(ctx, directory, request)),
    },
    {
      path: ROUTES.detail,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'detail', (request) => handleDetail(ctx, directory, request)),
    },
  ];

  for (const route of routes) {
    ctx.effect(() => ctx.connection.fetch.register(route), `github: ${route.path}`);
  }
}
