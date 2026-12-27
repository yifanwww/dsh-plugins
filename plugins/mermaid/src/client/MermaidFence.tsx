/**
 * Chat fence layer for `mermaid`: while a reply streams, or while the engine
 * loads, the ordinary code block stays in place. Once the source settles and
 * Mermaid renders it, the SVG replaces the block; syntax errors keep the code
 * block visible with a short message above it.
 */
import { useEffect, useId, useState } from 'react';
import type { CSSProperties, ComponentType, ReactNode } from 'react';

import { MermaidExpanded } from './MermaidExpanded.js';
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

/** The document portal DSH supplies to slot components. */
export type DocumentPortal = ComponentType<{ readonly children?: ReactNode }>;

/** Props of the fence layer once the plugin supplies its loader. */
export interface MermaidFenceProps {
  readonly code: string;
  readonly streaming: boolean;
  readonly children?: ReactNode;
  readonly t: (key: MessageKey) => string;
  readonly useTheme: ThemeSelector;
  readonly useDocumentPortal?: () => DocumentPortal;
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

function ExpandIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M2.33154 9.40576V13.1685C2.3318 13.4444 2.55556 13.6685 2.83154 13.6685H6.49463V14.6685H2.83154C2.00328 14.6685 1.3318 13.9967 1.33154 13.1685V9.40576H2.33154ZM13.1685 1.33154C13.9964 1.33199 14.6683 2.00352 14.6685 2.83154V6.40576H13.6685V2.83154C13.6683 2.5558 13.4441 2.33199 13.1685 2.33154H9.49463V1.33154H13.1685Z"
        fill="currentColor"
      />
      <path
        d="M9.4292 6.57077L13.914 2.08594"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M6.57077 9.4292L2.08594 13.914"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const InlinePortal: DocumentPortal = ({ children }) => <>{children}</>;

/**
 * Render one Mermaid fence as its diagram, falling back to the code block.
 * @param props - fence source and streaming state, theme selector, labels and loader.
 * @returns the diagram, the fallback code block, or an error notice above it.
 */
export function MermaidFence({
  code,
  streaming,
  children,
  t,
  useTheme,
  useDocumentPortal,
  load,
}: MermaidFenceProps): ReactNode {
  const colorScheme = useTheme((snapshot) => snapshot.active.colorScheme);
  const Portal = useDocumentPortal?.() ?? InlinePortal;
  const reactId = useId();
  const diagramId = `dsh-mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '') || 'diagram'}`;
  const sourceId = `${diagramId}-source`;
  const [rendered, setRendered] = useState<RenderState>();
  const [expanded, setExpanded] = useState(false);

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

  useEffect(() => {
    if (streaming || current?.status !== 'ready') setExpanded(false);
  }, [streaming, current?.status]);

  if (streaming) return <>{children}</>;
  if (current?.status === 'ready') {
    const style =
      current.width === undefined ? undefined : ({ '--dsh-mermaid-width': `${current.width}px` } as CSSProperties);
    return (
      <>
        <div className={styles.diagram} role="figure" aria-label={t('diagram')} aria-describedby={sourceId}>
          <div
            className={styles.canvas}
            style={style}
            dangerouslySetInnerHTML={{ __html: expanded ? '' : current.svg }}
          />
          <button
            type="button"
            className={styles.expand}
            aria-label={t('expand')}
            title={t('expand')}
            aria-haspopup="dialog"
            onClick={() => setExpanded(true)}
          >
            <ExpandIcon />
          </button>
          <pre id={sourceId} className={styles.source}>
            {code}
          </pre>
        </div>
        {expanded && (
          <Portal>
            <MermaidExpanded
              svg={current.svg}
              code={code}
              width={current.width}
              t={t}
              onClose={() => setExpanded(false)}
            />
          </Portal>
        )}
      </>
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
