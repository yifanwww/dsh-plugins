/**
 * Host half of dsh-plugin-github.
 *
 * The Host is the only half that talks to GitHub. It reads the token from the
 * DSH credential store, falling back to GITHUB_TOKEN / GH_TOKEN in the Host
 * environment and then to a signed-in gh CLI; it reads the configured
 * repository list from a plugin-owned file and answers four authenticated
 * routes for the browser half. The token never reaches the page, and the
 * routes only read Issues and Pull requests.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import {
  GitHubError,
  MAX_REPOSITORIES,
  TOKEN_RECORD_KEY,
  assertState,
  createGitHubClient,
  environmentToken,
  fetchItemDetail,
  fetchItems,
  fetchViewer,
  normalizeRepository,
  parseRepositories,
  publicError,
  tokenFromRecord,
  validateToken,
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

/**
 * Directory holding the plugin's non-secret settings.
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns the storage directory.
 */
export function configDirectory(env = process.env, home = homedir()) {
  const dshHome = typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME : join(home, '.dsh');
  return join(dshHome, 'storages', STORAGE_NAMESPACE);
}

/**
 * Read the configured repositories. Missing or malformed storage behaves like
 * an empty list so the setup form can replace it.
 * @param directory - directory from configDirectory().
 * @returns normalized repositories.
 */
