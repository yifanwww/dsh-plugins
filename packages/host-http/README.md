# Host HTTP helpers

Private, source-only helpers shared by DSH Host entries. The package is not
published: each consuming plugin lists it in `devDependencies` with
`workspace:*`, and [`scripts/build-host.mjs`](../../scripts/build-host.mjs)
bundles it into that plugin's `lib/host/index.js`.

The package owns transport plumbing: JSON responses, guarded Fetch routes,
request URL and JSON-body parsing, optional subprocess lookup, and bounded
concurrency. Each plugin keeps its own error class, status mapping, settings
schema and validation, and route handlers. Shared JSON settings-file mechanics
live in [`host-storage`](../host-storage/README.md). Callers pass their
`invalid-request` error factory and route error policy so this package does not
depend on plugin-specific errors.
