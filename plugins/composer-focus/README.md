# dsh-plugin-composer-focus

Focus the chat composer by just starting to type anywhere in the window.

## Install

```sh
dsh plugin add "github:yifanwww/dsh-plugins#path:plugins/composer-focus"
```

Remove it with `dsh plugin remove dsh-plugin-composer-focus`, or from the app's **Plugins** page.

## What it does

The message input takes the keyboard whenever you start typing on the conversation, a message, the
sidebar, or a page-level button — even while the composer is unfocused. Chromium delivers the
character that started it to the editor that just gained focus, so nothing is lost and the draft
keeps its reference chips, quotes, and undo history. No click, no shortcut.

The listener declines, leaving the key to whatever already owns it:

- a text input, contenteditable, or select
- the embedded terminal
- a dialog, modal, or the shortcut recorder
- a global main panel (Settings, Plugins, …) that replaces the Conversation
- a typeahead widget (menu, listbox, combobox, tree, or grid)
- a state without a session, where no message input is mounted
- Space, Tab, Enter, Escape, arrows, Backspace, Delete, and function keys
- any combination with Ctrl, Alt, or Cmd held

The plugin registers no command and no shortcut: typing is the whole gesture. When it declines, click
the message input.

## Usage

Just start typing. The caret returns to the composer with the position the editor last held.

## Limitations

- **Input methods.** Chromium reports the first key of a composition as `Process`/`keyCode` 229 before
  `compositionstart`, and the plugin treats it like any character key. If an IME has already started
  composing, the plugin leaves the composition alone rather than interrupting it, so that first
  syllable may not move; click the message input and continue.
- **AltGr characters.** Characters that require Ctrl+Alt (AltGr layouts) are treated as shortcuts, so
  they do not start the typing focus; the next plain key does.
- **Web engines.** The automatic path is verified in Chromium, which the Desktop app bundles. Other
  browser engines may choose a different text-insertion target and drop the first character.
- **Window scope.** The listener sees keys only while the app window is focused. Keys pressed inside an
  embedded frame or terminal stay there.
- **No manual gesture.** There is no application command anymore; when typing declines, click the
  message input.

## Development

Once installed, the package is linked into a dsh profile, so the profile reads this working tree
directly. Run these commands from the repo root:

```sh
pnpm check                                         # validate plugins and verify lib/client.js
pnpm typecheck                                     # typecheck plugins that define it
pnpm format                                        # write Prettier formatting
pnpm --filter dsh-plugin-composer-focus typecheck  # TypeScript check for src/client.tsx
pnpm --filter dsh-plugin-composer-focus check:build # fail when lib/client.js is stale
pnpm --filter dsh-plugin-composer-focus build      # rebuild lib/client.js from src/client.tsx
pnpm test                                          # browser-half unit tests
```

`lib/client.js` is generated from `src/client.tsx`; edit the TSX and rebuild rather than editing
the served file by hand. The generated file is tracked so installing from the Git URL needs no
build step. The root `pnpm check` runs this plugin's `check:build`, and `pnpm typecheck` runs its
TypeScript check, so a source edit without a matching rebuild fails the check.

Then install it once per profile: **Plugins > Add plugin** and give the absolute path of this directory,
or let an agent call `plugin_manager` `install_bundle` with that path.

Browser changes are picked up by the running page once the build rewrites `lib/client.js`. The
Host row exists only to publish that browser half and holds no runtime logic of its own — see
`docs/references/plugin-development-notes.md` in the repo for the development loop.

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the release history.
