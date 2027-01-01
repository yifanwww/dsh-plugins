import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, expect, test, vi } from 'vitest';

import type { DiagramFileActionSource, DiagramFileSaveResult } from '../diagram-download.js';
import {
  fitZoomPercent,
  stepZoomPercent,
  ZOOM_LEVELS,
  ZOOM_MAX,
  ZOOM_MIN,
  zoomExpandedSize,
} from '../MermaidExpanded.js';
import { MermaidFence } from '../MermaidFence.js';
import type { DocumentPortal, MermaidFenceProps, ThemeSnapshotLike } from '../MermaidFence.js';
import type { MermaidApi } from '../mermaid-runtime.js';
import { en } from '../messages.js';

const t = (key: keyof typeof en): string => en[key];

const TestPortal: DocumentPortal = ({ children }) => createPortal(children, document.body);

function useLightTheme<Selected>(selector: (snapshot: ThemeSnapshotLike) => Selected): Selected {
  return selector({ active: { colorScheme: 'light' } });
}

function useDarkTheme<Selected>(selector: (snapshot: ThemeSnapshotLike) => Selected): Selected {
  return selector({ active: { colorScheme: 'dark' } });
}

function mermaidStub(
  render = vi.fn(async () => ({
    svg: '<svg role="img"><text>rendered diagram</text></svg>',
    width: 320,
  })),
): {
  api: MermaidApi;
  initialize: ReturnType<typeof vi.fn>;
  render: typeof render;
} {
  const initialize = vi.fn();
  return { api: { initialize, render }, initialize, render };
}

function layer(overrides: Partial<MermaidFenceProps> = {}): MermaidFenceProps {
  return {
    code: 'flowchart LR\n  A --> B',
    streaming: false,
    children: 'fallback source',
    t,
    useTheme: useLightTheme,
    theme: 'default',
    useDocumentPortal: () => TestPortal,
    load: async () => mermaidStub().api,
    ...overrides,
  };
}

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

function restoreEnvironment(): void {
  vi.unstubAllGlobals();
  if (originalClipboard === undefined) Reflect.deleteProperty(navigator, 'clipboard');
  else Object.defineProperty(navigator, 'clipboard', originalClipboard);
  if (originalCreateObjectUrl === undefined) Reflect.deleteProperty(URL, 'createObjectURL');
  else Object.defineProperty(URL, 'createObjectURL', originalCreateObjectUrl);
  if (originalRevokeObjectUrl === undefined) Reflect.deleteProperty(URL, 'revokeObjectURL');
  else Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectUrl);
}

function setClipboard(clipboard: unknown): void {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
}

function stubObjectUrls(): { readonly create: ReturnType<typeof vi.fn>; readonly revoke: ReturnType<typeof vi.fn> } {
  const create = vi.fn(() => 'blob:mermaid-diagram');
  const revoke = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: create });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: revoke });
  return { create, revoke };
}

function stubImageDecoding(): void {
  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    #source = '';

    get src(): string {
      return this.#source;
    }

    set src(value: string) {
      this.#source = value;
      queueMicrotask(() => {
        this.onload?.();
      });
    }
  }
  vi.stubGlobal('Image', FakeImage);
}

function stubPngCanvas(): {
  readonly context: {
    fillStyle: string;
    fillRect: ReturnType<typeof vi.fn>;
    drawImage: ReturnType<typeof vi.fn>;
  };
} {
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
    callback(new Blob(['png'], { type: 'image/png' }));
  });
  return { context };
}

class FakeClipboardItem {
  readonly items: Record<string, unknown>;

  constructor(items: Record<string, unknown>) {
    this.items = items;
  }
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  restoreEnvironment();
});

test('keeps the code fallback while streaming, then renders the settled diagram', async () => {
  const { api, initialize, render: renderDiagram } = mermaidStub();
  const load = vi.fn(async () => api);
  const view = render(<MermaidFence {...layer({ streaming: true, load })} />);

  expect(screen.getByText('fallback source')).toBeTruthy();
  expect(load).not.toHaveBeenCalled();

  view.rerender(<MermaidFence {...layer({ streaming: false, load })} />);

  const figure = await screen.findByRole('figure', { name: 'Mermaid diagram' });
  await waitFor(() => expect(figure.querySelector('svg')).not.toBeNull());
  expect(screen.queryByText('fallback source')).toBeNull();
  expect(load).toHaveBeenCalledTimes(1);
  expect(initialize).toHaveBeenCalledWith({
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    theme: 'default',
  });
  expect(renderDiagram).toHaveBeenCalledWith(expect.stringMatching(/^dsh-mermaid-/), 'flowchart LR\n  A --> B');
  expect(figure.textContent).toContain('rendered diagram');
  expect((figure.firstElementChild as HTMLElement).style.getPropertyValue('--dsh-mermaid-width')).toBe('320px');
  const describedBy = figure.getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy ?? '')?.textContent).toBe('flowchart LR\n  A --> B');
});

