/**
 * Enlarged view for a rendered Mermaid diagram.
 *
 * The fence mounts this through the host's document portal. It fits the
 * diagram to the viewport, closes on Escape, a backdrop press or its close
 * button, keeps keyboard focus inside, and returns focus to the inline expand
 * control on unmount.
 */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import type { MessageKey } from './messages.js';
import styles from './MermaidExpanded.module.css';

/** Props of the enlarged diagram dialog. */
export interface MermaidExpandedProps {
  readonly svg: string;
  readonly code: string;
  readonly width?: number | undefined;
  readonly t: (key: MessageKey) => string;
  readonly onClose: () => void;
}

/** Display dimensions of a diagram inside the enlarged view. */
export interface DiagramSize {
  readonly width: number;
  readonly height: number;
}

function naturalSize(svg: string, width: number | undefined): DiagramSize | undefined {
  const viewBox = /viewBox\s*=\s*["']([^"']+)["']/i.exec(svg)?.[1];
  if (viewBox === undefined) return undefined;
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return undefined;
  const boxWidth = parts[2] ?? 0;
  const boxHeight = parts[3] ?? 0;
  if (!(boxWidth > 0) || !(boxHeight > 0)) return undefined;
  const naturalWidth = width !== undefined && Number.isFinite(width) && width > 0 ? width : boxWidth;
  return { width: naturalWidth, height: naturalWidth * (boxHeight / boxWidth) };
}

/**
 * Size a diagram for the enlarged view: scale it up to fit the available
 * space, but keep its natural size when fitting would shrink it.
 * @param svg - rendered SVG markup carrying Mermaid's viewBox.
 * @param width - Mermaid's rendered width in CSS pixels, when reported.
 * @param viewport - available content box of the enlarged stage.
 * @returns the size to draw at, or undefined when the SVG has no usable viewBox.
 */
export function fitExpandedSize(
  svg: string,
  width: number | undefined,
  viewport: DiagramSize,
): DiagramSize | undefined {
  const natural = naturalSize(svg, width);
  if (natural === undefined || !(viewport.width > 0) || !(viewport.height > 0)) return undefined;
  const scale = Math.max(1, Math.min(viewport.width / natural.width, viewport.height / natural.height));
  if (scale === 1) return natural;
  return {
    width: Math.max(1, Math.floor(natural.width * scale)),
    height: Math.max(1, Math.floor(natural.height * scale)),
  };
}

function contentSize(element: HTMLElement): DiagramSize {
  const style = getComputedStyle(element);
  const width = element.clientWidth - parseFloat(style.paddingLeft || '0') - parseFloat(style.paddingRight || '0');
  const height = element.clientHeight - parseFloat(style.paddingTop || '0') - parseFloat(style.paddingBottom || '0');
  return { width: Math.max(0, width), height: Math.max(0, height) };
}

function CloseIcon(): ReactNode {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M2.5 2.5L13.5 13.5" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d="M13.5 2.5L2.5 13.5" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Show one Mermaid diagram in a viewport-filling dialog.
 * @param props - rendered SVG markup, labels and the close command.
 * @returns the modal dialog.
 */
export function MermaidExpanded({ svg, code, width, t, onClose }: MermaidExpandedProps): ReactNode {
  const closeRef = useRef<HTMLButtonElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const sourceId = `${titleId}-source`;
  const [viewport, setViewport] = useState<DiagramSize>();

  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (element === null) return;
    const update = (size: DiagramSize): void => {
      const next = { width: Math.max(0, Math.floor(size.width)), height: Math.max(0, Math.floor(size.height)) };
      setViewport((previous) =>
        previous !== undefined && previous.width === next.width && previous.height === next.height ? previous : next,
      );
    };
    update(contentSize(element));
    if (typeof ResizeObserver === 'undefined') {
      const onResize = (): void => {
        update(contentSize(element));
      };
      window.addEventListener('resize', onResize);
      return () => {
        window.removeEventListener('resize', onResize);
      };
    }
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect !== undefined) update({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      event.preventDefault();
      closeRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const restore = restoreRef.current;
      if (restore !== null && restore.isConnected) restore.focus({ preventScroll: true });
    };
  }, []);

  const fitted = viewport === undefined ? undefined : fitExpandedSize(svg, width, viewport);
  const canvasStyle: CSSProperties | undefined =
    fitted === undefined ? undefined : { width: `${fitted.width}px`, height: `${fitted.height}px` };

  return (
    <div className={styles.root} role="presentation">
      <div className={styles.mask} data-dsh-mermaid-mask="" aria-hidden="true" onClick={onClose} />
      <div
        className={styles.dialog}
        data-dsh-mermaid-expanded=""
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={sourceId}
        tabIndex={-1}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {t('diagram')}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            aria-label={t('close')}
            title={t('close')}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className={styles.stage}>
          <div ref={viewportRef} className={styles.viewport}>
            <div className={styles.canvas} style={canvasStyle} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
        </div>
        <pre id={sourceId} className={styles.source}>
          {code}
        </pre>
      </div>
    </div>
  );
}
