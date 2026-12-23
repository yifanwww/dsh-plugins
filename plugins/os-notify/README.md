# OS Notifications

Get a system notification when a turn ends or a session needs your attention.

## Install

Install from the npm registry in a CLI-managed profile:

```sh
dsh plugin add @dshai/os-notify
```

On Desktop, enter `@dshai/os-notify` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/os-notify`.

For the settings card and test button, also install [Plugin settings](../settings-plugins/README.md).
Notifications work without the card when the window has permission.

## What it does

Alerts show the session title or a short ID. Click one to switch back to the session. In
DSH Desktop, a click also asks the app window to come forward when another app has focus,
including when the window is minimized or hidden to the tray. The plugin uses the operating
system's notifications and sends no messages to external channels.

## Usage

1. Open **Settings → Plugins → OS Notifications**. In a browser, select **Allow notifications**
   if prompted. If access is blocked, change the site or system permission first.
2. Click **Send** beside **Test notification**, then click the alert to check delivery and that
   it brings DSH back to the front.
3. Start a turn and switch to another app. By default, dsh stays quiet while its window has focus.

Changes save immediately and apply to Web and Desktop clients using the same dsh home.

| Setting                              | Default | Effect                                                      |
| ------------------------------------ | ------- | ----------------------------------------------------------- |
| Enable Turn completion notifications | On      | Show **Turn finished** when a running session becomes idle. |
| Waiting for you                      | On      | Alert on confirmations, questions and plan reviews.         |
| Notify when window is focused        | Off     | Allow alerts while you are looking at dsh.                  |
| Include subagent Sessions            | Off     | Include subagent sessions.                                  |
| Play the system sound                | On      | Request the operating system's notification sound.          |

## Limitations

- Keep the app or browser page running. Minimizing is fine. Quitting stops notifications.
- Successful, cancelled and failed turns all say **Turn finished**.
- If you also run `c-ling/dsh-plugin-notify`, both plugins can alert on the same event.
  Enable just one to avoid duplicates.
- Bringing DSH Desktop's window forward is a best-effort workaround: the Host briefly
  starts a second DSH process so Electron's single-instance handler restores and focuses
  the main window. It requires DSH Desktop and has only been tested on Windows; OS focus
  rules or a window manager can still refuse it. Browsers apply their own rules.

## Development

See [session transitions and preference migration](docs/notifications.md).
Run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/os-notify build
pnpm --filter @dshai/os-notify typecheck
pnpm --filter @dshai/os-notify test
```

## Changelog

[OS Notifications release history](CHANGELOG.md)
