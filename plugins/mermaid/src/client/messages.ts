/** Client locale namespace and dictionaries for Mermaid fence labels. */
export const NS = 'mermaid';

export const en = {
  diagram: 'Mermaid diagram',
  error: 'Could not render this Mermaid diagram.',
  expand: 'Expand diagram',
  close: 'Close diagram',
  zoomControls: 'Zoom controls',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
};

export type MessageKey = keyof typeof en;

export const zh: Record<MessageKey, string> = {
  diagram: 'Mermaid 图表',
  error: '无法渲染这个 Mermaid 图表。',
  expand: '放大图表',
  close: '关闭图表',
  zoomControls: '缩放控制',
  zoomOut: '缩小',
  zoomIn: '放大',
};
