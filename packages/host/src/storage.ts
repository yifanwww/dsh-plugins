/**
 * Host-side helpers for plugin-owned JSON settings files.
 *
 * This package is private and source-only. Consuming plugins keep it in
 * `devDependencies` and bundle it into their Host entry. It owns only the
 * filesystem mechanics: location, lenient reads, and atomic writes. Each
 * plugin keeps its settings schema, defaults, validation, error type, and
 * routes.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** The JSON file inside each plugin's storage directory. */
export const CONFIG_FILE = 'config.json';

/**
 * Resolve a plugin's non-secret storage directory under `$DSH_HOME/storages`.
 *
 * A blank `DSH_HOME` falls back to `~/.dsh`.
 *
 * @param namespace - stable storage namespace owned by one plugin.
 * @param env - Host environment, read for DSH_HOME.
 * @param home - fallback home directory.
 * @returns the plugin's storage directory.
 */
export function storageDirectory(
  namespace: string,
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
): string {
  const dshHome = typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME : join(home, '.dsh');
  return join(dshHome, 'storages', namespace);
}

/**
 * Read and parse a plugin's settings file.
 *
 * A missing, unreadable, or malformed file is indistinguishable from no saved
 * settings: the caller receives `undefined` and keeps its own defaults. The
 * parsed value is not validated or normalized.
 *
 * @param directory - directory from {@link storageDirectory}.
 * @returns the parsed JSON, or `undefined` when there is none to use.
 */
export async function readSettingsFile(directory: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(join(directory, CONFIG_FILE), 'utf8')) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Write a plugin's settings file atomically: a sibling temporary file, then a
 * rename, so a crash or concurrent reader never sees a half-written JSON
 * document.
 *
 * The directory is created on demand. The write is formatted JSON with a
 * trailing newline. A failure removes the temporary file and rethrows the
 * underlying filesystem error so the caller can wrap it in its own public
 * storage error.
 *
 * @param directory - directory from {@link storageDirectory}.
 * @param value - JSON-serializable settings value.
 */
export async function writeSettingsFile(directory: string, value: unknown): Promise<void> {
  const file = join(directory, CONFIG_FILE);
  const temporary = `${file}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
    await rename(temporary, file);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
}