test('uses Mermaid’s dark theme when DSH is dark', async () => {
  const { api, initialize } = mermaidStub();
  render(<MermaidFence {...layer({ useTheme: useDarkTheme, load: async () => api })} />);

  await screen.findByRole('figure', { name: 'Mermaid diagram' });
  expect(initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: 'dark' }));
});

test('maps the selected preset to its light and dark Mermaid companions', async () => {
  const neo = mermaidStub();
  const light = render(<MermaidFence {...layer({ theme: 'neo', load: async () => neo.api })} />);
  await screen.findByRole('figure', { name: 'Mermaid diagram' });
  expect(neo.initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: 'neo' }));
  light.unmount();

  const redux = mermaidStub();
  render(<MermaidFence {...layer({ theme: 'redux-color', useTheme: useDarkTheme, load: async () => redux.api })} />);
  await screen.findByRole('figure', { name: 'Mermaid diagram' });
  expect(redux.initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: 'redux-dark-color' }));

  const forest = mermaidStub();
  render(<MermaidFence {...layer({ theme: 'forest', useTheme: useDarkTheme, load: async () => forest.api })} />);
  await waitFor(() => expect(forest.initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: 'forest' })));
});

test('re-renders when the selected theme preset changes', async () => {
  const { api, initialize, render: renderDiagram } = mermaidStub();
  const load = async (): Promise<MermaidApi> => api;
  const view = render(<MermaidFence {...layer({ load })} />);

  await screen.findByRole('figure', { name: 'Mermaid diagram' });
  expect(renderDiagram).toHaveBeenCalledTimes(1);

  view.rerender(<MermaidFence {...layer({ theme: 'redux', load })} />);
  await waitFor(() => expect(renderDiagram).toHaveBeenCalledTimes(2));
  expect(initialize).toHaveBeenLastCalledWith(expect.objectContaining({ theme: 'redux' }));
});

test('shows a notice above the code fallback when Mermaid rejects the source', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { api } = mermaidStub(vi.fn(async () => Promise.reject(new Error('parse failed'))));
  render(<MermaidFence {...layer({ code: 'not a diagram', load: async () => api })} />);

  expect((await screen.findByRole('alert')).textContent).toBe('Could not render this Mermaid diagram.');
  expect(screen.getByText('fallback source')).toBeTruthy();
  expect(screen.queryByRole('figure')).toBeNull();
});

test('ignores a late result for source that has already changed', async () => {
  const pending: Array<(result: { svg: string; width: number }) => void> = [];
  const renderDiagram = vi.fn(
    () =>
      new Promise<{ svg: string; width: number }>((resolve) => {
        pending.push(resolve);
      }),
  );
  const { api } = mermaidStub(renderDiagram);
  const load = async (): Promise<MermaidApi> => api;
  const view = render(<MermaidFence {...layer({ code: 'first source', children: 'first fallback', load })} />);

  await waitFor(() => expect(renderDiagram).toHaveBeenCalledTimes(1));
  view.rerender(<MermaidFence {...layer({ code: 'second source', children: 'second fallback', load })} />);
  await waitFor(() => expect(renderDiagram).toHaveBeenCalledTimes(2));

  await act(async () => pending[1]?.({ svg: '<svg><text>second diagram</text></svg>', width: 200 }));
  expect(await screen.findByText('second diagram')).toBeTruthy();

  await act(async () => pending[0]?.({ svg: '<svg><text>first diagram</text></svg>', width: 200 }));
  expect(screen.queryByText('first diagram')).toBeNull();
  expect(screen.getByText('second diagram')).toBeTruthy();
});

