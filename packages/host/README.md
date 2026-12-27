# Host helpers

Private, source-only helpers shared by DSH Host entries. The package is not
published: each consuming plugin lists it in `devDependencies` with
`workspace:*`, and [`scripts/build-host.mjs`](../../scripts/build-host.mjs)
bundles the imported subpaths into that plugin's `lib/host/index.js`.

## HTTP

`@dshai/host/http` owns transport plumbing: JSON responses, guarded Fetch
routes, request URL and JSON-body parsing, optional subprocess lookup, and
bounded concurrency. Each plugin keeps its own error class, status mapping,
settings schema and validation, and route handlers. Callers pass their
`invalid-request` error factory and route error policy so this module does not
depend on plugin-specific errors.

## Storage

`@dshai/host/storage` owns only the filesystem mechanics: resolving
`$DSH_HOME/storages/<namespace>`, lenient reads of `config.json`, and atomic
writes through a sibling temporary file and rename. Each plugin keeps its own
settings schema, defaults, validation, error type, status mapping, and routes.
Writers receive the underlying filesystem error so they can wrap it in their
own public storage error.
