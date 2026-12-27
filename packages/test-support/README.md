# Test support

Private, source-only helpers shared by plugin tests. The package is not published:
each consuming plugin lists it in `devDependencies` with `workspace:*`. Tests and
test configuration import it directly, so it never enters a plugin's runtime
bundle.

- `@dshai/test-support/assertions` exports `expectTruthy`, which narrows a value
  after a Vitest truthiness check.
- `@dshai/test-support/plugin-name` exports `unscopedPackageName` for metadata tests.
- `@dshai/test-support/ui-primitives` is the React stand-in aliased over
  `@deepseek-ai/dsh-client-ui-primitives` by browser plugins' Vitest configs. Its
  exports take their prop types from the installed DSH package, so an upstream
  contract change fails typecheck until the stand-in is updated.
