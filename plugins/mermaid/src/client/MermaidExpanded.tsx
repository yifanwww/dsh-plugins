/**
 * Enlarged view for a rendered Mermaid diagram.
 *
 * The fence mounts this through the host's document portal. It fits the
 * diagram to the viewport, lets the reader zoom from 25% to 250%, closes on
 * Escape, a backdrop press or its close button, keeps keyboard focus inside,
 * and returns focus to the inline expand control on unmount.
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

/** Zoom limits and step, in percent of the diagram's natural size. */
export const ZOOM_MIN = 25;
export const ZOOM_MAX = 250;
export const ZOOM_STEP = 25;

function clampZoom(percent: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, percent));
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
 * Pick the opening zoom: fit the diagram when that enlarges it, otherwise keep
 * its natural size, clamped to the supported zoom range.
 * @param svg - rendered SVG markup carrying Mermaid's viewBox.
 * @param width - Mermaid's rendered width in CSS pixels, when reported.
 * @param viewport - available content box of the enlarged stage.
 * @returns the opening zoom percentage, or undefined when the SVG has no usable viewBox.
 */
export function fitZoomPercent(svg: string, width: number | undefined, viewport: DiagramSize): number | undefined {
  const natural = naturalSize(svg, width);
  if (natural === undefined || !(viewport.width > 0) || !(viewport.height > 0)) return undefined;
  const fit = Math.min(viewport.width / natural.width, viewport.height / natural.height);
  return clampZoom(Math.round(Math.max(1, fit) * 100));
}

/**
 * Step the zoom to the next 25% increment in the requested direction, clamped
 * to 25%–250%.
 * @param percent - current zoom percentage.
 * @param direction - -1 to zoom out, 1 to zoom in.
 * @returns the next supported zoom percentage.
 */
export function stepZoomPercent(percent: number, direction: -1 | 1): number {
  const steps = direction === -1 ? Math.ceil(percent / ZOOM_STEP) - 1 : Math.floor(percent / ZOOM_STEP) + 1;
  return clampZoom(steps * ZOOM_STEP);
}

/**
 * Size the diagram at a zoom percentage of its natural size.
 * @param svg - rendered SVG markup carrying Mermaid's viewBox.
 * @param width - Mermaid's rendered width in CSS pixels, when reported.
 * @param percent - zoom percentage, clamped to the supported range.
 * @returns the size to draw at, or undefined when the SVG has no usable viewBox.
 */
export function zoomExpandedSize(svg: string, width: number | undefined, percent: number): DiagramSize | undefined {
  const natural = naturalSize(svg, width);
  if (natural === undefined) return undefined;
  const scale = clampZoom(percent) / 100;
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

function MinusIcon(): ReactNode {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M2 8h12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function PlusIcon(): ReactNode {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M2 8h12M8 2v12" stroke="currentColor" strokeWidth="1.5" />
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
  const canvasRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const zoomAnchor = useRef<{ readonly x: number; readonly y: number } | undefined>(undefined);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const sourceId = `${titleId}-source`;
  const [viewport, setViewport] = useState<DiagramSize>();
  const [zoom, setZoom] = useState<number>();
  const openedZoom = viewport === undefined ? undefined : fitZoomPercent(svg, width, viewport);
  const currentZoom = zoom ?? openedZoom ?? 100;
  const sized = zoomExpandedSize(svg, width, currentZoom);
  const canvasStyle: CSSProperties | undefined =
    sized === undefined ? undefined : { width: `${sized.width}px`, height: `${sized.height}px` };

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
      const dialog = dialogRef.current;
      if (dialog === null) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]'));
      const first = items[0];
      const last = items[items.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }
      const active = document.activeElement;
      if (!(active instanceof Node) || !dialog.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
        return;
      }
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const restore = restoreRef.current;
      if (restore !== null && restore.isConnected) restore.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    if (anchor === undefined) return;
    zoomAnchor.current = undefined;
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (viewport === null || canvas === null) return;
    const canvasRect = canvas.getBoundingClientRect();
    const viewportRect = viewport.getBoundingClientRect();
    const targetX = canvasRect.left + anchor.x * canvasRect.width;
    const targetY = canvasRect.top + anchor.y * canvasRect.height;
    viewport.scrollLeft += targetX - (viewportRect.left + viewportRect.width / 2);
    viewport.scrollTop += targetY - (viewportRect.top + viewportRect.height / 2);
  }, [currentZoom]);

  const changeZoom = (direction: -1 | 1): void => {
    const next = stepZoomPercent(currentZoom, direction);
    if (next === currentZoom) return;
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (viewport !== null && canvas !== null && canvas.offsetWidth > 0 && canvas.offsetHeight > 0) {
      const canvasRect = canvas.getBoundingClientRect();
      const viewportRect = viewport.getBoundingClientRect();
      zoomAnchor.current = {
        x: (viewportRect.left + viewportRect.width / 2 - canvasRect.left) / canvasRect.width,
        y: (viewportRect.top + viewportRect.height / 2 - canvasRect.top) / canvasRect.height,
      };
    }
    setZoom(next);
  };

  return (
    <div className={styles.root} role="presentation">
      <div className={styles.mask} data-dsh-mermaid-mask="" aria-hidden="true" onClick={onClose} />
      <div
        ref={dialogRef}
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
          <div className={styles.headerActions}>
            <div className={styles.zoomControls} role="group" aria-label={t('zoomControls')}>
              <button
                type="button"
                className={styles.zoomButton}
                aria-label={t('zoomOut')}
                title={t('zoomOut')}
                aria-disabled={currentZoom <= ZOOM_MIN || undefined}
                onClick={() => {
                  if (currentZoom > ZOOM_MIN) changeZoom(-1);
                }}
              >
                <MinusIcon />
              </button>
              <span className={styles.zoomValue} aria-live="polite" aria-atomic="true">
                {currentZoom}%
              </span>
              <button
                type="button"
                className={styles.zoomButton}
                aria-label={t('zoomIn')}
                title={t('zoomIn')}
                aria-disabled={currentZoom >= ZOOM_MAX || undefined}
                onClick={() => {
                  if (currentZoom < ZOOM_MAX) changeZoom(1);
                }}
              >
                <PlusIcon />
              </button>
            </div>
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
        </div>
        <div className={styles.stage}>
          <div ref={viewportRef} className={styles.viewport}>
            <div
              ref={canvasRef}
              className={styles.canvas}
              style={canvasStyle}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </div>
        </div>
        <pre id={sourceId} className={styles.source}>
          {code}
        </pre>
      </div>
    </div>
  );
}
