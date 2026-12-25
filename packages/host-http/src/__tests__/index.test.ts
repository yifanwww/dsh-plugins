import type { Context } from '@deepseek-ai/cordis';
import { expect, test } from 'vitest';
import {
  createRouteGuard,
  getSubprocess,
  jsonResponse,
  mapWithConcurrency,
  okResponse,
  readJsonBody,
  requestUrl,
} from '../index.js';

function context(properties: Record<string, unknown> = {}): Context {
  return properties as unknown as Context;
}

test('getSubprocess reads the service and treats a missing or unavailable service as absent', () => {
  const service = { resolveExecutable: async () => undefined, spawn: async () => undefined };
  expect(getSubprocess(context({ get: (name: string) => (name === 'subprocess' ? service : undefined) }))).toBe(
    service,
  );
  expect(getSubprocess(context())).toBeUndefined();
  expect(
    getSubprocess(
      context({
        get: () => {
          throw new Error('service unavailable');
        },
      }),
    ),
  ).toBeUndefined();
});

test('mapWithConcurrency preserves input order and bounds concurrent work', async () => {
  let active = 0;
  let peak = 0;
  const result = await mapWithConcurrency([10, 20, 30, 40, 50], 2, async (value, index) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, index % 2 === 0 ? 1 : 0));
    active -= 1;
    return `${index}:${value}`;
  });

  expect(result).toStrictEqual(['0:10', '1:20', '2:30', '3:40', '4:50']);
  expect(peak).toBe(2);
  await expect(mapWithConcurrency([], 2, async () => 'unreachable')).resolves.toStrictEqual([]);
});

test('JSON responses carry the requested status and no-store headers', async () => {
  const response = jsonResponse(418, { error: 'teapot' });
  expect(response.status).toBe(418);
  expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
  expect(response.headers.get('cache-control')).toBe('no-store');
  await expect(response.json()).resolves.toStrictEqual({ error: 'teapot' });
});

test('okResponse adds ok to the payload', async () => {
  const response = okResponse({ settings: { enabled: true } });
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toStrictEqual({ ok: true, settings: { enabled: true } });
  await expect(okResponse().json()).resolves.toStrictEqual({ ok: true });
});

test('requestUrl resolves relative request URLs against the fixed base', () => {
  const url = requestUrl({ url: '/api/example?q=1' } as Request, () => new Error('not used'));
  expect(url.href).toBe('http://dsh.local/api/example?q=1');
});

test('requestUrl reports an invalid URL through the plugin error factory', () => {
  const sentinel = new Error('invalid request');
  const messages: string[] = [];
  const invalidRequest = (message: string): Error => {
    messages.push(message);
    return sentinel;
  };

  let thrown: unknown;
  try {
    requestUrl({ url: 'http://[' } as Request, invalidRequest);
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBe(sentinel);
  expect(messages).toStrictEqual(['The request URL is invalid.']);
});

test('readJsonBody returns a JSON object', async () => {
  const request = new Request('http://dsh.local/api/example', {
    method: 'POST',
    body: '{"name":"value"}',
  });
  await expect(readJsonBody(request, () => new Error('not used'))).resolves.toStrictEqual({ name: 'value' });
});

test.each([
  ['{', 'The request body must be JSON.'],
  ['null', 'The request body must be a JSON object.'],
  ['[]', 'The request body must be a JSON object.'],
  ['"text"', 'The request body must be a JSON object.'],
])('readJsonBody rejects %s through the plugin error factory', async (body, expectedMessage) => {
  const sentinel = new Error('invalid request');
  const messages: string[] = [];
  const invalidRequest = (message: string): Error => {
    messages.push(message);
    return sentinel;
  };

  let thrown: unknown;
  try {
    await readJsonBody(
      new Request('http://dsh.local/api/example', {
        method: 'POST',
        body,
      }),
      invalidRequest,
    );
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBe(sentinel);
  expect(messages).toStrictEqual([expectedMessage]);
});

test('createRouteGuard returns successful responses unchanged without logging', async () => {
  const warnings: string[] = [];
  const guard = createRouteGuard(context({ logger: { warn: (message: string) => warnings.push(message) } }), {
    name: 'probe',
    isExpectedError: () => false,
    errorResponse: () => jsonResponse(500, { ok: false }),
  });
  const handler = guard('state', async () => jsonResponse(201, { ok: true }));

  const response = await handler(new Request('http://dsh.local/api/state'));
  expect(response.status).toBe(201);
  await expect(response.json()).resolves.toStrictEqual({ ok: true });
  expect(warnings).toStrictEqual([]);
});

test('createRouteGuard lets the plugin render expected errors without logging', async () => {
  const warnings: string[] = [];
  const expected = new Error('expected failure');
  const guard = createRouteGuard(context({ logger: { warn: (message: string) => warnings.push(message) } }), {
    name: 'probe',
    isExpectedError: (error) => error === expected,
    errorResponse: (error) => jsonResponse(409, { ok: false, error: error instanceof Error ? error.message : '' }),
  });
  const handler = guard('state', async () => {
    throw expected;
  });

  const response = await handler(new Request('http://dsh.local/api/state'));
  expect(response.status).toBe(409);
  await expect(response.json()).resolves.toStrictEqual({ ok: false, error: 'expected failure' });
  expect(warnings).toStrictEqual([]);
});

test('createRouteGuard logs unexpected Error and non-Error failures before returning the plugin response', async () => {
  const warnings: string[] = [];
  const guard = createRouteGuard(context({ logger: { warn: (message: string) => warnings.push(message) } }), {
    name: 'probe',
    isExpectedError: () => false,
    errorResponse: (error) =>
      jsonResponse(500, { ok: false, error: error instanceof Error ? error.message : String(error) }),
  });
  const fromError = guard('items', async () => {
    throw new Error('boom');
  });
  const fromValue = guard('detail', async () => {
    throw 'plain failure';
  });

  const first = await fromError(new Request('http://dsh.local/api/items'));
  expect(first.status).toBe(500);
  await expect(first.json()).resolves.toStrictEqual({ ok: false, error: 'boom' });
  const second = await fromValue(new Request('http://dsh.local/api/detail'));
  await expect(second.json()).resolves.toStrictEqual({ ok: false, error: 'plain failure' });
  expect(warnings).toStrictEqual(['probe: items route failed: boom', 'probe: detail route failed: plain failure']);
});
