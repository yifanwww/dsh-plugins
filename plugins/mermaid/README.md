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

A fenced code block whose language is `mermaid` becomes an SVG diagram once its reply has settled.
While the reply is still streaming, the ordinary code block stays visible; if Mermaid cannot parse
the source, the code block stays and a short error notice appears above it. A rendered diagram has
an expand button in its top-right corner that opens the graph in a viewport-filling overlay. Next
to it is an actions menu with **Copy as code**, **Copy as image**, and **Download image**. The first
copies the Mermaid source; the other two export a PNG of the diagram on the card's current
background at double resolution with 16 px of padding. **Download image** opens the system Save As
dialog on Desktop and starts a browser download on Web. A toast confirms each action. Close the
overlay with its close button, `Esc`, or a click on the backdrop outside the dialog. The enlarged
view has floating zoom-in and zoom-out controls at the bottom from 25% to 250%.

While the plugin is active, it also tells the agent to prefer Mermaid diagrams for flows,
architecture, relationships, hierarchies, states, and similar connected structure, and to include
them proactively without waiting for an explicit diagram request. The guidance is retired when the
plugin is disabled or unloaded.

The diagram uses the selected Mermaid theme and follows DSH's light or dark appearance for themes
with a dark variant. Mermaid's browser runtime is loaded from a same-origin route registered by
this plugin, and only when the first diagram needs it. The diagram source stays in the
conversation.

## Usage

Ask for a Mermaid diagram in a reply, or include a fenced block:

````markdown
```mermaid
flowchart LR
  A[Ask for a diagram] --> B[Mermaid source]
  B --> C[Rendered graph]
```
````

Only the `mermaid` language word is recognized. Rendering starts after the message settles; the
diagram then replaces the code block. A diagram keeps its natural size when it fits the chat card
and scales down proportionally to fit when it is wider. Use the expand button at the top-right
corner of a rendered diagram to view the whole graph in a larger overlay. The enlarged graph opens
at its natural size or a larger fit to the viewport, up to 250%, and scrolls when it exceeds the
viewport. Use the floating controls at the bottom of the dialog to step through the zoom presets
25%, 33%, 50%, 67%, 80%, 90%, 100%, 110%, 125%, 150%, 175%, 200%, and 250%; the opening fitted or
natural size is the baseline. The actions menu next to the expand button copies the diagram source
as code, copies the diagram as an image, or downloads it as a PNG file.

### Theme

Open **Plugins**, select **Mermaid diagrams**, and open its **Settings** tab to choose the theme
used for every rendered diagram. **Default**, **Neo**, **Redux**, **Redux color**, and **Classic**
follow DSH's light and dark appearance with their matching light or dark Mermaid theme.
**Forest**, **Neutral**, and **Base** are light-only Mermaid themes and keep their light appearance
in both modes. Changes save immediately, update diagrams already in the conversation, and are
shared by Web and Desktop clients using the same dsh home.

## Limitations

- Only a fenced code block whose language word is exactly `mermaid` is rendered. Mermaid source in
  prose or under another language label stays as text.
- Rendering starts only after the reply has settled. While the reply is streaming, the ordinary
  code block stays visible; if Mermaid cannot parse the source, the code block remains with an
  error notice above it.
- Diagrams wider than the chat card are scaled down proportionally to fit instead of scrolling
  horizontally.
- **Copy as image** needs a browser with image clipboard support. If it is unavailable, the
  action reports a failure and **Download image** remains available.
- PNG export uses double resolution unless the image would exceed the browser's 16,384 px canvas
  limit; larger diagrams are scaled down to fit.

## Development

Edit `src/client/MermaidFence.tsx` for the layer, `src/client/MermaidExpanded.tsx` for the enlarged
view, `src/client/DiagramActions.tsx` for the actions menu, `src/client/diagram-image.ts` for PNG
export, `src/client/diagram-download.ts` for the save flow, `src/client/mermaid-runtime.ts` for
lazy runtime loading, `src/client/settings.ts` for the settings store, and
`src/client/settings-form.tsx` for the Plugins settings form. Theme presets live in
`src/shared/theme.ts`; the Host routes live in `src/host/index.ts` and `src/host/settings.ts`. Run
these commands from the [workspace root](../../docs/development.md).

```sh
pnpm --filter @dshai/mermaid build
pnpm --filter @dshai/mermaid lint
pnpm --filter @dshai/mermaid typecheck
pnpm --filter @dshai/mermaid test
```

The build copies Mermaid's standalone browser build to `lib/mermaid-runtime.js`; the Host serves
that file and the browser loads it on demand. After building,
[link your checkout](../../docs/development.md#link-a-checkout) at `plugins/mermaid` to try local
changes. To compare the runtime's built-in themes, build the plugin and open
[the theme preview](docs/theme-preview.html). Bundled third-party notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Changelog

[Mermaid diagrams release history](CHANGELOG.md)
