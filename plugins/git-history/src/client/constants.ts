export const NS = 'dsh-plugin-git-history';
export const PANEL_ID = 'git-history';
/** The dsh slot that shows a bundle's own settings on its Plugins page. */
export const SETTINGS_SLOT = 'plugins.bundle.config';
/** This plugin's bundle key in the settings slot. */
export const BUNDLE_NAME = '@dshai/git-history';
export const C = (name: string) => `dsh-plugin-git-history-${name}`;

// Document-relative on purpose: DSH serves the page with `<base href="./">`,
// so these follow a deployment mounted under a path prefix.
export const ROUTES = Object.freeze({
  state: 'api/dsh-plugin-git-history/state',
  settings: 'api/dsh-plugin-git-history/settings',
  commits: 'api/dsh-plugin-git-history/commits',
});

export const DEFAULT_SETTINGS = Object.freeze({ initialLoadSize: 300, loadMoreSize: 300 });

/** Mirrors the Host's bounds; the Host validates again on save. */
export const SETTINGS_LIMITS = Object.freeze({
  initialLoadSize: Object.freeze({ min: 1, max: 5000 }),
  loadMoreSize: Object.freeze({ min: 1, max: 5000 }),
});
