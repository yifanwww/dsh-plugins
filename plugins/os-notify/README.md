# dsh-plugin-os-notify

System notifications when a turn finishes or a Session waits for you: in the Desktop app through
the notification center, or in the browser through the Notification API.

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/os-notify"
```

Remove it with `dsh plugin remove dsh-plugin-os-notify`, or from the app's **Plugins** page.

The settings card lives on the **Plugins** page of Settings, which the
[`settings-plugins`](../settings-plugins/README.md) bundle provides. Install that once as well, or
the plugin still notifies but shows no settings anywhere.

> The third-party `c-ling/dsh-plugin-notify` can be installed alongside this package — the names no
> longer collide — but both would raise notifications for the same events. Use one.

## What it does

The plugin watches the Session status the Client already maintains and shows one operating-system
notification when either event happens:

- **A turn finishes** — a Session goes from running to idle.
- **A Session waits for you** — a confirmation appears, the model asks a question, or a plan needs
  review.

Clicking a notification focuses the window and opens that Session. Nothing is written to a Session
log, and the plugin sends no network request other than the settings route.

## Usage

Leave the window, or switch to another application, and let a turn finish. Open **Settings →
Plugins** and expand **OS Notifications** (设置 → 插件 → 系统通知) to tune it: five toggles, the
permission row when the window does not already have permission, and a **Test notification** row
with a **Send** button. Edits save immediately and apply to the running engine — there is no save
button. The card exists while both this plugin and `settings-plugins` are enabled.

| Setting                              | Default | Effect                                                          |
| ------------------------------------ | ------- | --------------------------------------------------------------- |
| Enable Turn completion notifications | on      | Notify when any Session's turn ends.                            |
| Waiting for you                      | on      | Notify for a confirmation, a question, or a plan review.        |
| Notify when window is focused        | off     | When on, notifications appear while you are looking at the app. |
| Include subagent Sessions            | off     | Also notify for subagent and Agent Team work.                   |
| Play the system sound                | on      | Use the notification sound of the operating system.             |

`$DSH_HOME/storages/dsh-plugin-os-notify/config.json` (default `~/.dsh/...`), written atomically
with mode `0600` and served by one authenticated route, `GET`/`POST
/api/dsh-plugin-os-notify/config`. The Web page and the Desktop window read the same file, and
copying it to another machine with the same `DSH_HOME` layout reproduces the settings. A file saved
before the focused-window toggle was inverted — one that still holds `onlyWhenUnfocused` — keeps
the choice it recorded.

While that file cannot be read or parsed, `storages/dsh-plugin-notify/config.json` — left by this
plugin's earlier name, or by the third-party package of that name — is read as a fallback.
Recognized top-level settings carry over, including the third-party package's nested
`triggers.turnEnd` and `triggers.approval`; unknown keys are ignored, and the first save writes
only the new file.

## Limitations

- **The app must be running.** The notification is shown by the page, so a hidden or minimized
  window works, and a fully quit app does not. There is no Host-side channel.
- **The turn-end body is generic.** A client-only plugin does not receive the reason a turn ended,
  so completed, aborted, and errored turns all read "Turn finished"; the old Host-side channel could
  name the reason.
- **Browser permission.** The Desktop app grants notifications to its own window. In a browser the
  page needs a click on **Allow notifications** first; a blocked permission cannot be re-requested
  from the plugin.
- **Focused window.** With "Notify when window is focused" off — the default — a turn that
  ends while you are watching that window stays silent by design.

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check                                      # validate plugins and verify lib/client.js
pnpm typecheck                                  # typecheck plugins that define it
pnpm format                                     # write Prettier formatting
pnpm --filter dsh-plugin-os-notify typecheck    # TypeScript check for src/client.tsx
pnpm --filter dsh-plugin-os-notify check:build  # fail when lib/client.js is stale
pnpm --filter dsh-plugin-os-notify build        # rebuild lib/client.js from src/client.tsx
pnpm test                                       # run the plugin tests
```

`lib/client.js` is generated from `src/client.tsx`; edit the TSX and rebuild rather than editing
the served file by hand. The generated file is tracked so installing from the Git URL needs no
build step. The root `pnpm check` runs this plugin's `check:build`, and `pnpm typecheck` runs its
TypeScript check, so a source edit without a matching rebuild fails the check. The browser
stylesheet lives in `src/client.css`; the build embeds it in `lib/client.js`.

Then install it once per profile: **Plugins > Add plugin** with the absolute path of this directory,
or let an agent call `plugin_manager` `install_bundle` with that path.

`@deepseek-ai/dsh-client-ui-primitives` imports are declared in `src/ui-primitives.d.ts` as a
minimal typing surface for the module-table entry dsh supplies at runtime.

Browser changes are picked up by the running page once the build rewrites `lib/client.js`. Host
changes need the plugin to restart: restart the app, or configure the profile's `hmr` row (see the
repo's `docs/references/plugin-development-notes.md`).

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
