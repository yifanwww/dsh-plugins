# OS Notifications

Get a system notification when a turn ends or a session needs your attention.

## Install

Install from the npm registry in a CLI-managed profile:

```sh
dsh plugin add @dshai/os-notify
```

On Desktop, enter `@dshai/os-notify` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/os-notify`.

The settings and test button are on the plugin's own page under **Plugins**; no separate
settings plugin is needed.

## What it does

Alerts show the session title or a short ID. Click one to switch back to the session. In
DSH Desktop, a click also asks the app window to come forward when another app has focus,
including when the window is minimized or hidden to the tray. The plugin uses the operating
system's notifications and sends no messages to external channels.

## Usage

1. Open **Plugins**, select **OS Notifications**, and open its **Settings** tab. In a browser,
   select **Allow notifications** if prompted. If access is blocked, change the site or system
   permission first.
2. Click **Send** beside **Test notification**, then click the alert to check delivery and
   that it brings DSH back to the front.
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
- Bringing DSH Desktop's window forward is best-effort: the Host asks the operating system
  to open DSH Desktop's `dsh://open` link. It requires DSH Desktop, has only been verified
  on Windows, and can still be refused by OS focus rules or a missing protocol registration.
  Browsers apply their own window focus rules.
- If you also run `c-ling/dsh-plugin-notify`, both plugins can alert on the same event.
  Enable just one to avoid duplicates.

## Development

See [session transitions and preference migration](docs/notifications.md).
Run these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/os-notify build
pnpm --filter @dshai/os-notify lint
pnpm --filter @dshai/os-notify typecheck
pnpm --filter @dshai/os-notify test
```

## Changelog

[OS Notifications release history](CHANGELOG.md)
