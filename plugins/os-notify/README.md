# OS Notifications

Get a system notification when a turn ends or a session needs your attention.

## Install

**Tagged release 0.2.2**

```sh
dsh plugin add "github:yifanwww/dsh-plugins#os-notify_v0.2.2&path:plugins/os-notify"
```

**Development version**

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/os-notify"
```

On Desktop, paste the source inside the quotes into **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/os-notify`.

For the settings card and test button, also install [Plugin settings](../settings-plugins/README.md).
Notifications work without the card when the window has permission.

## What it does

Alerts show the session title or a short ID. Click one to return to the session. The plugin
uses the operating system's notifications and sends no messages to external channels.

## Usage

1. Open **Settings → Plugins → OS Notifications**. In a browser, select **Allow notifications**
   if prompted. If access is blocked, change the site or system permission first.
2. Click **Send** beside **Test notification** to check delivery.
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