test('keeps the previous diagram visible while a theme change renders its replacement', async () => {
  let scheme: 'light' | 'dark' = 'light';
  function useChangingTheme<Selected>(selector: (snapshot: ThemeSnapshotLike) => Selected): Selected {
    return selector({ active: { colorScheme: scheme } });
  }
  const pending: Array<(result: { svg: string; width: number }) => void> = [];
  const renderDiagram = vi.fn(
    () =>
      new Promise<{ svg: string; width: number }>((resolve) => {
        pending.push(resolve);
      }),
  );
  const { api } = mermaidStub(renderDiagram);
  const load = async (): Promise<MermaidApi> => api;
  const view = render(<MermaidFence {...layer({ useTheme: useChangingTheme, load })} />);

  await waitFor(() => expect(renderDiagram).toHaveBeenCalledTimes(1));
  await act(async () => pending[0]?.({ svg: '<svg><text>light diagram</text></svg>', width: 200 }));
  expect(await screen.findByText('light diagram')).toBeTruthy();

  scheme = 'dark';
  view.rerender(<MermaidFence {...layer({ useTheme: useChangingTheme, load })} />);
  await waitFor(() => expect(renderDiagram).toHaveBeenCalledTimes(2));
  expect(screen.getByText('light diagram')).toBeTruthy();

  await act(async () => pending[1]?.({ svg: '<svg><text>dark diagram</text></svg>', width: 200 }));
  expect(await screen.findByText('dark diagram')).toBeTruthy();
  expect(screen.queryByText('light diagram')).toBeNull();
});

test('expands a rendered diagram into a dialog and restores focus when closed', async () => {
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api })} />);

  const expand = await screen.findByRole('button', { name: 'Expand diagram' });
  expect(expand.querySelector('[data-icon="fullscreen"]')).not.toBeNull();
  const figure = screen.getByRole('figure', { name: 'Mermaid diagram' });
  expand.focus();
  fireEvent.click(expand);

  const dialog = screen.getByRole('dialog', { name: 'Mermaid diagram' });
  expect(dialog.hasAttribute('data-dsh-mermaid-expanded')).toBe(true);
  expect(dialog.textContent).toContain('rendered diagram');
  expect(figure.querySelector('svg[role="img"]')).toBeNull();
  expect(dialog.querySelector('svg[role="img"]')).not.toBeNull();
  const describedBy = dialog.getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy ?? '')?.textContent).toBe('flowchart LR\n  A --> B');
  const close = screen.getByRole('button', { name: 'Close diagram' });
  expect(close.querySelector('[data-icon="close"]')).not.toBeNull();
  expect(document.activeElement).toBe(close);
  expect(screen.getByRole('figure', { name: 'Mermaid diagram' })).toBe(figure);

  fireEvent.click(close);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(figure.querySelector('svg[role="img"]')).not.toBeNull();
  expect(document.activeElement).toBe(expand);
});

test('closes the enlarged diagram with Escape or a backdrop press and keeps focus inside', async () => {
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api })} />);

  const expand = await screen.findByRole('button', { name: 'Expand diagram' });
  const open = (): HTMLElement => {
    expand.focus();
    fireEvent.click(expand);
    return screen.getByRole('button', { name: 'Close diagram' });
  };

  const close = open();
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zoom in' }));
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(close);
  expand.focus();
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(close);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(expand);

  open();
  const mask = document.querySelector<HTMLElement>('[data-dsh-mermaid-mask]');
  if (mask === null) throw new Error('the enlarged diagram did not render a mask');
  fireEvent.click(mask);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(expand);
});

test('closes the enlarged diagram when the source starts streaming again', async () => {
  const { api } = mermaidStub();
  const load = async (): Promise<MermaidApi> => api;
  const view = render(<MermaidFence {...layer({ load })} />);

  const expand = await screen.findByRole('button', { name: 'Expand diagram' });
  fireEvent.click(expand);
  expect(screen.getByRole('dialog', { name: 'Mermaid diagram' })).toBeTruthy();

  view.rerender(<MermaidFence {...layer({ streaming: true, load })} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Expand diagram' })).toBeNull();
});

test('renders the enlarged diagram inline when the host supplies no document portal', async () => {
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ useDocumentPortal: undefined, load: async () => api })} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Expand diagram' }));
  expect(screen.getByRole('dialog', { name: 'Mermaid diagram' })).toBeTruthy();
});

