/** Client locale namespace and dictionaries for Mermaid fence labels. */
export const NS = 'mermaid';

export const en = {
  diagram: 'Mermaid diagram',
  error: 'Could not render this Mermaid diagram.',
  expand: 'Expand diagram',
  actions: 'Diagram actions',
  copyCode: 'Copy as code',
  copyImage: 'Copy as image',
  downloadImage: 'Download image',
  copiedCode: 'Code copied',
  copiedImage: 'Image copied',
  imageSaved: 'Image saved',
  downloadStarted: 'Download started',
  copyCodeFailed: 'Could not copy code',
  copyImageFailed: 'Could not copy image',
  downloadFailed: 'Could not save image',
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
  actions: '图表操作',
  copyCode: '复制为代码',
  copyImage: '复制为图片',
  downloadImage: '下载图片',
  copiedCode: '已复制代码',
  copiedImage: '已复制图片',
  imageSaved: '图片已保存',
  downloadStarted: '已开始下载',
  copyCodeFailed: '复制代码失败',
  copyImageFailed: '复制图片失败',
  downloadFailed: '保存图片失败',
  close: '关闭图表',
  zoomControls: '缩放控制',
  zoomOut: '缩小',
  zoomIn: '放大',
};
