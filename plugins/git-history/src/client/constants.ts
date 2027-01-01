export const NS = 'dsh-plugin-git-history';
export const PANEL_ID = 'git-history';
/** The dsh slot that shows a bundle's own settings on its Plugins page. */
export const SETTINGS_SLOT = 'plugins.bundle.config';
/** This plugin's bundle key in the settings slot. */
export const BUNDLE_NAME = '@dshai/git-history';

// Document-relative on purpose: DSH serves the page with `<base href="./">`,
// so these follow a deployment mounted under a path prefix.
export const ROUTES = Object.freeze({
  state: 'api/dshai/git-history/state',
  settings: 'api/dshai/git-history/settings',
  commits: 'api/dshai/git-history/commits',
  view: 'api/dshai/git-history/view',
});

export const DEFAULT_SETTINGS = Object.freeze({ initialLoadSize: 300, loadMoreSize: 300 });

/** Mirrors the Host's bounds; the Host validates again on save. */
export const SETTINGS_LIMITS = Object.freeze({
  initialLoadSize: Object.freeze({ min: 1, max: 5000 }),
  loadMoreSize: Object.freeze({ min: 1, max: 5000 }),
});
