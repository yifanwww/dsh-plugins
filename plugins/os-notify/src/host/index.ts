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
import { spawn } from 'node:child_process';
import type { SpawnOptions } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-connection';

export const name = 'os-notify';

/** Wait for the authenticated Fetch registry before registering the route. */
export const inject = ['connection'];

/** The route the browser half reads and writes. */
export const ROUTE = '/api/dsh-plugin-os-notify/config';

/** The route the browser half calls to wake a minimized or covered Desktop window. */
export const FOCUS_ROUTE = '/api/dsh-plugin-os-notify/focus-window';

const CONFIG_FILE = 'config.json';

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
 * @param dshHome - `DSH_HOME`, or `~/.dsh` when unset.
 * @returns the directory holding `config.json`.
 */
export function configDirectory(dshHome: string = process.env.DSH_HOME ?? join(homedir(), '.dsh')): string {
  return join(dshHome, 'storages', 'dsh-plugin-os-notify');
}

/**
 * Directories read once as a fallback, for settings written before the plugin
 * was renamed. `dsh-plugin-notify` is shared by this plugin's earlier name and
 * the third-party package; `normalizeConfig` understands both schemas.
 *
 * @param dshHome - `DSH_HOME`, or `~/.dsh` when unset.
 * @returns candidate directories, in read order.
 */
export function legacyConfigDirectories(dshHome: string = process.env.DSH_HOME ?? join(homedir(), '.dsh')): string[] {
  return [join(dshHome, 'storages', 'dsh-plugin-notify')];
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
    try {
      const raw = await readFile(join(candidate, CONFIG_FILE), 'utf8');
      return normalizeConfig(JSON.parse(raw));
    } catch {
      // A missing or unreadable candidate falls through to the next one.
    }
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
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, CONFIG_FILE);
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, file);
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

/** The small part of a spawned process this module uses. */
interface FocusProcess {
  on(event: 'error', listener: () => void): unknown;
  unref(): void;
}

type FocusSpawner = (command: string, args: readonly string[], options: SpawnOptions) => FocusProcess;

/** The executable and environment for one Desktop single-instance handoff. */
export interface DesktopFocusLaunch {
  readonly executable: string;
  readonly environment: NodeJS.ProcessEnv;
}

/**
 * Build the second-instance launch used to surface the running Desktop window.
 *
 * DSH Desktop starts its Host as the Electron executable in Node mode, so the
 * Host's `process.execPath` is the app executable. Removing
 * `ELECTRON_RUN_AS_NODE` makes the relaunch a normal app instance instead of
 * another windowless Host. It cannot acquire the running app's single-instance
 * lock and exits; the primary instance then receives Electron's
 * `second-instance` event and runs its existing focus-primary-window handler.
 *
 * Web and CLI Hosts must not launch anything. A development shell is also
 * excluded because its private data directory may not share the primary lock.
 *
 * @param environment - the Host environment.
 * @param executable - the executable to relaunch.
 * @returns the launch, or undefined outside a packaged Desktop Host.
 */
export function desktopFocusLaunch(
  environment: NodeJS.ProcessEnv = process.env,
  executable: string = process.execPath,
): DesktopFocusLaunch | undefined {
  if (environment.ELECTRON_RUN_AS_NODE !== '1' || environment.DSH_DESKTOP_DEV_APP === '1') return undefined;
  const next: NodeJS.ProcessEnv = { ...environment };
  for (const key of Object.keys(next)) {
    if (key.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete next[key];
  }
  return { executable, environment: next };
}

/**
 * Start one detached second app instance without waiting for it.
 *
 * @param environment - the Host environment.
 * @param executable - the executable to relaunch.
 * @param spawnProcess - process launcher, injectable for tests.
 * @returns whether the launch was started.
 */
export function requestDesktopFocus(
  environment: NodeJS.ProcessEnv = process.env,
  executable: string = process.execPath,
  spawnProcess: FocusSpawner = spawn,
): boolean {
  const launch = desktopFocusLaunch(environment, executable);
  if (launch === undefined) return false;
  try {
    const child = spawnProcess(launch.executable, [], {
      env: launch.environment,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    // Spawn failures arrive asynchronously; without a listener they would take
    // down the Host. Focus is best effort, so a failed launch stays silent.
    child.on('error', () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

/**
 * Create the authenticated endpoint that asks the Desktop shell to surface its
 * main window. The browser half only calls it from Desktop after a notification
 * click, while it is still unfocused.
 *
 * @param focus - the launch operation; injectable for tests.
 * @returns the POST handler.
 */
export function createFocusHandler(
  focus: () => boolean = requestDesktopFocus,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') {
      return respond(405, { ok: false, code: 'method-not-allowed', error: 'the focus route expects POST' });
    }
    try {
      if (!focus()) {
        return respond(503, {
          ok: false,
          code: 'desktop-unavailable',
          error: 'window focus is only available from DSH Desktop',
        });
      }
      return respond(202, { ok: true });
    } catch (error) {
      const message = String((error as { readonly message?: unknown } | null | undefined)?.message ?? error);
      return respond(503, { ok: false, code: 'focus-failed', error: message });
    }
  };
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
