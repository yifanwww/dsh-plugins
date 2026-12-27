# Changelog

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
