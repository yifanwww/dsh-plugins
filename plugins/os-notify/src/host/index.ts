/**
 * Host half of @dshai/os-notify.
 *
 * A single durable file, `$DSH_HOME/storages/dsh-plugin-os-notify/config.json`,
 * holds the notification settings so the Web page and the Desktop window read
 * the same values and the file can be copied to another machine. The browser
 * half saves through one authenticated exact-Fetch route; nothing on the Host
 * shows a notification itself, so this half owns storage only.
 *
 * The route lives on `ctx.connection.fetch`, the authenticated registry: a
 * plain `webServer` route would answer unauthenticated callers.
 */
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-connection';
import { CONFIG_FILE, readSettingsFile, storageDirectory, writeSettingsFile } from '@dshai/host/storage';
import { FOCUS_ROUTE, createFocusHandler } from './focus.js';

export { FOCUS_ROUTE } from './focus.js';

export const name = 'os-notify';

/** Wait for the authenticated Fetch registry before registering the route. */
export const inject = ['connection'];

/** The route the browser half reads and writes. */
export const ROUTE = '/api/dsh-plugin-os-notify/config';

const STORAGE_NAMESPACE = 'dsh-plugin-os-notify';
const LEGACY_STORAGE_NAMESPACE = 'dsh-plugin-notify';

/** The complete notification settings shared with the browser face. */
export interface NotificationConfig {
  turnEnd: boolean;
  approval: boolean;
  whenFocused: boolean;
  includeSubagents: boolean;
  sound: boolean;
}

/**
 * Settings and their defaults. Every key is a boolean. `whenFocused` is the one
 * opt-in that lifts the default rule of staying quiet while the user is already
 * looking at the app.
 */
export const DEFAULT_CONFIG: Readonly<NotificationConfig> = Object.freeze({
  turnEnd: true,
  approval: true,
  whenFocused: false,
  includeSubagents: false,
  sound: true,
});

/**
 * Storage directory for this plugin's settings.
 *
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns the directory holding `config.json`.
 */
export function configDirectory(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  return storageDirectory(STORAGE_NAMESPACE, env, home);
}

/**
 * Directories read once as a fallback, for settings written before the plugin
 * was renamed. `dsh-plugin-notify` is shared by this plugin's earlier name and
 * the third-party package; `normalizeConfig` understands both schemas.
 *
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns candidate directories, in read order.
 */
export function legacyConfigDirectories(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string[] {
  return [storageDirectory(LEGACY_STORAGE_NAMESPACE, env, home)];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

/**
 * Coerce one stored or posted value into the complete settings object.
 *
 * A missing or non-boolean key falls back to its default. The earlier
 * third-party plugin of the same name stored its triggers under `triggers`, so
 * its `turnEnd` / `approval` choices carry over instead of resetting.
 *
 * @param value - parsed JSON from the file or request body.
 * @returns the normalized settings.
 */
export function normalizeConfig(value: unknown): NotificationConfig {
  const source: Record<string, unknown> = isRecord(value) ? value : {};
  const legacy = isRecord(source.triggers) ? source.triggers : undefined;
  const flag = (key: keyof NotificationConfig, inherited: unknown, fallback: boolean): boolean => {
    if (typeof source[key] === 'boolean') return source[key];
    if (typeof inherited === 'boolean') return inherited;
    return fallback;
  };
  // The earlier switch stored the opposite of today's `whenFocused`: "only
  // when unfocused" on meant "quiet while focused" off. A file or a request
  // that still carries that key keeps the behavior it asked for.
  const whenFocused =
    typeof source.whenFocused === 'boolean'
      ? source.whenFocused
      : typeof source.onlyWhenUnfocused === 'boolean'
        ? !source.onlyWhenUnfocused
        : DEFAULT_CONFIG.whenFocused;
  return {
    turnEnd: flag('turnEnd', legacy?.turnEnd, DEFAULT_CONFIG.turnEnd),
    approval: flag('approval', legacy?.approval, DEFAULT_CONFIG.approval),
    whenFocused,
    includeSubagents: flag('includeSubagents', undefined, DEFAULT_CONFIG.includeSubagents),
    sound: flag('sound', undefined, DEFAULT_CONFIG.sound),
  };
}

/**
 * Read the settings file, falling back to the defaults for any problem.
 *
 * @param directory - directory from `configDirectory()`.
 * @returns the normalized settings; never throws.
 */
export async function readConfig(
  directory: string,
  legacyDirectories: readonly string[] = [],
): Promise<NotificationConfig> {
  for (const candidate of [directory, ...legacyDirectories]) {
    const stored = await readSettingsFile(candidate);
    if (stored !== undefined) return normalizeConfig(stored);
  }
  return { ...DEFAULT_CONFIG };
}

/**
 * Write the settings atomically: a sibling temporary file, then a rename, so a
 * crash or a concurrent reader never sees a half-written JSON document.
 *
 * @param directory - directory from `configDirectory()`.
 * @param value - candidate settings; normalized before writing.
 * @returns the settings that were persisted.
 */
export async function writeConfig(directory: string, value: unknown): Promise<NotificationConfig> {
  const config = normalizeConfig(value);
  await writeSettingsFile(directory, config);
  return config;
}

/** One JSON response with the headers route clients expect. */
function respond(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/**
 * Register the settings route. A profile without the Connection service keeps
 * the row active but cannot serve settings, which the browser half reports as a
 * load failure instead of silently losing writes.
 *
 * @param ctx - Host context carrying `connection`.
 */
export function apply(ctx: Context): void {
  if (ctx.connection === undefined || typeof ctx.connection.fetch?.register !== 'function') {
    ctx.logger?.warn?.('os-notify: connection.fetch is unavailable; the settings route was not registered');
    return;
  }
  const directory = configDirectory();
  const legacyDirectories = legacyConfigDirectories();
  const file = join(directory, CONFIG_FILE);

  const handle = async (request: Request): Promise<Response> => {
    try {
      if (request.method === 'GET') {
        return respond(200, { ok: true, config: await readConfig(directory, legacyDirectories), file });
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return respond(400, { ok: false, code: 'invalid-body', error: 'the request body is not JSON' });
      }
      if (!isRecord(body) || !isRecord(body.config)) {
        return respond(400, { ok: false, code: 'invalid-body', error: 'the request body needs a config object' });
      }
      return respond(200, { ok: true, config: await writeConfig(directory, body.config), file });
    } catch (error) {
      const message = String((error as { readonly message?: unknown } | null | undefined)?.message ?? error);
      ctx.logger?.warn?.(`os-notify: serving ${ROUTE} failed: ${message}`);
      return respond(500, { ok: false, code: 'storage-failed', error: message });
    }
  };

  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE,
        methods: ['GET', 'POST'],
        requestBody: 'buffered',
        fetch: handle,
      }),
    'os-notify: settings route',
  );

  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: FOCUS_ROUTE,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createFocusHandler(),
      }),
    'os-notify: window focus route',
  );
}
