import { expect, test, vi } from 'vitest';

import { apply } from '../index.js';
import { createRuntimeRoute } from '../index.js';
import { RUNTIME_PATH } from '../../shared/runtime.js';

test('serves the bundled Mermaid runtime from the same origin', async () => {
  const runtime = 'globalThis.mermaid = { initialize() {}, render() {} };';
  const route = createRuntimeRoute(async () => runtime);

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

test('registers the runtime route for the lifetime of the plugin', () => {
  let registered: unknown;
  const routeDispose = vi.fn();
  const labels: string[] = [];
  const ctx = {
    webServer: {
      register(route: unknown): () => void {
        registered = route;
        return routeDispose;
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

  expect(registered).toMatchObject({
    kind: 'exact',
    path: RUNTIME_PATH,
    auth: 'anonymous',
  });
  expect(labels).toContain('mermaid: Mermaid runtime route');
});
