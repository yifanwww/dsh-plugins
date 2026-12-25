/**
 * Git History settings: how many commits to load initially and on Load more.
 *
 * They live in a plugin-owned file under `$DSH_HOME/storages`, so the Web page
 * and the Desktop window read the same values. The browser half reads and
 * writes them through authenticated Host routes; the profile's own
 * configuration is never touched.
 */

import { homedir } from 'node:os';

import { readSettingsFile, storageDirectory, writeSettingsFile } from '@dshai/host-storage';

import { GitError } from './git.js';

export interface Settings {
  initialLoadSize: number;
  loadMoreSize: number;
}

type SettingKey = keyof Settings;

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({ initialLoadSize: 300, loadMoreSize: 300 });

/** Inclusive bounds for the commit-count settings. */
export const SETTINGS_LIMITS = Object.freeze({
  initialLoadSize: Object.freeze({ min: 1, max: 5000 }),
  loadMoreSize: Object.freeze({ min: 1, max: 5000 }),
});

const SETTING_KEYS = Object.freeze(['initialLoadSize', 'loadMoreSize'] as const);
const LEGACY_PAGE_SIZE_KEY = 'pageSize';
const STORAGE_NAMESPACE = 'dsh-plugin-git-history';

/**
 * Directory holding the plugin's non-secret settings.
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns the storage directory.
 */
export function settingsDirectory(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  return storageDirectory(STORAGE_NAMESPACE, env, home);
}

function fits(limit: { readonly min: number; readonly max: number }, value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) return false;
  return value >= limit.min && value <= limit.max;
}

function inRange(key: SettingKey, value: unknown): value is number {
  return fits(SETTINGS_LIMITS[key], value);
}

/**
 * Coerce a stored or posted value into complete settings. A missing or invalid
 * value falls back to its default. A `pageSize` saved before the initial and
 * Load more counts were split fills either missing count, so an existing
 * choice carries over; the next save writes only the current schema. Other
 * unknown keys are ignored.
 * @param value - parsed JSON from the settings file.
 * @returns the complete settings object.
 */
export function normalizeStoredSettings(value: unknown): Settings {
  const source: Record<string, unknown> =
    value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const legacyPageSize = fits(SETTINGS_LIMITS.initialLoadSize, source[LEGACY_PAGE_SIZE_KEY])
    ? source[LEGACY_PAGE_SIZE_KEY]
    : undefined;
  const settings: Settings = { ...DEFAULT_SETTINGS };
  for (const key of SETTING_KEYS) {
    const candidate = source[key];
    if (inRange(key, candidate)) {
      settings[key] = candidate;
    } else if (!Object.hasOwn(source, key) && legacyPageSize !== undefined) {
      settings[key] = legacyPageSize;
    } else {
      settings[key] = DEFAULT_SETTINGS[key];
    }
  }
  return settings;
}

/**
 * Validate a settings change against the current values.
 * @param value - parsed body.settings object.
 * @param current - complete settings read from storage.
 * @returns the complete next settings.
 */
export function validateSettingsPatch(value: unknown, current: Settings): Settings {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new GitError('The settings request needs a settings object.', { code: 'invalid-settings' });
  }
  const source = value as Record<string, unknown>;
  const next: Settings = { ...current };
  for (const key of SETTING_KEYS) {
    const candidate = source[key];
    if (!Object.hasOwn(source, key) || candidate === undefined) continue;
    if (!inRange(key, candidate)) {
      const limit = SETTINGS_LIMITS[key];
      throw new GitError(`${key} must be an integer from ${limit.min} to ${limit.max}.`, {
        code: 'invalid-settings',
      });
    }
    next[key] = candidate;
  }
  return next;
}

/**
 * Read the settings file, falling back to defaults for any problem.
 * @param directory - directory from settingsDirectory().
 * @returns the normalized settings; never throws.
 */
export async function readSettings(directory: string): Promise<Settings> {
  return normalizeStoredSettings(await readSettingsFile(directory));
}

/**
 * Write the settings atomically: a sibling temporary file, then a rename, so a
 * crash or a concurrent reader never sees a half-written JSON document.
 * @param directory - directory from settingsDirectory().
 * @param value - candidate settings; normalized before writing.
 * @returns the settings that were persisted.
 */
export async function writeSettings(directory: string, value: unknown): Promise<Settings> {
  const settings = normalizeStoredSettings(value);
  try {
    await writeSettingsFile(directory, settings);
  } catch {
    throw new GitError('Could not write the Git History settings.', { code: 'storage-error' });
  }
  return settings;
}

/**
 * Apply a validated patch on top of the stored settings and persist it.
 * @param directory - directory from settingsDirectory().
 * @param patch - partial settings from the browser.
 * @returns the complete persisted settings.
 */
export async function updateSettings(directory: string, patch: unknown): Promise<Settings> {
  const current = await readSettings(directory);
  const next = validateSettingsPatch(patch, current);
  return writeSettings(directory, next);
}
