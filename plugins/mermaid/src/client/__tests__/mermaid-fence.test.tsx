import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, expect, test, vi } from 'vitest';

import { fitExpandedSize } from '../MermaidExpanded.js';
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
    useDocumentPortal: () => TestPortal,
    load: async () => mermaidStub().api,
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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

test('fits enlarged diagrams to the viewport without shrinking them below natural size', () => {
  const small = '<svg viewBox="0 0 200 100"></svg>';
  const wide = '<svg viewBox="0 0 400 200"></svg>';
  const tall = '<svg viewBox="0 0 200 400"></svg>';

  expect(fitExpandedSize(small, 200, { width: 800, height: 600 })).toEqual({ width: 800, height: 400 });
  expect(fitExpandedSize(wide, 400, { width: 300, height: 600 })).toEqual({ width: 400, height: 200 });
  expect(fitExpandedSize(tall, 200, { width: 800, height: 300 })).toEqual({ width: 200, height: 400 });
  expect(fitExpandedSize('<svg></svg>', 200, { width: 800, height: 600 })).toBeUndefined();
  expect(fitExpandedSize(small, 200, { width: 0, height: 600 })).toBeUndefined();
});
