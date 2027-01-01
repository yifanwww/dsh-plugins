/**
 * Host half of @dshai/github.
 *
 * The Host is the only half that talks to GitHub. It reads the configured
 * repository list from a plugin-owned file, runs the GitHub CLI (`gh`) on the
 * Host through DSH's subprocess service, and answers authenticated routes
 * for the browser half. `gh` uses its own stored sign-in, so no token
 * reaches the page or the plugin, and the routes only read Issues and Pull
 * requests. The activation also keeps the page's current view in memory
 * until the plugin is disabled.
 */

import { homedir } from 'node:os';

import type { Context } from '@deepseek-ai/cordis';
import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection';
import { createRouteGuard, getSubprocess, jsonResponse, okResponse, readJsonBody, requestUrl } from '@dshai/host/http';
import { readSettingsFile, storageDirectory, writeSettingsFile } from '@dshai/host/storage';

import { emptyGitHubViewMemory, normalizeGitHubViewMemory, type GitHubViewMemory } from '../shared/view-memory.js';
import {
  GH_HOST,
  GitHubError,
  MAX_REPOSITORIES,
  assertState,
  createGhRunner,
  createGitHubClient,
  fetchItemDetail,
  fetchItems,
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
  view: '/api/dsh-plugin-github/view',
});

const STORAGE_NAMESPACE = 'dsh-plugin-github';
const ONE_NUMBER = /^[1-9][0-9]{0,9}$/;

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
  return storageDirectory(STORAGE_NAMESPACE, env, home);
}

/**
 * Read the configured repositories. Missing or malformed storage behaves like
 * an empty list so the setup form can replace it.
 * @param directory - directory from configDirectory().
 * @returns normalized repositories.
 */
export async function readStoredRepositories(directory: string): Promise<string[]> {
  const parsed = await readSettingsFile(directory);
  const list =
    parsed !== null && typeof parsed === 'object' && 'repositories' in parsed && Array.isArray(parsed.repositories)
      ? parsed.repositories
      : [];
  return parseRepositories(list).repositories;
}

/**
 * Persist the repository list atomically.
 * @param directory - directory from configDirectory().
 * @param repositories - normalized repositories.
 * @returns the written list.
 */
export async function writeStoredRepositories(directory: string, repositories: unknown): Promise<string[]> {
  const normalized = parseRepositories(repositories).repositories;
  try {
    await writeSettingsFile(directory, { repositories: normalized });
  } catch {
    throw new GitHubError('Could not write the GitHub plugin settings.', { code: 'storage-error' });
  }
  return normalized;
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

function invalidRequest(message: string): GitHubError {
  return new GitHubError(message, { code: 'invalid-request' });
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
  const body = await readJsonBody(request, invalidRequest);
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
  const url = requestUrl(request, invalidRequest);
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
  const list = await fetchItems(client, repositories, state);
  return okResponse({ ...list, fetchedAt: new Date().toISOString() });
}

async function handleDetail(ctx: Context, directory: string, request: Request): Promise<Response> {
  const url = requestUrl(request, invalidRequest);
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
  const guard = createRouteGuard(ctx, {
    name: 'github',
    isExpectedError: (error) => error instanceof GitHubError,
    errorResponse,
  });
  let viewMemory: GitHubViewMemory = emptyGitHubViewMemory();
  const routes: ConnectionFetchRoute[] = [
    {
      path: ROUTES.state,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guard('state', () => handleState(ctx, directory)),
    },
    {
      path: ROUTES.settings,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: guard('settings', (request) => handleSettings(ctx, directory, request)),
    },
    {
      path: ROUTES.items,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guard('items', (request) => handleItems(ctx, directory, request)),
    },
    {
      path: ROUTES.detail,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guard('detail', (request) => handleDetail(ctx, directory, request)),
    },
    {
      path: ROUTES.view,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: guard('view', async (request) => {
        if (request.method === 'GET') return okResponse({ view: viewMemory });
        const body = await readJsonBody(request, invalidRequest);
        const view = normalizeGitHubViewMemory(body.view);
        if (view === null) throw invalidRequest('The view memory is not valid.');
        viewMemory = view;
        return okResponse({ view });
      }),
    },
  ];

  for (const route of routes) {
    ctx.effect(() => ctx.connection.fetch.register(route), `github: ${route.path}`);
  }
}