test('opens enlarged diagrams at their natural or fitted size, capped at 250%', () => {
  const small = '<svg viewBox="0 0 200 100"></svg>';
  const wide = '<svg viewBox="0 0 400 200"></svg>';
  const tall = '<svg viewBox="0 0 200 400"></svg>';

  expect(fitZoomPercent(small, 200, { width: 800, height: 600 })).toBe(250);
  expect(fitZoomPercent(wide, 400, { width: 600, height: 400 })).toBe(150);
  expect(fitZoomPercent(wide, 400, { width: 300, height: 600 })).toBe(100);
  expect(fitZoomPercent(tall, 200, { width: 800, height: 300 })).toBe(100);
  expect(fitZoomPercent('<svg></svg>', 200, { width: 800, height: 600 })).toBeUndefined();
  expect(fitZoomPercent(small, 200, { width: 0, height: 600 })).toBeUndefined();
});

test('zooms the expanded diagram between 25% and 250%', async () => {
  const { api } = mermaidStub(
    vi.fn(async () => ({
      svg: '<svg role="img" viewBox="0 0 400 200"><text>zoomable diagram</text></svg>',
      width: 400,
    })),
  );
  render(<MermaidFence {...layer({ load: async () => api })} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Expand diagram' }));
  const dialog = screen.getByRole('dialog', { name: 'Mermaid diagram' });
  const canvas = dialog.querySelector('svg[role="img"]')?.parentElement;
  if (!(canvas instanceof HTMLElement)) throw new Error('the enlarged diagram did not render a canvas');
  const zoomOut = screen.getByRole('button', { name: 'Zoom out' });
  const zoomIn = screen.getByRole('button', { name: 'Zoom in' });

  expect(canvas.style.width).toBe('400px');
  expect(canvas.style.height).toBe('200px');
  expect(screen.getByText('100%')).toBeTruthy();

  for (const level of [110, 125, 150, 175, 200, 250]) {
    fireEvent.click(zoomIn);
    expect(screen.getByText(`${level}%`)).toBeTruthy();
  }
  expect(screen.getByText('250%')).toBeTruthy();
  expect(canvas.style.width).toBe('1000px');
  expect(canvas.style.height).toBe('500px');
  expect(zoomIn.getAttribute('aria-disabled')).toBe('true');
  zoomIn.focus();
  fireEvent.click(zoomIn);
  expect(screen.getByText('250%')).toBeTruthy();
  expect(document.activeElement).toBe(zoomIn);

  for (const level of [200, 175, 150, 125, 110, 100, 90, 80, 67, 50, 33, 25]) {
    fireEvent.click(zoomOut);
    expect(screen.getByText(`${level}%`)).toBeTruthy();
  }
  expect(screen.getByText('25%')).toBeTruthy();
  expect(canvas.style.width).toBe('100px');
  expect(canvas.style.height).toBe('50px');
  expect(zoomOut.getAttribute('aria-disabled')).toBe('true');
  zoomOut.focus();
  fireEvent.click(zoomOut);
  expect(screen.getByText('25%')).toBeTruthy();
  expect(document.activeElement).toBe(zoomOut);
});

test('steps zoom percentages through the preset levels within bounds', () => {
  expect(fitZoomPercent('<svg viewBox="0 0 400 200"></svg>', 400, { width: 580, height: 290 })).toBe(145);
  expect(stepZoomPercent(145, -1)).toBe(125);
  expect(stepZoomPercent(145, 1)).toBe(150);
  expect(stepZoomPercent(100, -1)).toBe(90);
  expect(stepZoomPercent(100, 1)).toBe(110);
  expect(stepZoomPercent(67, -1)).toBe(50);
  expect(stepZoomPercent(67, 1)).toBe(80);
  const upward = [ZOOM_MIN];
  while (upward[upward.length - 1] !== ZOOM_MAX) {
    upward.push(stepZoomPercent(upward[upward.length - 1] ?? ZOOM_MIN, 1));
  }
  expect(upward).toEqual([...ZOOM_LEVELS]);
  const downward = [ZOOM_MAX];
  while (downward[downward.length - 1] !== ZOOM_MIN) {
    downward.push(stepZoomPercent(downward[downward.length - 1] ?? ZOOM_MAX, -1));
  }
  expect(downward).toEqual([...ZOOM_LEVELS].reverse());
  expect(stepZoomPercent(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
  expect(stepZoomPercent(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
  expect(zoomExpandedSize('<svg viewBox="0 0 400 200"></svg>', 400, 25)).toEqual({ width: 100, height: 50 });
  expect(zoomExpandedSize('<svg viewBox="0 0 400 200"></svg>', 400, 250)).toEqual({ width: 1000, height: 500 });
});

test('opens the diagram actions menu with copy options and supports keyboard navigation', async () => {
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api })} />);

  const trigger = await screen.findByRole('button', { name: 'Diagram actions' });
  expect(trigger.querySelector('[data-icon="ellipsis"]')).not.toBeNull();
  fireEvent.click(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('menu', { name: 'Diagram actions' })).toBeTruthy();
  const copyCode = screen.getByRole('menuitem', { name: 'Copy as code' });
  const copyImage = screen.getByRole('menuitem', { name: 'Copy as image' });
  const downloadImage = screen.getByRole('menuitem', { name: 'Download image' });
  expect(copyCode.querySelector('[data-icon="inspect"]')?.getAttribute('width')).toBe('14');
  expect(copyImage.querySelector('[data-icon="link-image"]')?.getAttribute('width')).toBe('14');
  expect(downloadImage.querySelector('[data-icon="download"]')?.getAttribute('width')).toBe('14');
  expect(document.activeElement).toBe(copyCode);

  fireEvent.keyDown(copyCode, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(copyImage);
  fireEvent.keyDown(copyImage, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(downloadImage);
  fireEvent.keyDown(downloadImage, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(copyCode);
  fireEvent.keyDown(copyCode, { key: 'End' });
  expect(document.activeElement).toBe(downloadImage);
  fireEvent.keyDown(downloadImage, { key: 'Home' });
  expect(document.activeElement).toBe(copyCode);
  fireEvent.keyDown(copyCode, { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(trigger);

  fireEvent.keyDown(trigger, { key: 'ArrowUp' });
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Download image' }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);

  fireEvent.click(trigger);
  expect(screen.getByRole('menu')).toBeTruthy();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('menu')).toBeNull();
});

test('copies the Mermaid source as code and announces success', async () => {
  const writeText = vi.fn(async (_text: string) => {});
  setClipboard({ writeText });
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api })} />);

  const trigger = await screen.findByRole('button', { name: 'Diagram actions' });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy as code' }));

  expect(writeText).toHaveBeenCalledWith('flowchart LR\n  A --> B');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Code copied'));
  expect(screen.getByRole('alert').querySelector('[data-icon="check-circle"]')).not.toBeNull();
});

test('reports a failed code copy when the clipboard rejects', async () => {
  setClipboard({ writeText: vi.fn(async () => Promise.reject(new Error('denied'))) });
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api })} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Diagram actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy as code' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Could not copy code'));
  expect(screen.getByRole('alert').querySelector('[data-icon="warning-triangle"]')).not.toBeNull();
});

