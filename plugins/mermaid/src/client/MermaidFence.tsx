/**
 * Chat fence layer for `mermaid`: while a reply streams, or while the engine
 * loads, the ordinary code block stays in place. Once the source settles and
 * Mermaid renders it, the SVG replaces the block; syntax errors keep the code
 * block visible with a short message above it.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ComponentType, ReactNode } from 'react';

import { DiagramActions } from './DiagramActions.js';
import { writeClipboardText } from './clipboard.js';
import { downloadDiagramImage } from './diagram-download.js';
import type { DiagramFileActions } from './diagram-download.js';
import { copyDiagramImage } from './diagram-image.js';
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
  readonly resolveFileActions?: () => DiagramFileActions | undefined;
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

const TOAST_HOLD_MS = 3000;
const TOAST_FADE_MS = 1000;

interface DiagramNotice {
  readonly id: number;
  readonly text: string;
  readonly success: boolean;
}

function CheckIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="m5.3 8.2 1.8 1.8 3.6-3.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WarningIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M8 2 14.2 13H1.8L8 2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M8 6.2v3.4M8 11.4v.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function DiagramToast({
  text,
  success,
  onDone,
}: {
  readonly text: string;
  readonly success: boolean;
  readonly onDone: () => void;
}): ReactNode {
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDoneRef.current();
    }, TOAST_HOLD_MS + TOAST_FADE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div
      className={styles.toast}
      role="alert"
      style={{ '--mermaid-toast-hold': `${TOAST_HOLD_MS}ms` } as CSSProperties}
    >
      <span
        className={success ? `${styles.toastIcon} ${styles.toastIconSuccess}` : styles.toastIcon}
        aria-hidden="true"
      >
        {success ? <CheckIcon /> : <WarningIcon />}
      </span>
      <span className={styles.toastText}>{text}</span>
    </div>
  );
}

function surfaceBackground(surface: HTMLElement | null, colorScheme: 'light' | 'dark'): string {
  const computed = surface === null ? '' : getComputedStyle(surface).backgroundColor.trim();
  if (computed !== '' && computed !== 'transparent' && computed !== 'rgba(0, 0, 0, 0)') return computed;
  return colorScheme === 'dark' ? '#1f1f1f' : '#ffffff';
}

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
  resolveFileActions,
}: MermaidFenceProps): ReactNode {
  const colorScheme = useTheme((snapshot) => snapshot.active.colorScheme);
  const Portal = useDocumentPortal?.() ?? InlinePortal;
  const reactId = useId();
  const diagramId = `dsh-mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '') || 'diagram'}`;
  const sourceId = `${diagramId}-source`;
  const [rendered, setRendered] = useState<RenderState>();
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState<DiagramNotice>();
  const noticeSeq = useRef(0);
  const diagramRef = useRef<HTMLDivElement>(null);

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

  const notify = useCallback((text: string, success: boolean): void => {
    noticeSeq.current += 1;
    setNotice({ id: noticeSeq.current, text, success });
  }, []);
  const dismissNotice = useCallback((): void => {
    setNotice(undefined);
  }, []);
  const copyCode = useCallback((): void => {
    void writeClipboardText(code).then((ok) => {
      notify(ok ? t('copiedCode') : t('copyCodeFailed'), ok);
    });
  }, [code, notify, t]);
  const copyImage = useCallback((): void => {
    if (current?.status !== 'ready') return;
    const background = surfaceBackground(diagramRef.current, colorScheme);
    void copyDiagramImage({ svg: current.svg, width: current.width, background }).then(
      () => {
        notify(t('copiedImage'), true);
      },
      (error: unknown) => {
        console.error('mermaid: could not copy the diagram image', error);
        notify(t('copyImageFailed'), false);
      },
    );
  }, [current, colorScheme, notify, t]);
  const downloadImage = useCallback((): void => {
    if (current?.status !== 'ready') return;
    const background = surfaceBackground(diagramRef.current, colorScheme);
    const fileActions = resolveFileActions?.();
    void downloadDiagramImage({ svg: current.svg, width: current.width, background }, fileActions).then(
      (result) => {
        if (result.status === 'cancelled') return;
        notify(t(result.status === 'saved' ? 'imageSaved' : 'downloadStarted'), true);
      },
      (error: unknown) => {
        console.error('mermaid: could not save the diagram image', error);
        notify(t('downloadFailed'), false);
      },
    );
  }, [current, colorScheme, notify, resolveFileActions, t]);

  if (streaming) return <>{children}</>;
  if (current?.status === 'ready') {
    const style =
      current.width === undefined ? undefined : ({ '--dsh-mermaid-width': `${current.width}px` } as CSSProperties);
    return (
      <>
        <div
          ref={diagramRef}
          className={styles.diagram}
          role="figure"
          aria-label={t('diagram')}
          aria-describedby={sourceId}
        >
          <div
            className={styles.canvas}
            style={style}
            dangerouslySetInnerHTML={{ __html: expanded ? '' : current.svg }}
          />
          <div className={styles.toolbar}>
            <DiagramActions
              t={t}
              portal={Portal}
              triggerClassName={styles.toolButton}
              onCopyCode={copyCode}
              onCopyImage={copyImage}
              onDownloadImage={downloadImage}
            />
            <button
              type="button"
              className={styles.toolButton}
              aria-label={t('expand')}
              title={t('expand')}
              aria-haspopup="dialog"
              onClick={() => setExpanded(true)}
            >
              <ExpandIcon />
            </button>
          </div>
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
        {notice !== undefined && (
          <Portal>
            <DiagramToast key={notice.id} text={notice.text} success={notice.success} onDone={dismissNotice} />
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
