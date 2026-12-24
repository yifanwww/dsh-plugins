/**
 * Commit-graph layout for the Git History panel.
 *
 * The lane model is the usual one for commit graphs (also used by VS Code's
 * Git Graph): every active column remembers the parent commit its line is
 * waiting for. Walking the log from newest to oldest turns that state into a
 * lane per commit plus the line segments between adjacent rows. This module
 * stops at pure geometry so the browser half can size and place the graph
 * around DSH's variable-height commit rows.
 *
 * The log must be in a parent-after-child order (`git log --date-order`).
 * Otherwise a parent may be visited before the child that opens its column.
 */

/** The commit fields the layout reads. */
export interface GraphCommit {
  hash: string;
  parents: readonly string[];
}

/** A lane and row coordinate. Row `commits.length` is the open bottom edge. */
export interface GraphPoint {
  x: number;
  row: number;
}

/** One line segment from a row centre to the next row centre (or the bottom). */
export interface GraphEdge {
  colour: number;
  from: GraphPoint;
  to: GraphPoint;
}

export interface GraphVertex {
  x: number;
  colour: number;
}

export interface CommitGraphLayout {
  /** Number of lanes used anywhere in the loaded commits. */
  laneCount: number;
  /** One vertex per commit, in commit order. */
  vertices: GraphVertex[];
  /** Line segments in row order; every edge spans exactly one row band. */
  edges: GraphEdge[];
}

/** How the lane coordinates map onto pixels of the graph rail. */
export interface GraphRail {
  laneGap: number;
  offsetX: number;
  width: number;
  clipped: boolean;
}

/** How many colours the stylesheet defines for graph lanes. */
export const GRAPH_PALETTE_SIZE = 8;
/** Widest the rail may grow before lanes are clipped with a fade. */
export const GRAPH_MAX_WIDTH = 176;

interface ActiveColumn {
  /** Hash of the parent commit this column's line is waiting for. */
  target: string;
  colour: number;
  /** Lane the line occupies at the previous row centre. */
  fromX: number;
}

function firstFreeColumn(columns: readonly (ActiveColumn | undefined)[]): number {
  for (let x = 0; x < columns.length; x += 1) {
    if (columns[x] === undefined) return x;
  }
  return columns.length;
}

/** Pick the least-used palette colour so neighbouring lanes stay distinct. */
function pickColour(columns: readonly (ActiveColumn | undefined)[]): number {
  const used = new Array<number>(GRAPH_PALETTE_SIZE).fill(0);
  for (const column of columns) {
    if (column !== undefined) used[column.colour % GRAPH_PALETTE_SIZE] += 1;
  }
  let best = 0;
  for (let colour = 1; colour < GRAPH_PALETTE_SIZE; colour += 1) {
    if (used[colour] < used[best]) best = colour;
  }
  return best;
}

/**
 * Lay out commits as lanes.
 *
 * Each row claims the leftmost column waiting for it. A branch head claims the
 * first free column; a merge opens a new column for every parent after the
 * first. Columns whose targets are not in the loaded page stay open and get a
 * tail edge to the bottom, so the graph visibly continues across pagination
 * and is recomputed as more commits arrive.
 *
 * @param commits - commits newest first, with every parent after its children.
 * @returns the vertices, edges, and total lane count for the loaded commits.
 */
export function layoutCommitGraph(commits: readonly GraphCommit[]): CommitGraphLayout {
  const vertices: GraphVertex[] = [];
  const edges: GraphEdge[] = [];
  const columns: (ActiveColumn | undefined)[] = [];

  for (let row = 0; row < commits.length; row += 1) {
    const commit = commits[row];
    const matches: number[] = [];
    for (let x = 0; x < columns.length; x += 1) {
      if (columns[x]?.target === commit.hash) matches.push(x);
    }

    const continuing = matches.length > 0;
    const x = continuing ? matches[0] : firstFreeColumn(columns);
    const colour = continuing ? columns[x]!.colour : pickColour(columns);

    // Connect the previous row's active columns to this row. A column whose
    // target is this commit curves into the chosen vertex; every other active
    // column continues straight down.
    if (row > 0) {
      for (let columnX = 0; columnX < columns.length; columnX += 1) {
        const column = columns[columnX];
        if (column === undefined) continue;
        const endX = column.target === commit.hash ? x : columnX;
        edges.push({
          colour: column.colour,
          from: { x: column.fromX, row: row - 1 },
          to: { x: endX, row },
        });
        column.fromX = endX;
      }
    }

    // Every column waiting for this commit meets at its vertex. The first one
    // keeps its lane and colour for the first parent; the others end here.
    for (const matched of matches) columns[matched] = undefined;
    vertices.push({ x, colour });

    const [firstParent, ...otherParents] = commit.parents;
    if (firstParent !== undefined) {
      while (columns.length <= x) columns.push(undefined);
      columns[x] = { target: firstParent, colour, fromX: x };
    }
    for (const parent of otherParents) {
      const extraX = firstFreeColumn(columns);
      const extraColour = pickColour(columns);
      columns[extraX] = { target: parent, colour: extraColour, fromX: x };
    }
  }

  // Anything still waiting is below the loaded window (or beyond a shallow
  // boundary). Draw those lanes to the bottom edge instead of stopping early.
  const bottomRow = commits.length;
  for (let columnX = 0; columnX < columns.length; columnX += 1) {
    const column = columns[columnX];
    if (column === undefined) continue;
    edges.push({
      colour: column.colour,
      from: { x: column.fromX, row: bottomRow - 1 },
      to: { x: columnX, row: bottomRow },
    });
  }

  return { laneCount: columns.length, vertices, edges };
}