test('copies the rendered diagram as a PNG image on the card background', async () => {
  const write = vi.fn(async (_items: readonly ClipboardItem[]) => {});
  setClipboard({ write });
  vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  stubImageDecoding();
  const { context } = stubPngCanvas();
  const { create, revoke } = stubObjectUrls();
  const { api } = mermaidStub(
    vi.fn(async () => ({
      svg:
        '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 320 160" style="max-width: 320px;" width="100%">' +
        '<text>rendered diagram</text></svg>',
      width: 320,
    })),
  );
  render(<MermaidFence {...layer({ load: async () => api })} />);

  const trigger = await screen.findByRole('button', { name: 'Diagram actions' });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy as image' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Image copied'));
  expect(write).toHaveBeenCalledTimes(1);
  const items = (write.mock.calls[0]?.[0] ?? []) as unknown as FakeClipboardItem[];
  expect(items).toHaveLength(1);
  const png = items[0]?.items['image/png'] as Promise<Blob>;
  const blob = await png;
  expect(blob.type).toBe('image/png');
  expect(context.fillStyle).toBe('#ffffff');
  expect(context.fillRect).toHaveBeenCalledWith(0, 0, 704, 384);
  expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 32, 32, 640, 320);
  expect(create).toHaveBeenCalledTimes(1);
  expect(revoke).toHaveBeenCalledWith('blob:mermaid-diagram');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test('reports a failed image copy when the clipboard rejects', async () => {
  const write = vi.fn(async () => {
    throw new Error('denied');
  });
  setClipboard({ write });
  vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  stubImageDecoding();
  stubPngCanvas();
  stubObjectUrls();
  const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { api } = mermaidStub(
    vi.fn(async () => ({
      svg: '<svg viewBox="0 0 320 160"><text>rendered diagram</text></svg>',
      width: 320,
    })),
  );
  render(<MermaidFence {...layer({ load: async () => api })} />);

  const trigger = await screen.findByRole('button', { name: 'Diagram actions' });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy as image' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Could not copy image'));
  expect(errorLog).toHaveBeenCalled();
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test('downloads the diagram as a PNG through the native Save As flow', async () => {
  stubImageDecoding();
  stubPngCanvas();
  const { create, revoke } = stubObjectUrls();
  let savedBlob: Blob | undefined;
  const save = vi.fn(
    async (source: DiagramFileActionSource, mode: 'download' | 'saveAs'): Promise<DiagramFileSaveResult> => {
      expect(source.name).toBe('mermaid-diagram.png');
      expect(source.mediaType).toBe('image/png');
      expect(mode).toBe('saveAs');
      savedBlob = await source.read(new AbortController().signal);
      return { status: 'saved', path: 'C:/tmp/mermaid-diagram.png' };
    },
  );
  const { api } = mermaidStub(
    vi.fn(async () => ({
      svg: '<svg viewBox="0 0 320 160"><text>rendered diagram</text></svg>',
      width: 320,
    })),
  );
  render(<MermaidFence {...layer({ load: async () => api, resolveFileActions: () => ({ canSaveAs: true, save }) })} />);

  const trigger = await screen.findByRole('button', { name: 'Diagram actions' });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Download image' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Image saved'));
  expect(save).toHaveBeenCalledTimes(1);
  expect(savedBlob?.type).toBe('image/png');
  expect(create).toHaveBeenCalledTimes(1);
  expect(revoke).toHaveBeenCalledWith('blob:mermaid-diagram');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test('uses a browser download when native Save As is unavailable', async () => {
  stubImageDecoding();
  stubPngCanvas();
  stubObjectUrls();
  const save = vi.fn(
    async (_source: DiagramFileActionSource, _mode: 'download' | 'saveAs'): Promise<DiagramFileSaveResult> => ({
      status: 'requested',
    }),
  );
  const { api } = mermaidStub(
    vi.fn(async () => ({
      svg: '<svg viewBox="0 0 320 160"><text>rendered diagram</text></svg>',
      width: 320,
    })),
  );
  render(
    <MermaidFence {...layer({ load: async () => api, resolveFileActions: () => ({ canSaveAs: false, save }) })} />,
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Diagram actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Download image' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Download started'));
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'mermaid-diagram.png', mediaType: 'image/png' }),
    'download',
  );
});

