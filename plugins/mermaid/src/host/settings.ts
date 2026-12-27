/**
 * Mermaid theme settings persisted in `$DSH_HOME/storages/dsh-plugin-mermaid/config.json`.
 *
 * The browser reads and writes the settings through the authenticated Fetch
 * route below, so Web and Desktop clients using the same dsh home share one
 * choice. The profile's own configuration is never touched.
 */
import { homedir } from 'node:os';

import { readSettingsFile, storageDirectory, writeSettingsFile } from '@dshai/host-storage';

import { DEFAULT_SETTINGS, normalizeSettings, SETTINGS_ROUTE, type MermaidSettings } from '../shared/settings.js';
import { isThemePreset } from '../shared/theme.js';

const STORAGE_NAMESPACE = 'dsh-plugin-mermaid';

export type SettingsErrorCode = 'invalid-request' | 'invalid-settings' | 'storage-error';

/** Settings failures that map to a client-facing response. */
export class SettingsError extends Error {
  readonly code: SettingsErrorCode;

  constructor(message: string, code: SettingsErrorCode) {
    super(message);
    this.name = 'SettingsError';
    this.code = code;
  }
}

/** The authenticated Host route the browser calls. */
export interface SettingsRoute {
  readonly path: string;
  readonly methods: readonly string[];
  readonly requestBody: 'buffered';
  readonly fetch: (request: Request) => Promise<Response>;
}

/**
 * Storage directory for this plugin's non-secret settings.
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns the directory holding `config.json`.
 */
export function settingsDirectory(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  return storageDirectory(STORAGE_NAMESPACE, env, home);
}

/**
 * Validate a settings patch against the current values.
 * @param value - parsed `body.settings`.
 * @param current - complete settings read from storage.
 * @returns the complete next settings.
 */
export function validateSettingsPatch(value: unknown, current: MermaidSettings): MermaidSettings {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new SettingsError('The settings request needs a settings object.', 'invalid-settings');
  }
  const source = value as Record<string, unknown>;
  if (!Object.hasOwn(source, 'theme') || source.theme === undefined) return { ...current };
  if (!isThemePreset(source.theme)) {
    throw new SettingsError('theme must be a supported Mermaid theme preset.', 'invalid-settings');
  }
  return { ...current, theme: source.theme };
}

/**
 * Read the settings file, falling back to defaults for any problem.
 * @param directory - directory from settingsDirectory().
 * @returns normalized settings; never throws.
 */
export async function readSettings(directory: string): Promise<MermaidSettings> {
  return normalizeSettings(await readSettingsFile(directory));
}

/**
 * Write settings atomically after normalizing them.
 * @param directory - directory from settingsDirectory().
 * @param value - candidate settings.
 * @returns the settings that were persisted.
 */
export async function writeSettings(directory: string, value: unknown): Promise<MermaidSettings> {
  const settings = normalizeSettings(value);
  try {
    await writeSettingsFile(directory, settings);
  } catch {
    throw new SettingsError('Could not write the Mermaid settings.', 'storage-error');
  }
  return settings;
}

/**
 * Apply a validated patch on top of the stored settings and persist it.
 * @param directory - directory from settingsDirectory().
 * @param patch - partial settings from the browser.
 * @returns the complete persisted settings.
 */
export async function updateSettings(directory: string, patch: unknown): Promise<MermaidSettings> {
  const current = await readSettings(directory);
  const next = validateSettingsPatch(patch, current);
  return writeSettings(directory, next);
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

function errorResponse(error: unknown, warn?: (message: string) => void): Response {
  if (error instanceof SettingsError) {
    return jsonResponse(error.code === 'storage-error' ? 500 : 400, {
      ok: false,
      error: { code: error.code, message: error.message },
    });
  }
  const message = error instanceof Error ? error.message : String(error);
  warn?.(`mermaid: settings route failed: ${message}`);
  return jsonResponse(500, {
    ok: false,
    error: { code: 'internal', message: 'The Mermaid settings request failed.' },
  });
}

async function handleSettings(
  directory: string,
  request: Request,
  warn?: (message: string) => void,
): Promise<Response> {
  try {
    if (request.method === 'GET') {
      return jsonResponse(200, { ok: true, settings: await readSettings(directory) });
    }
    if (request.method !== 'POST') {
      throw new SettingsError('Use GET or POST for the Mermaid settings route.', 'invalid-request');
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new SettingsError('The request body must be JSON.', 'invalid-request');
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw new SettingsError('The request body must be a JSON object.', 'invalid-request');
    }
    const patch = (body as Record<string, unknown>).settings;
    return jsonResponse(200, { ok: true, settings: await updateSettings(directory, patch) });
  } catch (error) {
    return errorResponse(error, warn);
  }
}

/**
 * Build the authenticated settings route. Exported so tests can exercise its
 * handlers against a temporary or virtual settings directory.
 * @param directory - directory from settingsDirectory().
 * @param warn - receives unexpected route failures.
 * @returns the Host route registration.
 */
export function createSettingsRoute(
  directory: string = settingsDirectory(),
  warn?: (message: string) => void,
): SettingsRoute {
  return {
    path: SETTINGS_ROUTE,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: (request) => handleSettings(directory, request, warn),
  };
}

export { DEFAULT_SETTINGS };
