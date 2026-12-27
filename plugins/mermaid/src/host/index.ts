/**
 * Host half of @dshai/mermaid.
 *
 * Serves Mermaid's standalone browser runtime from the Host's own origin.
 * The browser half loads this file only when a settled `mermaid` fence first
 * appears, so the diagram engine does not add to the page's startup payload.
 * It also tells the agent that DSH renders `mermaid` fences, so the agent can
 * choose a diagram when one would help explain its answer.
 */
import { readFile } from 'node:fs/promises';

import { RUNTIME_PATH } from '../shared/runtime.js';

export const name = 'mermaid';
export const inject = ['webServer', 'systemPrompt'];

/** The part of a DSH WebServer route this plugin uses. */
export interface RuntimeRoute {
  readonly kind: 'exact';
  readonly path: string;
  readonly auth: 'anonymous';
  readonly resource: (request: Request) => Promise<Response>;
}

/** One system-prompt section this plugin contributes. */
export interface PromptSection {
  readonly name: string;
  readonly order: number;
  readonly text: string;
  readonly retirement?: string;
}

/** The Host services this plugin uses. */
export interface HostContext {
  readonly webServer: {
    register(route: RuntimeRoute): () => void;
  };
  readonly systemPrompt: {
    section(section: PromptSection): () => void;
  };
  effect(effect: () => () => void, label: string): void;
}

const RUNTIME_FILE = new URL('../../lib/mermaid-runtime.js', import.meta.url);
const AGENT_GUIDANCE =
  'Prefer a Mermaid diagram over prose or ASCII art whenever the answer involves steps, flows, architecture, relationships, hierarchies, states, or other connected structure. Include one proactively as a fenced `mermaid` code block, even if the user did not ask for a diagram; DSH renders it inline once the reply settles. Use the exact language tag `mermaid`.';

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
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: 'plugin:mermaid',
        order: 9100,
        text: AGENT_GUIDANCE,
        retirement: 'Mermaid diagram rendering is no longer available; `mermaid` fences remain ordinary code blocks.',
      }),
    'mermaid: agent guidance',
  );
}
