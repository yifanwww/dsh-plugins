/**
 * Host half of @dshai/composer-focus.
 *
 * The bundle row exists so the package is part of the active profile: the
 * client module system composes the browser roster from enabled Loader rows,
 * so `dsh.client` in `package.json` publishes `lib/client.js` only while this
 * row is installed and enabled. Nothing in the Host contributes to the typing
 * behavior — focus routing is browser-side — so `apply` deliberately stays
 * empty.
 */
export const name = 'composer-focus';

export function apply(): void {}
