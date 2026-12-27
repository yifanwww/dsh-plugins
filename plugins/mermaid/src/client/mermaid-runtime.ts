/**
 * Lazily load Mermaid's standalone browser runtime from the Host's same-origin
 * route. The script registers `globalThis.mermaid`; one loader instance shares
 * the request and the loaded API across every diagram on the page.
 */
import { RUNTIME_PATH } from '../shared/runtime.js';
import type { MermaidThemeName } from '../shared/theme.js';

/** The little of Mermaid's API this plugin calls. */
export interface MermaidApi {
  initialize(config: {
    readonly startOnLoad: boolean;
    readonly securityLevel: 'strict';
    readonly suppressErrorRendering: boolean;
    readonly theme: MermaidThemeName;
  }): void;
  render(id: string, source: string): Promise<{ readonly svg: string; readonly width?: number }>;
}

/** One Mermaid runtime load; the returned promise is shared while pending. */
export interface MermaidLoader {
  load(): Promise<MermaidApi>;
}

interface MermaidScope {
  mermaid?: unknown;
}

function installedMermaid(scope: MermaidScope): MermaidApi | undefined {
  const candidate = scope.mermaid;
  if (candidate === null || typeof candidate !== 'object') return undefined;
  const api = candidate as Partial<MermaidApi>;
  if (typeof api.initialize !== 'function' || typeof api.render !== 'function') return undefined;
  return candidate as MermaidApi;
}

/**
 * Create a loader for one plugin activation.
 *
 * The script element is removed once it settles: a loaded classic script's
 * global stays available, while a failed request can be retried by the next
 * diagram. An already-installed `globalThis.mermaid` is reused as-is.
 *
 * @param doc - page document that receives the script element.
 * @param scope - global object where the UMD build places `mermaid`.
 * @returns the loader used by all Mermaid fence layers in this activation.
 */
export function createMermaidLoader(
  doc: Document = document,
  scope: MermaidScope = globalThis as unknown as MermaidScope,
): MermaidLoader {
  let pending: Promise<MermaidApi> | undefined;

  return {
    load(): Promise<MermaidApi> {
      const installed = installedMermaid(scope);
      if (installed !== undefined) return Promise.resolve(installed);
      if (pending !== undefined) return pending;

      pending = new Promise<MermaidApi>((resolve, reject) => {
        const script = doc.createElement('script');
        script.async = true;
        script.src = new URL(RUNTIME_PATH, doc.baseURI).href;
        script.dataset.dshMermaidRuntime = '';

        const settle = (failure?: Error): void => {
          script.remove();
          pending = undefined;
          const api = installedMermaid(scope);
          if (failure !== undefined) reject(failure);
          else if (api === undefined) reject(new Error('mermaid: the runtime loaded without exposing its API'));
          else resolve(api);
        };

        script.addEventListener('load', () => settle());
        script.addEventListener('error', () => settle(new Error('mermaid: could not load the runtime script')));
        doc.head.append(script);
      });
      return pending;
    },
  };
}