export async function readStoredRepositories(directory) {
  try {
    const raw = await readFile(join(directory, CONFIG_FILE), 'utf8');
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed?.repositories) ? parsed.repositories : [];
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
export async function writeStoredRepositories(directory, repositories) {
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

function getCredentials(ctx) {
  try {
    return typeof ctx.get === 'function' ? ctx.get('credentials') : undefined;
  } catch {
    return undefined;
  }
}

function getSubprocess(ctx) {
  try {
    return typeof ctx.get === 'function' ? ctx.get('subprocess') : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Read the token of the GitHub CLI's signed-in github.com account.
 *
 * Only `gh auth token` is used: GitHub requests still go directly to the REST
 * API, so a fine-grained token need not satisfy the GraphQL/check permissions
 * that a gh-driven integration would ask for. The child is started through
 * DSH's subprocess service, whose scrubbed environment keeps GH_TOKEN and
 * GITHUB_TOKEN (and other harness secrets) away from the child, and whose
 * stdin is closed so an expired login cannot prompt interactively.
 *
 * @param ctx - Host context carrying the optional subprocess service.
 * @returns the gh token, or undefined when gh is missing, signed out, or slow.
 */
async function readGhToken(ctx) {
  const subprocess = getSubprocess(ctx);
  if (
    subprocess === undefined ||
    typeof subprocess.resolveExecutable !== 'function' ||
    typeof subprocess.spawn !== 'function'
  ) {
    return undefined;
  }

  let executable;
  try {
    executable = await subprocess.resolveExecutable('gh');
  } catch {
    return undefined;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const handle = subprocess.spawn({
      argv: [executable, 'auth', 'token', '--hostname', 'github.com'],
      cwd: homedir(),
      stdio: {
        stdin: 'ignore',
        stdout: { maxBytes: 64 * 1024 },
        stderr: { maxBytes: 64 * 1024 },
      },
      graceMs: 2000,
      env: { GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', NO_COLOR: '1' },
      signal: controller.signal,
    });
    const outcome = await handle.done;
    if (outcome.exitCode !== 0) return undefined;
    return validateToken(handle.collected.stdout?.readFrom(0)?.text ?? '');
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolve the token without ever exposing it to the browser.
 * @param ctx - Host context.
 * @param env - Host environment for the fallback token.
 * @returns credentials service, token, and its source.
 */
async function readAuth(ctx, env) {
  const credentials = getCredentials(ctx);
  let stored;
  if (credentials !== undefined) {
    let record;
    try {
      record = await credentials.readRecord(TOKEN_RECORD_KEY);
    } catch {
      throw new GitHubError('Could not read the DSH credential store.', { code: 'credentials-error' });
    }
    stored = tokenFromRecord(record);
  }
  if (stored !== undefined) {
    return { credentials, token: stored, source: 'stored' };
  }
  const envToken = environmentToken(env);
  if (envToken !== undefined) {
    return { credentials, token: envToken.token, source: envToken.source };
  }
  const ghToken = await readGhToken(ctx);
  if (ghToken !== undefined) {
    return { credentials, token: ghToken, source: 'gh' };
  }
  return { credentials, token: undefined, source: null };
}

async function statePayload(ctx, directory, env) {
  const repositories = await readStoredRepositories(directory);
  const auth = await readAuth(ctx, env);
  return {
    configured: auth.source !== null && repositories.length > 0,
    repositories,
    token: {
      configured: auth.source !== null,
      source: auth.source,
      canStore: auth.credentials !== undefined,
    },
  };
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function okResponse(payload = {}) {
  return jsonResponse(200, { ok: true, ...payload });
}

function errorResponse(error) {
  let status = 500;
  if (error instanceof GitHubError) {
    if (
      [
        'invalid-request',
        'invalid-settings',
        'invalid-repositories',
        'invalid-token',
        'invalid-repo',
        'invalid-number',
        'invalid-state',
        'too-many-repositories',
        'token-missing',
        'repositories-missing',
      ].includes(error.code)
    ) {
      status = 400;
    } else if (
      [
        'token-unauthenticated',
        'forbidden',
        'not-found',
        'rate-limited',
        'network',
        'timeout',
        'github-error',
      ].includes(error.code)
    ) {
      status = 502;
    }
  }
  return jsonResponse(status, { ok: false, error: publicError(error) });
}

function guarded(ctx, label, handler) {
  return async (request) => {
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

function requestUrl(request) {
  try {
    return new URL(request.url, 'http://dsh.local');
  } catch {
    throw new GitHubError('The request URL is invalid.', { code: 'invalid-request' });
  }
}

async function readJsonBody(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new GitHubError('The request body must be JSON.', { code: 'invalid-request' });
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new GitHubError('The request body must be a JSON object.', { code: 'invalid-request' });
  }
  return body;
}

function parseSettingsRepositories(value) {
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

async function handleState(ctx, directory, env) {
  return okResponse(await statePayload(ctx, directory, env));
}

async function handleSettings(ctx, directory, env, request) {
  const body = await readJsonBody(request);
  const repositories = parseSettingsRepositories(body.repositories);

  let token;
  if (body.token !== undefined) {
    if (typeof body.token !== 'string') {
      throw new GitHubError('The token must be a string.', { code: 'invalid-token' });
    }
    if (body.clearToken === true) {
      throw new GitHubError('A token cannot be saved and cleared at the same time.', { code: 'invalid-settings' });
    }
    token = validateToken(body.token);
    if (token === undefined) {
      throw new GitHubError('The token is empty or contains characters that cannot be used.', {
        code: 'invalid-token',
      });
    }
  }
  const clearToken = body.clearToken === true;
  const tokenAction = token !== undefined || clearToken;

  const credentials = getCredentials(ctx);
  if (tokenAction && credentials === undefined) {
    throw new GitHubError('The DSH credential store is unavailable.', { code: 'credentials-unavailable' });
  }

  let source;
  if (token !== undefined) source = 'stored';
  else if (clearToken) source = environmentToken(env)?.source ?? null;
  else source = (await readAuth(ctx, env)).source;

  const previousRepositories = await readStoredRepositories(directory);
  await writeStoredRepositories(directory, repositories);
  if (tokenAction) {
    try {
      if (token !== undefined) {
        await credentials.modifyRecord(TOKEN_RECORD_KEY, async () => ({ kind: 'api-key', key: token }));
      } else {
        await credentials.deleteRecord(TOKEN_RECORD_KEY);
      }
    } catch {
      // Put the old repository list back when the credential write fails, so a
      // failed save does not leave a half-applied settings change.
      try {
        await writeStoredRepositories(directory, previousRepositories);
      } catch {
        // Best effort: the credential error is still the reported failure.
      }
      throw new GitHubError('Could not save the token in the DSH credential store.', { code: 'credentials-error' });
    }
  }

  return okResponse({
    configured: source !== null && repositories.length > 0,
    repositories,
    token: {
      configured: source !== null,
      source,
      canStore: credentials !== undefined,
    },
  });
}

async function handleItems(ctx, directory, env, request) {
  const url = requestUrl(request);
  const state = url.searchParams.get('state') ?? 'open';
  assertState(state);

  const repositories = await readStoredRepositories(directory);
  if (repositories.length === 0) {
    throw new GitHubError('No repositories are configured.', { code: 'repositories-missing' });
  }
  const auth = await readAuth(ctx, env);
  if (auth.token === undefined) {
    throw new GitHubError('No GitHub token is configured.', { code: 'token-missing' });
  }

  const client = createGitHubClient(auth.token, { signal: request.signal });
  const viewer = await fetchViewer(client);
  const list = await fetchItems(client, repositories, state, viewer);
  return okResponse({ viewer: viewer?.login ?? null, ...list, fetchedAt: new Date().toISOString() });
}

async function handleDetail(ctx, directory, env, request) {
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
  const auth = await readAuth(ctx, env);
  if (auth.token === undefined) {
    throw new GitHubError('No GitHub token is configured.', { code: 'token-missing' });
  }

  const client = createGitHubClient(auth.token, { signal: request.signal });
  const detail = await fetchItemDetail(client, configured, Number(numberText));
  return okResponse(detail);
}

/**
 * Register the Host routes. If the profile has no authenticated Fetch
 * registry, the row stays active but reports that the routes were not
 * registered instead of throwing during composition.
 * @param ctx - Host context.
 */
export function apply(ctx) {
  if (ctx.connection === undefined || typeof ctx.connection.fetch?.register !== 'function') {
    ctx.logger?.warn?.('github: connection.fetch is unavailable; the GitHub routes were not registered');
    return;
  }

  const directory = configDirectory();
  const env = process.env;
  const routes = [
    {
      path: ROUTES.state,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'state', () => handleState(ctx, directory, env)),
    },
    {
      path: ROUTES.settings,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'settings', (request) => handleSettings(ctx, directory, env, request)),
    },
    {
      path: ROUTES.items,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'items', (request) => handleItems(ctx, directory, env, request)),
    },
    {
      path: ROUTES.detail,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: guarded(ctx, 'detail', (request) => handleDetail(ctx, directory, env, request)),
    },
  ];

  for (const route of routes) {
    ctx.effect(() => ctx.connection.fetch.register(route), `github: ${route.path}`);
  }
}
