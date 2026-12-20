# Reliability

The failure modes and rules that keep plugins working across dsh releases and installs.

## Version gating

- `engines.dsh` is a supported span, not a pointer: put the oldest release a plugin supports at
  the floor and the next breaking line in the cap. A new plugin starts at the recorded release
  (`^0.3.0-rc.1`); a plugin that still supports older releases keeps its floor
  (`">=0.2.2-rc.5 <0.4.0"`).
- dsh checks the range with `includePrerelease`, so a cap above a line admits that line's
  prereleases and stable release alike: `">=0.2.2-rc.5 <0.4.0"` accepts `0.2.2-rc.5`,
  `0.3.0-rc.1`, and `0.3.0`. A cap of `<0.3.0` would admit `0.3.0-rc.1` but reject `0.3.0`, and a
  caret on a 0.x version (`^0.2.2-rc.5`) caps at the next minor for the same reason.
- Installation refuses a bundle whose range the running dsh does not satisfy.
- `pnpm check` compares each plugin's range against the release in `dsh-plugins.config.json`; after
  an upgrade, raise every cap, keep each floor at the oldest release that plugin supports, and
  update the templates.

## Known pitfalls

- A bundle without `dsh.bundle` installs as a plain dependency and contributes no rows.
- Declaring `dsh.client` without exporting `./client` fails activation; declaring neither is a
  valid Host-only plugin.
- The browser half is a classic script: no `import`, no `export`, and no top-level side effects
  inside the factory. Only baseline module-table entries (`react`, `react/jsx-runtime`,
  `react-dom`, `react-dom/client`, `@tanstack/react-virtual`) and modules named in
  `dsh.client.external` may be required.
- A throwing component blanks its slot entry. Do not import internal `@deepseek-ai/*` Client
  packages as runtime modules; copy the markup/behavior you need instead. The shared
  `@deepseek-ai/dsh-client-ui-primitives` entry is the supported exception — declare it in
  `dsh.client.external` and `dsh.client.inject`; see
  [`references/plugin-development-notes.md`](references/plugin-development-notes.md).
- dsh packages whose _instance_ must be shared (Cordis, service types) belong in both
  `peerDependencies` and `devDependencies`; stateless utilities (e.g. `@deepseek-ai/schemastery`
  for `Config`) belong in `dependencies`.
- `files` does not filter a linked install.
- Reinstalling a name dsh considers already installed fails with `already-installed`; remove the
  bundle first.
- The `desktop` profile is Desktop-managed: the npm `dsh` CLI refuses it, so use the app or
  `plugin_manager`, not `dsh plugin --profile desktop`.
- Template placeholders are `__NAME__` in code, YAML, and JSON, and `{{NAME}}` in Markdown:
  Prettier rewrites `__NAME__` there as bold, which is why the template READMEs use the braces
  form. `scripts/new-plugin.mjs` substitutes both forms; keep the matching form when editing a
  template.
