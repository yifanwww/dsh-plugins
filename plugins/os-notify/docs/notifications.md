# Notification delivery and preferences

[OS Notifications](../README.md) runs in the page. The host stores preferences. The
[client entry](../src/client.tsx) starts the observer independently of the optional
[settings card](../../settings-plugins/docs/cards.md).

## Session transitions

[The observer](../src/notifications.ts) subscribes to `uiSession.sessionStatus` and looks up
session records in `sessions.list`. It keeps the last running flag and pending key per session.
The first observation establishes a baseline. Entries that disappear are pruned.

| Transition                            | Result when enabled                                                           |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| Running to idle                       | Show the generic turn-end message. The snapshot carries no completion reason. |
| New, defined `pendingInteraction.key` | Choose copy for approval, question, plan review or an unknown interaction.    |
| Repeated pending key                  | Stay silent.                                                                  |

Both transitions can occur in one snapshot. The observer records state before applying focus
and subagent filters, so changing focus does not replay suppressed alerts. A hidden document
or an unfocused window counts as away. One subscription covers all sessions and the effect
returns its unsubscribe function.

The page constructs a `Notification` with the session title or a shortened ID and a unique tag.
A click requests page focus, opens the session through `uiWorkspace` and closes the notification.
When the page was away at the time of the click, a Desktop page also sends an authenticated,
fire-and-forget `POST` to `/api/dsh-plugin-os-notify/focus-window`. Opening the session stays local
and synchronous, so a missing `uiWorkspace` or a removed session behaves as before even if focus
cannot be restored.

## Desktop window focus

A renderer's `window.focus()` cannot restore a minimized or tray-hidden `BrowserWindow` or reliably
get past OS foreground rules. The plugin therefore wakes DSH Desktop through the shell's own
single-instance path:

- The Desktop Host runs the app executable in Electron's Node mode
  (`ELECTRON_RUN_AS_NODE=1`). `desktopFocusLaunch` copies the environment, removes that variable
  and launches one detached, ignored-stdio second instance of `process.execPath`.
- The second instance cannot acquire the running app's single-instance lock and exits. The primary
  process receives Electron's `second-instance` event and runs its `focusPrimaryWindow()` path,
  which restores a minimized window, shows the main window and focuses it.
- Non-Desktop Hosts, and `DSH_DESKTOP_DEV_APP=1` development shells, return `503` instead of
  launching anything. The route accepts `POST` only, ignores its body, and is registered on
  `ctx.connection.fetch`, so the existing authenticated transport gates it.
- `202` means the relaunch started. It does not prove that the OS actually focused the window; a
  foreground lock or window manager may still refuse it. The session navigation is independent of
  this request.

The workaround has only been tested on Windows. A future Desktop focus API can replace the relaunch
without changing the notification click path.

## Preference lifecycle

[The store](../src/settings.ts) starts with [client defaults](../src/constants.ts), loads on
activation and reloads on window focus unless a save is underway. Changes take effect immediately.
A failed POST restores the previous values and exposes the error. The browser request timeout
is eight seconds.

[The host](../src/host/index.ts) registers authenticated GET and POST handlers at
`/api/dsh-plugin-os-notify/config`. The file is `$DSH_HOME/storages/dsh-plugin-os-notify/config.json`.
The writer requests mode `0600` for its temporary sibling, then renames it into place.

- If the current file cannot be read or parsed, try `storages/dsh-plugin-notify/config.json`
  under the same home. If neither works, use defaults. A successfully parsed partial file is
  normalized on its own.
- Explicit boolean keys win. Older `triggers.turnEnd` and `triggers.approval` supply missing
  choices. Invert `onlyWhenUnfocused` when `whenFocused` is missing. The client also accepts this
  retired key from a host still running the previous code.
- A save writes only the current file. Keep host and browser defaults aligned when adding a toggle.

See also [storage tests](../test/host.test.ts) and [client tests](../test/client.test.ts).
For a [live check](../../../docs/testing.md#live-check), use **Send** to check permission and
display, then verify a real background turn and click-through separately. The test button
bypasses session transitions; its notification uses the same focus request without a Session to
open.
