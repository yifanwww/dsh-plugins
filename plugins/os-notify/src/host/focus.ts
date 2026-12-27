/**
 * Host side of bringing DSH Desktop forward after a notification click.
 *
 * The renderer cannot restore a minimized or tray-hidden BrowserWindow, and
 * Electron exposes no plugin-facing focus call. Desktop registers the `dsh`
 * protocol and handles `dsh://open` by restoring and focusing its primary
 * window, so the Host asks the operating system to open that link.
 */
import { spawn } from 'node:child_process';
import type { SpawnOptions } from 'node:child_process';
import { jsonResponse } from '@dshai/host/http';

/** The authenticated route the browser half calls to surface the Desktop window. */
export const FOCUS_ROUTE = '/api/dsh-plugin-os-notify/focus-window';

/** The official Desktop deep link that restores and focuses the main window. */
const DESKTOP_OPEN_URL = 'dsh://open';

/** The small part of a spawned process this module uses. */
interface FocusProcess {
  on(event: 'error', listener: () => void): unknown;
  unref(): void;
}

type FocusSpawner = (command: string, args: readonly string[], options: SpawnOptions) => FocusProcess;

/** The executable, arguments and environment for one Desktop focus handoff. */
export interface DesktopFocusLaunch {
  readonly command: string;
  readonly args: readonly string[];
  readonly environment: NodeJS.ProcessEnv;
}

/**
 * Build the OS URL-opener launch that asks DSH Desktop to surface its window.
 *
 * Only a Host running in Desktop's Electron Node process qualifies: Web and
 * CLI Hosts must not launch anything, and other Electron embeddings have no
 * DSH Desktop protocol handler to call. A non-desktop DSH_PROFILE, when a
 * launcher supplies one, also excludes the route; the packaged Desktop Host
 * does not set that variable. The launcher must not inherit
 * `ELECTRON_RUN_AS_NODE`, or Windows and Linux would start the protocol
 * handler in Node mode instead of as the application.
 *
 * @param environment - the Host environment.
 * @param platform - the operating system to choose an opener for.
 * @returns the launch, or undefined outside a DSH Desktop Host.
 */
export function desktopFocusLaunch(
  environment: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): DesktopFocusLaunch | undefined {
  const values = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(environment)) values.set(key.toUpperCase(), value);
  if (values.get('ELECTRON_RUN_AS_NODE') !== '1') return undefined;
  const profile = values.get('DSH_PROFILE');
  if (profile !== undefined && profile !== '' && profile !== 'desktop') return undefined;

  const next: NodeJS.ProcessEnv = { ...environment };
  for (const key of Object.keys(next)) {
    if (key.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete next[key];
  }
  const launch = (command: string, args: readonly string[]): DesktopFocusLaunch => ({
    command,
    args,
    environment: next,
  });
  switch (platform) {
    case 'win32':
      return launch('cmd.exe', ['/d', '/c', 'start', '', DESKTOP_OPEN_URL]);
    case 'darwin':
      return launch('/usr/bin/open', [DESKTOP_OPEN_URL]);
    case 'linux':
      return launch('xdg-open', [DESKTOP_OPEN_URL]);
    default:
      return undefined;
  }
}

/**
 * Start one detached OS URL-opener process without waiting for it.
 *
 * @param environment - the Host environment.
 * @param platform - the operating system to choose an opener for.
 * @param spawnProcess - process launcher, injectable for tests.
 * @returns whether the launch was started.
 */
export function requestDesktopFocus(
  environment: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  spawnProcess: FocusSpawner = spawn,
): boolean {
  const launch = desktopFocusLaunch(environment, platform);
  if (launch === undefined) return false;
  try {
    const child = spawnProcess(launch.command, launch.args, {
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
 * Create the authenticated endpoint that asks DSH Desktop to surface its
 * window. The browser half calls it only from a Desktop page after a
 * notification click.
 *
 * @param focus - the launch operation; injectable for tests.
 * @returns the POST handler.
 */
export function createFocusHandler(
  focus: () => boolean = requestDesktopFocus,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') {
      return jsonResponse(405, { ok: false, code: 'method-not-allowed', error: 'the focus route expects POST' });
    }
    try {
      if (!focus()) {
        return jsonResponse(503, {
          ok: false,
          code: 'desktop-unavailable',
          error: 'window focus is only available from DSH Desktop',
        });
      }
      return jsonResponse(202, { ok: true });
    } catch (error) {
      const message = String((error as { readonly message?: unknown } | null | undefined)?.message ?? error);
      return jsonResponse(503, { ok: false, code: 'focus-failed', error: message });
    }
  };
}
