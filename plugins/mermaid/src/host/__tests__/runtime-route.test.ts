import { expect, test, vi } from 'vitest';

import { apply } from '../index.js';
import { createRuntimeRoute } from '../index.js';
import { RUNTIME_PATH } from '../../shared/runtime.js';
import { SETTINGS_ROUTE } from '../../shared/settings.js';

test('serves the bundled Mermaid runtime from the same origin', async () => {
  const runtime = 'globalThis.mermaid = { initialize() {}, render() {} };';
  const route = createRuntimeRoute(async () => runtime);

  expect(RUNTIME_PATH).toBe('/plugin-assets/dshai/mermaid/runtime.js');
  expect(route.kind).toBe('exact');
  expect(route.path).toBe(RUNTIME_PATH);
  expect(route.auth).toBe('anonymous');

  const response = await route.resource(new Request(`http://127.0.0.1${RUNTIME_PATH}`));
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(await response.text()).toBe(runtime);
});

test('registers the runtime and settings routes for the lifetime of the plugin', () => {
  const registered: unknown[] = [];
  const routeDispose = vi.fn();
  const labels: string[] = [];
  const ctx = {
    webServer: {
      register(route: unknown): () => void {
        registered.push(route);
        return routeDispose;
      },
    },
    connection: {
      fetch: {
        register(route: unknown): () => void {
          registered.push(route);
          return routeDispose;
        },
      },
    },
    systemPrompt: {
      section(): () => void {
        return vi.fn();
      },
    },
    effect(effect: () => () => void, label: string): void {
      labels.push(label);
      effect();
    },
  };

  apply(ctx);

  expect(registered).toHaveLength(2);
  expect(registered[0]).toMatchObject({
    kind: 'exact',
    path: RUNTIME_PATH,
    auth: 'anonymous',
  });
  expect(registered[1]).toMatchObject({
    path: SETTINGS_ROUTE,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
  });
  expect(labels).toContain('mermaid: Mermaid runtime route');
  expect(labels).toContain('mermaid: settings route');
});

test('keeps the runtime active and warns when the settings route cannot register', () => {
  const registered: unknown[] = [];
  const warnings: string[] = [];
  const ctx = {
    webServer: {
      register(route: unknown): () => void {
        registered.push(route);
        return vi.fn();
      },
    },
    systemPrompt: {
      section(): () => void {
        return vi.fn();
      },
    },
    logger: { warn: (message: string) => warnings.push(message) },
    effect(effect: () => () => void): void {
      effect();
    },
  };

  apply(ctx);

  expect(registered).toHaveLength(1);
  expect(warnings).toEqual(['mermaid: connection.fetch is unavailable; the settings route was not registered']);
});
