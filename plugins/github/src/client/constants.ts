export const NS = 'dsh-plugin-github';
export const PANEL_ID = 'github';
// Document-relative on purpose: DSH serves the page with `<base href="./">`,
// so these follow a deployment mounted under a path prefix.
export const ROUTES = Object.freeze({
  state: 'api/dsh-plugin-github/state',
  settings: 'api/dsh-plugin-github/settings',
  items: 'api/dsh-plugin-github/items',
  detail: 'api/dsh-plugin-github/detail',
});
export const C = (name: string) => `dsh-plugin-github-${name}`;
