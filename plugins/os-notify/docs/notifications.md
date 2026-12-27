# Notification delivery and preferences

[OS Notifications](../README.md) runs in the page. The host stores preferences. The
[client entry](../src/client/index.tsx) registers the [settings form](../src/client/settings-form.tsx)
in dsh's `plugins.bundle.config` slot for the `@dshai/os-notify` bundle and starts the observer
independently of whether the form is mounted.

## Session transitions

[The observer](../src/client/notifications.ts) subscribes to `uiSession.sessionStatus` and looks up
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
On every Desktop click it also sends an authenticated, fire-and-forget `POST` to
`/api/dsh-plugin-os-notify/focus-window`; the renderer's focus state at notification-click time is
not reliable enough to gate the request. Opening the session stays local and synchronous, so a
missing `uiWorkspace` or a removed session behaves as before even if focus cannot be restored.

## Desktop window focus

A renderer's `window.focus()` cannot restore a minimized or tray-hidden `BrowserWindow` or reliably
get past OS foreground rules. The plugin therefore uses DSH Desktop's documented `dsh://open`
activation link instead:

- The route accepts `POST` only, ignores its body, and is registered on `ctx.connection.fetch`, so
  the existing authenticated transport gates it. The browser calls it only from Desktop pages
  (`window.dshDesktop` is present or the document uses the `dsh-app:` scheme), without `keepalive`.
- The Host acts only when it runs inside Desktop's Electron Node process
  (`ELECTRON_RUN_AS_NODE=1`), rejecting an explicit non-`desktop` `DSH_PROFILE` when a launcher sets
  one; the packaged Desktop Host does not set that variable. It removes `ELECTRON_RUN_AS_NODE`
  from the child environment, then detaches the platform URL opener with ignored stdio: `cmd.exe`
  `start` on Windows, `/usr/bin/open` on macOS, or `xdg-open` on Linux.
- `202` means the URL opener was started. It does not prove that the OS focused the window; a
  foreground lock, a missing protocol registration or a window manager can still refuse it.
  Non-Desktop Hosts, and synchronous launch failures, return `503`. The session navigation is
  independent of this request.

The deep link path has only been verified on Windows. A future Desktop focus API can replace the
link launch without changing the notification click path.

## Preference lifecycle

[The settings form](../src/client/settings-form.tsx) and the observer read the same
[store](../src/client/settings.ts). The observer can run without the form mounted, so
[activation](../src/client/index.tsx) loads preferences and registers the window focus listener.
The store starts with [client defaults](../src/client/constants.ts). Changes take effect
immediately. A failed POST restores the previous values and exposes the error. The browser
request timeout is eight seconds.

Focus reloads pick up changes saved by other windows. The store skips a new read during a
save, but a read already in flight can still replace a confirmed edit. Both the form and the
observer then use the older values until the store reloads. See the
[ordering example](../../../docs/tech-debt.md#notification-settings-after-a-save).

[The host](../src/host/index.ts) registers authenticated GET and POST handlers at
`/api/dsh-plugin-os-notify/config`. The file is `$DSH_HOME/storages/dsh-plugin-os-notify/config.json`.
The shared [`host` storage helper](../../../packages/host/README.md#storage) supplies the JSON
reads and atomic writes; this plugin keeps its normalization and legacy fallback. The writer
requests mode `0600` for its temporary sibling, then renames it into place.

- If the current file cannot be read or parsed, try `storages/dsh-plugin-notify/config.json`
  under the same home. If neither works, use defaults. A successfully parsed partial file is
  normalized on its own.
- Explicit boolean keys win. Older `triggers.turnEnd` and `triggers.approval` supply missing
  choices. Invert `onlyWhenUnfocused` when `whenFocused` is missing. The client also accepts this
  retired key from a host still running the previous code.
- A save writes only the current file. Keep host and browser defaults aligned when adding a toggle.

See also [storage tests](../src/host/__tests__/host.test.ts),
[focus tests](../src/host/__tests__/focus.test.ts) and
[client tests](../src/client/__tests__/client-behavior.test.ts).
For a [live check](../../../docs/testing.md#live-check), use **Send** to check permission and
display, then verify a real background turn and click-through separately. The test button
bypasses session transitions; its notification uses the same focus request without a Session to
open.
