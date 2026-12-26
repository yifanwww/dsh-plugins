/**
 * Host half of @dshai/mermaid.
 *
 * Serves Mermaid's standalone browser runtime from the Host's own origin.
 * The browser half loads this file only when a settled `mermaid` fence first
 * appears, so the diagram engine does not add to the page's startup payload.
 */
import { readFile } from 'node:fs/promises';

import { RUNTIME_PATH } from '../shared/runtime.js';

export const name = 'mermaid';
export const inject = ['webServer'];

/** The part of a DSH WebServer route this plugin uses. */
export interface RuntimeRoute {
  readonly kind: 'exact';
  readonly path: string;
  readonly auth: 'anonymous';
  readonly resource: (request: Request) => Promise<Response>;
}

/** The Host services this plugin uses. */
export interface HostContext {
  readonly webServer: {
    register(route: RuntimeRoute): () => void;
  };
  effect(effect: () => () => void, label: string): void;
}

const RUNTIME_FILE = new URL('../../lib/mermaid-runtime.js', import.meta.url);

/**
 * Create the route that delivers the bundled Mermaid runtime.
 *
 * The file is public library code, so the route is anonymous. It is
 * same-origin only in practice: DSH's connection source policy still gates
 * which Hosts and Origins reach an anonymous route.
 *
 * @param loadRuntime - reads the generated runtime file; tests pass a stub.
 * @returns the exact route registration.
 */
export function createRuntimeRoute(
  loadRuntime: () => Promise<string> = () => readFile(RUNTIME_FILE, 'utf8'),
): RuntimeRoute {
  return {
    kind: 'exact',
    path: RUNTIME_PATH,
    auth: 'anonymous',
    async resource(): Promise<Response> {
      return new Response(await loadRuntime(), {
        headers: {
          'cache-control': 'no-store',
          'content-type': 'text/javascript; charset=utf-8',
          'x-content-type-options': 'nosniff',
        },
      });
    },
  };
}

/**
 * Register the runtime route for the lifetime of this plugin.
 * @param ctx - Host context carrying the Web server.
 */
export function apply(ctx: HostContext): void {
  ctx.effect(() => ctx.webServer.register(createRuntimeRoute()), 'mermaid: Mermaid runtime route');
}