test('stays quiet when the Save As dialog is cancelled', async () => {
  const save = vi.fn(async (): Promise<DiagramFileSaveResult> => ({ status: 'cancelled' }));
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api, resolveFileActions: () => ({ canSaveAs: true, save }) })} />);

  const trigger = await screen.findByRole('button', { name: 'Diagram actions' });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Download image' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  await act(async () => {});

  expect(screen.queryByRole('alert')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test('reports a failed download when saving rejects', async () => {
  const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  const save = vi.fn(async (): Promise<DiagramFileSaveResult> => {
    throw new Error('save failed');
  });
  const { api } = mermaidStub();
  render(<MermaidFence {...layer({ load: async () => api, resolveFileActions: () => ({ canSaveAs: true, save }) })} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Diagram actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Download image' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Could not save image'));
  expect(errorLog).toHaveBeenCalled();
});

test('falls back to a browser download when file actions are unavailable', async () => {
  stubImageDecoding();
  stubPngCanvas();
  const { create, revoke } = stubObjectUrls();
  let clicked: { readonly href: string; readonly download: string } | undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    clicked = { href: this.href, download: this.download };
  });
  const { api } = mermaidStub(
    vi.fn(async () => ({
      svg: '<svg viewBox="0 0 320 160"><text>rendered diagram</text></svg>',
      width: 320,
    })),
  );
  render(<MermaidFence {...layer({ load: async () => api })} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Diagram actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Download image' }));

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Download started'));
  expect(create).toHaveBeenCalledTimes(2);
  expect(clicked).toEqual({ href: 'blob:mermaid-diagram', download: 'mermaid-diagram.png' });
  expect(revoke).toHaveBeenCalledTimes(2);
  expect(document.querySelector('a[download]')).toBeNull();
});
