import { useLayoutEffect, useMemo, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { GRAPH_PALETTE_SIZE, buildGraphPaths } from './graph-layout.js';
import type { CommitGraphLayout, GraphRail } from './graph-layout.js';
import styles from './commit-graph.module.css';

/** Width of the graph rail, read by the commit row CSS. */
export const GRAPH_GUTTER_VARIABLE = '--dsh-plugin-git-history-gutter';

export interface CommitGraphGeometry {
  /** Measured centre y of every commit's subject line, relative to the list. */
  ys: number[];
  /** Height of the list's padding box, so open lanes can reach its bottom. */
  height: number;
}

/**
 * Measure where the graph vertices belong inside a commit list.
 *
 * Commit rows are variable height: a subject can wrap, refs add a line, and an
 * expanded commit adds a details block. Each row therefore carries a zero-size
 * anchor at its subject line and the overlay reads those anchors after layout.
 * A ResizeObserver re-measures when rows wrap, details open, or the list
 * resizes. Layout runs before paint, so a new page never flashes stale lines.
 */
export function useCommitGraphGeometry(
  listRef: RefObject<HTMLUListElement | null>,
  layout: CommitGraphLayout,
  expandedHash: string | null,
  railWidth: number,
): CommitGraphGeometry | null {
  const [geometry, setGeometry] = useState<CommitGraphGeometry | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list === null) return;

    const measure = (): void => {
      const anchors = list.querySelectorAll<HTMLElement>('[data-graph-anchor]');
      if (anchors.length !== layout.vertices.length) return;
      const listTop = list.getBoundingClientRect().top + list.clientTop;
      const ys = new Array<number>(layout.vertices.length);
      for (const anchor of anchors) {
        const index = Number(anchor.dataset.graphAnchor);
        if (!Number.isInteger(index) || index < 0 || index >= ys.length) return;
        ys[index] = anchor.getBoundingClientRect().top - listTop;
      }
      const height = list.clientHeight;
      setGeometry((previous) => {
        if (
          previous !== null &&
          previous.height === height &&
          previous.ys.length === ys.length &&
          previous.ys.every((value, index) => Math.abs(value - ys[index]) < 0.25)
        ) {
          return previous;
        }
        return { ys, height };
      });
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    for (const anchor of list.querySelectorAll('[data-graph-anchor]')) observer.observe(anchor);
    return () => observer.disconnect();
  }, [listRef, layout, expandedHash, railWidth]);

  return geometry;
}

/** The CSS custom property for one palette entry. */
export function graphColour(colour: number): string {
  return `var(--dsh-plugin-git-history-graph-${colour % GRAPH_PALETTE_SIZE})`;
}

export interface CommitGraphOverlayProps {
  readonly layout: CommitGraphLayout;
  readonly rail: GraphRail;
  readonly geometry: CommitGraphGeometry | null;
  readonly headIndex: number | null;
  readonly expandedIndex: number | null;
}

/**
 * The SVG rail drawn over the commit list. It is decorative: the commit
 * buttons beside it carry all of the text, so assistive technology skips it.
 */
export function CommitGraphOverlay({
  layout,
  rail,
  geometry,
  headIndex,
  expandedIndex,
}: CommitGraphOverlayProps): ReactNode {
  const paths = useMemo(
    () =>
      geometry === null || geometry.ys.length !== layout.vertices.length
        ? []
        : buildGraphPaths(layout, geometry.ys, geometry.height, rail),
    [layout, rail, geometry],
  );
  if (geometry === null || geometry.ys.length !== layout.vertices.length) return null;

  return (
    <svg
      className={styles.graph}
      data-commit-graph
      width={rail.width}
      height={geometry.height}
      viewBox={`0 0 ${rail.width} ${geometry.height}`}
      data-clipped={rail.clipped ? 'true' : undefined}
      aria-hidden="true"
      focusable="false"
    >
      <g>
        {paths.map((path, index) => (
          <path key={index} d={path.d} stroke={graphColour(path.colour)} />
        ))}
      </g>
      <g>
        {layout.vertices.map((vertex, index) => {
          const current = headIndex === index;
          const expanded = expandedIndex === index;
          return (
            <circle
              key={index}
              cx={rail.offsetX + vertex.x * rail.laneGap}
              cy={geometry.ys[index]}
              r={current || expanded ? 4.5 : 4}
              fill={current ? 'var(--dsw-alias-bg-layer-1)' : graphColour(vertex.colour)}
              stroke={current ? graphColour(vertex.colour) : 'none'}
              strokeWidth={current ? 2 : undefined}
              data-head={current ? 'true' : undefined}
              data-expanded={expanded ? 'true' : undefined}
            />
          );
        })}
      </g>
    </svg>
  );
}
