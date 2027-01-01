# Changelog

## 0.3.0 (2027-01-01)

### Breaking Changes

- The selected theme no longer carries over from earlier versions. To keep it, copy
  `$DSH_HOME/storages/dsh-plugin-mermaid/config.json` to
  `$DSH_HOME/storages/@dshai-mermaid/config.json` before opening
  **Plugins → Mermaid diagrams → Settings**, or choose the theme again there. Otherwise the
  theme returns to **Default**.

## 0.2.2 (2026-12-29)

### Added

- A new illustrated guide in Plugin Manager shows how to try a flowchart in chat, zoom in,
  export a PNG and change themes. It’s available in English and Chinese.

## 0.2.1 (2026-12-29)

### Fixed

- Wide diagrams now shrink proportionally to fit the chat card instead of scrolling horizontally.
  Diagrams that already fit keep their natural size.

## 0.2.0 (2026-12-28)

### Breaking Changes

- Mermaid diagrams now require dsh 0.4.x, including 0.4.0-rc.1. Upgrade dsh to 0.4.0-rc.1 or later
  before updating the plugin; dsh 0.3.x is no longer supported.

### Added

- Open **Plugins**, select **Mermaid diagrams**, and open its **Settings** tab to choose the theme
  used for every rendered diagram. **Default**, **Neo**, **Redux**, **Redux color**, and **Classic**
  follow DSH's light and dark appearance, while **Forest**, **Neutral**, and **Base** keep their
  light appearance in both modes. Changes save immediately, update diagrams already in the
  conversation, and are shared by Web and Desktop clients using the same dsh home.

## 0.1.0 (2026-12-27)

### Added

- Install from npm with `dsh plugin add @dshai/mermaid`. On Desktop, enter `@dshai/mermaid` in
  **Plugins → Add plugin**.
- A fenced code block whose language is `mermaid` renders as an SVG diagram in chat once its
  reply has settled. While the reply is streaming, or when Mermaid cannot parse the source, the
  ordinary code block stays visible; a parse error also shows an error notice above it.
- Rendered diagrams follow DSH's light or dark appearance, and Mermaid's browser runtime loads
  only when the first diagram needs it.
- Expand a diagram into a viewport-filling overlay with floating zoom controls from 25% to 250%.
  Close the overlay with its close button, `Esc`, or a click on the backdrop.
- Use the diagram actions menu to **Copy as code**, **Copy as image**, or **Download image**.
  Image export creates a PNG on the diagram's current background at double resolution with 16 px
  of padding, uses the system Save As dialog on Desktop or a browser download on Web, and confirms
  completion with a toast.
- While the plugin is active, the agent is guided to prefer Mermaid diagrams for flows,
  architecture, relationships, hierarchies, states, and similar connected structure, and to
  include them proactively. The guidance is removed when the plugin is disabled or unloaded.
