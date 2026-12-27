# Plugin reliability

## Version gating

[dsh-plugins.config.json](../dsh-plugins.config.json) records the development target.
`engines.dsh` is the range each plugin supports. On a dsh upgrade, update the target, every
plugin range and the [template](../templates/plugin/package.json). Preserve the oldest supported
release for existing plugins when the code still supports it, move the floor when a migration
needs a newer surface, and choose a cap that excludes incompatible versions. Do not lower a
floor without verifying the older release.

Both [the validator](../scripts/check-plugins.mjs) and [dsh](references/plugin-development-notes.md#6-version-gating)
evaluate ranges with `includePrerelease: true`. For the 0.4 target these examples differ.

| Range                 | `0.3.0-rc.1` | `0.4.0-rc.1` | `0.4.0` |
| --------------------- | ------------ | ------------ | ------- |
| `>=0.2.2-rc.5 <0.5.0` | Yes          | Yes          | Yes     |
| `>=0.3.0-rc.1 <0.5.0` | Yes          | Yes          | Yes     |
| `^0.4.0-rc.1`         | No           | Yes          | Yes     |
| `>=0.2.2-rc.5 <0.4.0` | Yes          | Yes          | No      |
| `^0.3.0-rc.1`         | Yes          | No           | No      |

A plain upper bound can admit the next prerelease while excluding its stable version, while a
caret on a 0.x version stops before the next minor's first prerelease. Check both.
The validator rejects a malformed range or one excluding the recorded target. A missing range
only produces a warning. Passing the comparison establishes no API or UI compatibility at other
points in the range.

## Installation and activation

Work from the inventory toward the visible symptom. Keep the profile and app installation
read-only outside the supported plugin controls.

| Symptom                                 | Check                                                                                      | Recovery                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| CLI refuses `desktop`                   | The Desktop app owns this profile.                                                         | Use the app's **Plugins** page or `plugin_manager`.                                                                  |
| `already-installed`                     | Inspect the existing source and enabled state in `list_bundles`.                           | Reuse the intended link. To switch sources, remove the old bundle through the manager before adding its replacement. |
| Dependency present but no active row    | Inspect `dsh.bundle.patch`, the inserted package name and enabled state.                   | Fix the package's patch or enable its row. Check later layers for overrides.                                         |
| Row active but no UI                    | Check `dsh.client.platform`, `./client`, the module ID, required services and target slot. | Run `pnpm check`, inspect the connected page and check the console for a failed factory or component.                |
| Source edits invisible                  | Check the linked path and whether the change affects host, manifest or client.             | Follow the [reload table](development.md#reload).                                                                    |
| Page works but settings card is missing | Check whether the provider is enabled and the contributor holds a claim.                   | Follow the [card lifecycle](../plugins/settings-plugins/docs/cards.md).                                              |

## Services and data

- For browser imports, use only modules confirmed in the page's shared table as externals.
  Internal client packages may supply services without exposing runtime imports. Follow the
  [build rules](conventions.md#browser-build). A component that throws can leave its slot blank.
- An active row cannot prove its routes registered. The three hosts serving browser requests
  log a warning and return from `apply` when `connection.fetch.register` is unavailable.
  Check the host log and the failing request separately. Keep browser-callable routes in the
  authenticated registry and validate incoming values on the host.
- Keep command execution in the host, using the dsh subprocess service. [Git History](../plugins/git-history/docs/history.md)
  resolves registered workspace IDs. [GitHub](../plugins/github/docs/requests.md) checks configured
  repositories and delegates sign-in to `gh`. Use fixture data in diagnostics and tests to avoid
  disclosing tokens, private content or local paths.
- A successful settings read can reflect defaults or legacy data. Check the result of saving
  and reopening the settings. [OS Notifications](../plugins/os-notify/docs/notifications.md) also
  reverts optimistic changes when a write fails.

See also [live checks](testing.md#live-check) and [the dsh reference](references/plugin-development-notes.md).
