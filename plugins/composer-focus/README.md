# Composer focus

Resume typing in the chat composer after clicking elsewhere in a conversation.

## Install

**Tagged release 0.2.1**

```sh
dsh plugin add "github:yifanwww/dsh-plugins#composer-focus_v0.2.1&path:plugins/composer-focus"
```

**Development version**

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/composer-focus"
```

On Desktop, paste the source inside the quotes into **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/composer-focus`.

## What it does

With a conversation open, a printable key moves focus back to the message input. The caret
returns to its previous position. Your draft, reference chips, quotes and undo history stay intact.

## Usage

Start a draft, click a message and type a letter. In Chromium, including dsh Desktop, that first
letter goes into your draft. You can also type from the sidebar or a page button while the
conversation remains visible. There is no shortcut to configure.

## Limitations

- The app window needs focus and a session with a visible composer. If Settings, a modal or
  another main panel is open, return to the conversation first.
- Text fields, terminals, menus and other widgets keep their own keystrokes. Space, navigation
  keys, held-key repeats and shortcuts using Ctrl, Alt or Cmd stay with the current control.
  This includes AltGr combinations.
- An IME can start a composition in the composer, but a composition already in progress stays
  where it started. Other browser engines may drop the first character. Click the input if needed.

## Development

[The keyboard listener](src/client.tsx) leaves text insertion to the browser.
After [linking a checkout](../../docs/development.md#link-a-checkout), rebuild and run the
[focus tests](test/client.test.mjs) from the repository root.

```sh
pnpm --filter @dshai/composer-focus build
pnpm --filter @dshai/composer-focus typecheck
pnpm --filter @dshai/composer-focus test
```

## Changelog

[Composer focus release history](CHANGELOG.md)
