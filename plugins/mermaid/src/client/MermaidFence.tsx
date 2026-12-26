/**
 * Chat fence layer for `mermaid`: while a reply streams, or while the engine
 * loads, the ordinary code block stays in place. Once the source settles and
 * Mermaid renders it, the SVG replaces the block; syntax errors keep the code
 * block visible with a short message above it.
 */
import { useEffect, useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import type { MermaidApi } from './mermaid-runtime.js';
import type { MessageKey } from './messages.js';
import styles from './MermaidFence.module.css';

/** The part of a DSH theme snapshot this layer reads. */
export interface ThemeSnapshotLike {
  readonly active: {
    readonly colorScheme: 'light' | 'dark';
  };
}

/** The `useTheme` prop DSH injects into slot components after `theme` is injected. */
export type ThemeSelector = <Selected>(selector: (snapshot: ThemeSnapshotLike) => Selected) => Selected;

/** Props of the fence layer once the plugin supplies its loader. */
export interface MermaidFenceProps {
  readonly code: string;
  readonly streaming: boolean;
  readonly children?: ReactNode;
  readonly t: (key: MessageKey) => string;
  readonly useTheme: ThemeSelector;
  readonly load: () => Promise<MermaidApi>;
}

type RenderState =
  | {
      readonly status: 'ready';
      readonly code: string;
      readonly svg: string;
      readonly width: number | undefined;
    }
  | {
      readonly status: 'error';
      readonly code: string;
    };

/**
 * Render one Mermaid fence as its diagram, falling back to the code block.
 * @param props - fence source and streaming state, theme selector, labels and loader.
 * @returns the diagram, the fallback code block, or an error notice above it.
 */
export function MermaidFence({ code, streaming, children, t, useTheme, load }: MermaidFenceProps): ReactNode {
  const colorScheme = useTheme((snapshot) => snapshot.active.colorScheme);
  const reactId = useId();
  const diagramId = `dsh-mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '') || 'diagram'}`;
  const sourceId = `${diagramId}-source`;
  const [rendered, setRendered] = useState<RenderState>();

  useEffect(() => {
    if (streaming) {
      setRendered(undefined);
      return;
    }
    let cancelled = false;
    void load()
      .then(async (mermaid) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          theme: colorScheme === 'dark' ? 'dark' : 'default',
        });
        const result = await mermaid.render(diagramId, code);
        if (!cancelled) {
          setRendered({
            status: 'ready',
            code,
            svg: result.svg,
            width: result.width !== undefined && Number.isFinite(result.width) ? result.width : undefined,
          });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error('mermaid: could not render the diagram', error);
        setRendered({ status: 'error', code });
      });
    return () => {
      cancelled = true;
    };
  }, [code, streaming, colorScheme, diagramId, load]);

  // Keep a diagram on screen while a theme change renders its replacement;
  // only a changed source makes the previous result inapplicable.
  const current = rendered !== undefined && rendered.code === code ? rendered : undefined;

  if (streaming) return <>{children}</>;
  if (current?.status === 'ready') {
    const style =
      current.width === undefined ? undefined : ({ '--dsh-mermaid-width': `${current.width}px` } as CSSProperties);
    return (
      <div className={styles.diagram} role="figure" aria-label={t('diagram')} aria-describedby={sourceId}>
        <div className={styles.canvas} style={style} dangerouslySetInnerHTML={{ __html: current.svg }} />
        <pre id={sourceId} className={styles.source}>
          {code}
        </pre>
      </div>
    );
  }
  if (current?.status === 'error') {
    return (
      <>
        <div className={styles.error} role="alert">
          {t('error')}
        </div>
        {children}
      </>
    );
  }
  return <>{children}</>;
}
