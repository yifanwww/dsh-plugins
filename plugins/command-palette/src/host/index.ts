/**
 * Host half of @dshai/command-palette.
 *
 * The Loader row exists so the package is part of the active profile: dsh
 * publishes the browser half only while an enabled row exists. The planned
 * command palette is browser-side and introduces no Host service, route,
 * storage namespace or session-log event, so `apply` deliberately stays empty.
 * Recent command ids live in browser localStorage, not in Host storage.
 */
export const name = 'command-palette';

export function apply(): void {}
