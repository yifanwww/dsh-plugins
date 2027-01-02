# Mermaid diagrams

Render Mermaid graphs inline in chat.

## Install

Install from the npm registry in a CLI-managed profile.

```sh
dsh plugin add @dshai/mermaid
```

On Desktop, enter `@dshai/mermaid` in **Plugins → Add plugin**.
To uninstall, use **Plugins** on Desktop or run `dsh plugin remove @dshai/mermaid`.

## What it does

A fenced code block whose language is `mermaid` becomes an SVG diagram once its reply has
settled. While a reply is streaming, or if Mermaid cannot parse the source, the code block
stays visible; an unparseable block also gets an error notice.

A rendered diagram has an expand button for a larger view and an actions menu to copy the
source, copy the diagram as an image or download it as a PNG. The diagram follows dsh's
light or dark appearance and uses the theme chosen on the plugin's settings page.

While the plugin is active, it also tells the agent to prefer Mermaid diagrams for flows,
architecture, relationships, hierarchies, states and similar connected structure.

## Usage

Ask for a Mermaid diagram in a reply, or include a fenced block:

````markdown
```mermaid
flowchart LR
  A[Ask for a diagram] --> B[Mermaid source]
  B --> C[Rendered graph]
```
````

Only the `mermaid` language word is recognized. Use the expand button to view a diagram at
a larger size, and the actions menu next to it to copy the code, copy the image or download
a PNG.

### Theme

Open **Plugins**, select **Mermaid diagrams**, and open its **Settings** tab to choose the
theme used for every rendered diagram. Changes save immediately, update diagrams already
in the conversation and are shared by clients using the same dsh home. **Forest**,
**Neutral** and **Base** are light-only; the other themes follow dsh's light or dark
appearance.

## Limitations

- Only a fenced code block whose language word is exactly `mermaid` is rendered. Mermaid
  source in prose or under another language label stays as text.
- Rendering waits until the reply settles. Unparseable source stays a code block with an
  error notice.
- Diagrams wider than the chat card are scaled down proportionally to fit instead of
  scrolling horizontally.
- **Copy as image** needs browser image clipboard support. If it is unavailable, the action
  reports a failure and **Download image** remains available.
- PNG export uses double resolution unless the image would exceed the browser's 16,384 px
  canvas limit; larger diagrams are scaled down to fit.

## Development

The implementation starts at [the fence renderer](src/client/MermaidFence.tsx) and
[the Host entry](src/host/index.ts). Run these commands from
[the workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/mermaid build
pnpm --filter @dshai/mermaid lint
pnpm --filter @dshai/mermaid typecheck
pnpm --filter @dshai/mermaid test
```

The build copies Mermaid's standalone browser build to `lib/mermaid-runtime.js`; the Host
serves that file and the browser loads it on demand. After building,
[link your checkout](../../docs/development.md#link-a-checkout) at `plugins/mermaid` to try
local changes. To compare the runtime's built-in themes, build the plugin and open
[the theme preview](docs/theme-preview.html). Bundled third-party notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Changelog

[Mermaid diagrams release history](CHANGELOG.md)
