# Host storage helpers

Private, source-only helpers shared by DSH Host entries for plugin-owned JSON
settings. The package is not published: each consuming plugin lists it in
`devDependencies` with `workspace:*`, and
[`scripts/build-host.mjs`](../../scripts/build-host.mjs) bundles it into that
plugin's `lib/host/index.js`.

The package owns only the filesystem mechanics: resolving
`$DSH_HOME/storages/<namespace>`, lenient reads of `config.json`, and atomic
writes through a sibling temporary file and rename. Each plugin keeps its own
settings schema, defaults, validation, error type, status mapping, and routes.
Writers receive the underlying filesystem error so they can wrap it in their
own public storage error.
