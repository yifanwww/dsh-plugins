// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { createMermaidLoader } from '../mermaid-runtime.js';
import type { MermaidApi } from '../mermaid-runtime.js';

function scripts(): HTMLScriptElement[] {
  return Array.from(document.querySelectorAll<HTMLScriptElement>('script[data-dsh-mermaid-runtime]'));
}

function mermaidStub(): MermaidApi {
  return {
    initialize: vi.fn(),
    render: vi.fn(async () => ({ svg: '<svg></svg>' })),
  };
}

function clearInstalledMermaid(): void {
  delete (globalThis as { mermaid?: unknown }).mermaid;
}

beforeEach(() => {
  document.head.innerHTML = '';
  clearInstalledMermaid();
});

afterEach(() => {
  document.head.innerHTML = '';
  clearInstalledMermaid();
  vi.restoreAllMocks();
});

test('loads the same-origin runtime once while pending and reuses its API afterwards', async () => {
  const api = mermaidStub();
  const loader = createMermaidLoader();

  const first = loader.load();
  const script = scripts()[0];
  expect(script).toBeDefined();
  expect(script?.async).toBe(true);
  expect(script?.src).toMatch(/\/dsh-mermaid\/runtime\.js$/);
  expect(loader.load()).toBe(first);

  (globalThis as { mermaid?: unknown }).mermaid = api;
  script?.dispatchEvent(new Event('load'));

  await expect(first).resolves.toBe(api);
  expect(scripts()).toHaveLength(0);
  await expect(loader.load()).resolves.toBe(api);
  expect(scripts()).toHaveLength(0);
});

test('reuses an already-installed Mermaid global without adding a script', async () => {
  const api = mermaidStub();
  (globalThis as { mermaid?: unknown }).mermaid = api;
  const loader = createMermaidLoader();

  await expect(loader.load()).resolves.toBe(api);
  expect(scripts()).toHaveLength(0);
});

test('a failed script request can be retried by the next load', async () => {
  const api = mermaidStub();
  const loader = createMermaidLoader();

  const first = loader.load();
  const firstAssertion = expect(first).rejects.toThrow('could not load the runtime script');
  scripts()[0]?.dispatchEvent(new Event('error'));
  await firstAssertion;
  expect(scripts()).toHaveLength(0);

  const second = loader.load();
  expect(second).not.toBe(first);
  const nextScript = scripts()[0];
  (globalThis as { mermaid?: unknown }).mermaid = api;
  nextScript?.dispatchEvent(new Event('load'));
  await expect(second).resolves.toBe(api);
});

test('a script that loads without the Mermaid API rejects and is removed', async () => {
  const loader = createMermaidLoader();
  const loading = loader.load();
  const assertion = expect(loading).rejects.toThrow('without exposing its API');
  scripts()[0]?.dispatchEvent(new Event('load'));
  await assertion;
  expect(scripts()).toHaveLength(0);
});
