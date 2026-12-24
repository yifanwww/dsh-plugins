const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'link',
  'meta',
  'base',
  'svg',
  'math',
  'video',
  'audio',
  'source',
  'track',
  'canvas',
  'template',
  'noscript',
]);
const ALLOWED_ATTRIBUTES = new Set([
  'href',
  'src',
  'alt',
  'title',
  'colspan',
  'rowspan',
  'start',
  'align',
  'lang',
  'dir',
  'width',
  'height',
]);

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatShortDate(value: unknown): string {
  const date = parseDate(value);
  if (date === null) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(
    undefined,
    sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' },
  ).format(date);
}

export function formatDateTime(value: unknown): string {
  const date = parseDate(value);
  if (date === null) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function sanitizeGitHubHtml(html: unknown, baseUrl = 'https://github.com'): string {
  if (typeof html !== 'string' || html.trim() === '') return '';
  if (typeof window.DOMParser !== 'function') return '';
  const parsed = new window.DOMParser().parseFromString(html, 'text/html');
  const clean = (parent: Element): void => {
    for (const child of Array.from(parent.children)) {
      const tag = child.tagName.toLowerCase();
      if (BLOCKED_TAGS.has(tag)) {
        child.remove();
        continue;
      }
      for (const attribute of Array.from(child.attributes)) {
        const name = attribute.name.toLowerCase();
        if (!ALLOWED_ATTRIBUTES.has(name)) {
          child.removeAttribute(attribute.name);
          continue;
        }
        if (name === 'href' || name === 'src') {
          let url: URL;
          try {
            url = new URL(attribute.value.trim(), baseUrl);
          } catch {
            child.removeAttribute(attribute.name);
            continue;
          }
          if (url.protocol !== 'https:' && url.protocol !== 'http:') {
            child.removeAttribute(attribute.name);
            continue;
          }
          child.setAttribute(attribute.name, url.href);
        }
      }
      if (tag === 'a' && child.hasAttribute('href')) {
        child.setAttribute('target', '_blank');
        child.setAttribute('rel', 'noopener noreferrer');
      }
      clean(child);
    }
  };
  clean(parsed.body);
  return parsed.body.innerHTML;
}