/**
 * Size the graph rail for a lane count.
 *
 * Lanes are 16px apart for small graphs and tighten for wide ones so the rail
 * does not crowd out commit text. Past GRAPH_MAX_WIDTH the rail is clipped and
 * the stylesheet fades its right edge.
 */
export function graphRail(laneCount: number): GraphRail {
  const lanes = Math.max(1, Math.floor(laneCount));
  const laneGap = lanes <= 8 ? 16 : lanes <= 14 ? 12 : 9;
  const offsetX = 14;
  const wanted = offsetX * 2 + (lanes - 1) * laneGap;
  return {
    laneGap,
    offsetX,
    width: Math.min(wanted, GRAPH_MAX_WIDTH),
    clipped: wanted > GRAPH_MAX_WIDTH,
  };
}

export interface GraphPath {
  colour: number;
  /** SVG path data in pixel coordinates. */
  d: string;
}

interface VerticalRun {
  colour: number;
  x: number;
  startRow: number;
  endRow: number;
  startY: number;
  endY: number;
}

function numberText(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Turn layout edges into as few SVG paths as possible.
 *
 * Consecutive straight segments in one lane and colour merge into a single
 * vertical path, so a long linear history is one path and pagination does not
 * add work proportional to row count. Vertical-to-diagonal joins stay separate
 * paths that meet at the same point.
 *
 * @param layout - result of layoutCommitGraph.
 * @param rowY - measured centre y of each commit's subject line, in pixels.
 * @param bottomY - y of the open bottom edge of the list, in pixels.
 * @param rail - lane-to-pixel geometry from graphRail.
 * @returns SVG path data grouped by colour.
 */
export function buildGraphPaths(
  layout: CommitGraphLayout,
  rowY: readonly number[],
  bottomY: number,
  rail: GraphRail,
): GraphPath[] {
  const paths: GraphPath[] = [];
  const verticalRuns = new Map<string, VerticalRun>();
  const yAt = (row: number): number => (row >= rowY.length ? bottomY : rowY[row]);
  const xAt = (lane: number): number => rail.offsetX + lane * rail.laneGap;

  const flush = (run: VerticalRun): void => {
    paths.push({
      colour: run.colour,
      d: `M${numberText(run.x)} ${numberText(run.startY)}L${numberText(run.x)} ${numberText(run.endY)}`,
    });
  };

  for (const edge of layout.edges) {
    const x1 = xAt(edge.from.x);
    const x2 = xAt(edge.to.x);
    const y1 = yAt(edge.from.row);
    const y2 = yAt(edge.to.row);

    if (x1 === x2) {
      const key = `${edge.colour}:${edge.from.x}`;
      const run = verticalRuns.get(key);
      if (run !== undefined && run.endRow === edge.from.row) {
        run.endRow = edge.to.row;
        run.endY = y2;
      } else {
        if (run !== undefined) flush(run);
        verticalRuns.set(key, {
          colour: edge.colour,
          x: x1,
          startRow: edge.from.row,
          endRow: edge.to.row,
          startY: y1,
          endY: y2,
        });
      }
      continue;
    }

    // A gentle cubic that leaves and reaches each row vertically. The bend is
    // capped so an expanded commit's tall detail block stretches the middle of
    // the line rather than turning the transition into a huge sweeping curve.
    const bend = Math.min(18, Math.max(0, (y2 - y1) * 0.75));
    const control1 = numberText(y1 + bend);
    const control2 = numberText(y2 - bend);
    paths.push({
      colour: edge.colour,
      d: `M${numberText(x1)} ${numberText(y1)}C${numberText(x1)} ${control1} ${numberText(x2)} ${control2} ${numberText(x2)} ${numberText(y2)}`,
    });
  }

  for (const run of verticalRuns.values()) flush(run);
  return paths;
}
