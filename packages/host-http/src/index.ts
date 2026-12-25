/**
 * Host-side helpers shared by plugin Fetch routes.
 *
 * This package is private and source-only. Consuming plugins keep it in
 * `devDependencies` and bundle it into their Host entry, so nothing here may
 * rely on workspace-only runtime resolution.
 */
import type { Context } from '@deepseek-ai/cordis';
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';

/** A handler accepted by DSH's authenticated Fetch routes. */
export type RouteHandler = (request: Request) => Promise<Response>;

/** The subprocess operations used from DSH's optional service. */
export type SubprocessLike = Pick<SubprocessRuntime, 'resolveExecutable' | 'spawn'>;

/** Creates the consuming plugin's error for an invalid request. */
export type InvalidRequestFactory = (message: string) => Error;

/**
 * Read DSH's optional subprocess service without making a missing or
 * unavailable service fail route registration.
 */
export function getSubprocess(ctx: Context): SubprocessLike | undefined {
  try {
    const service: unknown = typeof ctx.get === 'function' ? ctx.get('subprocess') : undefined;
    return service as SubprocessLike | undefined;
  } catch {
    return undefined;
  }
}

/**
 * Run a worker over values with a bounded number of concurrent calls, keeping
 * results in the input order.
 */
export async function mapWithConcurrency<T, R>(
  values: readonly T[],
  limit: number,
  worker: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(values.length);
  let next = 0;
  const run = async () => {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await worker(values[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, run));
  return results;
}

/** Build an uncached JSON response. */
export function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/** Build a successful JSON response while preserving the plugin's payload shape. */
export function okResponse(payload: object = {}): Response {
  return jsonResponse(200, { ok: true, ...payload });
}

/** Parse the request URL against a fixed origin, reporting failures through the plugin's error type. */
export function requestUrl(request: Request, invalidRequest: InvalidRequestFactory): URL {
  try {
    return new URL(request.url, 'http://dsh.local');
  } catch {
    throw invalidRequest('The request URL is invalid.');
  }
}

/** Read a JSON object body, reporting malformed or non-object input through the plugin's error type. */
export async function readJsonBody(
  request: Request,
  invalidRequest: InvalidRequestFactory,
): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw invalidRequest('The request body must be JSON.');
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw invalidRequest('The request body must be a JSON object.');
  }
  return body as Record<string, unknown>;
}

/** Plugin-specific error policy applied by {@link createRouteGuard}. */
export interface RouteGuardOptions {
  /** Plugin name prefix for unexpected-failure warnings. */
  readonly name: string;
  /** Whether an error is expected domain behavior and should not be logged. */
  readonly isExpectedError: (error: unknown) => boolean;
  /** Build the plugin's public error response. */
  readonly errorResponse: (error: unknown) => Response;
}

/**
 * Bind one plugin's warning and error-response policy to a route wrapper.
 *
 * Unexpected failures are logged with the plugin name and route label before
 * the plugin's error response is returned. Expected domain failures are not
 * logged because their response already describes them.
 */
export function createRouteGuard(
  ctx: Context,
  options: RouteGuardOptions,
): (label: string, handler: RouteHandler) => RouteHandler {
  return (label, handler) => async (request) => {
    try {
      return await handler(request);
    } catch (error) {
      if (!options.isExpectedError(error)) {
        const message = error instanceof Error ? error.message : String(error);
        ctx.logger?.warn?.(`${options.name}: ${label} route failed: ${message}`);
      }
      return options.errorResponse(error);
    }
  };
}
