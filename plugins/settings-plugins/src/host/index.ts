/**
 * Host half of @dshai/settings-plugins.
 *
 * The browser half is the whole plugin: it registers the Plugins page in the
 * Settings panel. This half exists only so the package holds a Loader row, the
 * row the client module system serves `lib/client.js` for; nothing runs here.
 */
export const name = 'settings-plugins';

export function apply(): void {}
