export const NS = 'dsh-plugin-github';
export const PANEL_ID = 'github';
// Document-relative on purpose: DSH serves the page with `<base href="./">`,
// so these follow a deployment mounted under a path prefix.
export const ROUTES = Object.freeze({
  state: 'api/dshai/github/state',
  settings: 'api/dshai/github/settings',
  items: 'api/dshai/github/items',
  detail: 'api/dshai/github/detail',
  view: 'api/dshai/github/view',
});
