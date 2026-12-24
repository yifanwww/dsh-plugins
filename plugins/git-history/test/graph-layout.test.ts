/**
 * Unit tests for the browser half's commit-graph layout.
 *
 * These pin the lane assignment, colouring, pagination tails, and SVG path
 * merging without needing a DOM. A deterministic random DAG checks structural
 * invariants across many branch and merge shapes.
 */
import { expect, test } from 'vitest';
import { expectTruthy } from '../../../test-support/assertions.ts';
import {
  GRAPH_MAX_WIDTH,
  GRAPH_PALETTE_SIZE,
  buildGraphPaths,
  graphRail,
  layoutCommitGraph,
} from '../src/graph-layout.ts';
import type { GraphCommit } from '../src/graph-layout.ts';

const LINEAR = [
  { hash: 'a', parents: ['b'] },
  { hash: 'b', parents: ['c'] },
  { hash: 'c', parents: ['d'] },
  { hash: 'd', parents: [] },
];

// A merge whose first parent continues down the left lane while the second
// parent waits on the right until the shared root joins both lanes.
const MERGE = [
  { hash: 'm', parents: ['a', 'b'] },
  { hash: 'a', parents: ['c'] },
  { hash: 'c', parents: ['d'] },
  { hash: 'b', parents: ['d'] },
  { hash: 'd', parents: [] },
];

test('a linear history stays in one lane and becomes one vertical SVG path', () => {
  const layout = layoutCommitGraph(LINEAR);
  expect(layout.laneCount).toBe(1);
  expect(layout.vertices).toStrictEqual([
    { x: 0, colour: 0 },
    { x: 0, colour: 0 },
    { x: 0, colour: 0 },
    { x: 0, colour: 0 },
  ]);
  expect(layout.edges.length).toBe(3);
  for (let row = 0; row < 3; row += 1) {
    expect(layout.edges[row]).toStrictEqual({
      colour: 0,
      from: { x: 0, row },
      to: { x: 0, row: row + 1 },
    });
  }

  const rail = graphRail(layout.laneCount);
  expect(rail).toStrictEqual({ laneGap: 16, offsetX: 14, width: 28, clipped: false });
  expect(buildGraphPaths(layout, [20, 44, 68, 92], 120, rail)).toStrictEqual([{ colour: 0, d: 'M14 20L14 92' }]);
  expect(layoutCommitGraph([])).toStrictEqual({ laneCount: 0, vertices: [], edges: [] });
});

test('a branch and merge use separate lanes and converge at the shared root', () => {
  const layout = layoutCommitGraph(MERGE);
  expect(layout.laneCount).toBe(2);
  expect(layout.vertices.map((vertex) => vertex.x)).toStrictEqual([0, 0, 0, 1, 0]);
  expect(layout.vertices.map((vertex) => vertex.colour)).toStrictEqual([0, 0, 0, 1, 0]);
  expect(layout.edges).toStrictEqual([
    { colour: 0, from: { x: 0, row: 0 }, to: { x: 0, row: 1 } },
    { colour: 1, from: { x: 0, row: 0 }, to: { x: 1, row: 1 } },
    { colour: 0, from: { x: 0, row: 1 }, to: { x: 0, row: 2 } },
    { colour: 1, from: { x: 1, row: 1 }, to: { x: 1, row: 2 } },
    { colour: 0, from: { x: 0, row: 2 }, to: { x: 0, row: 3 } },
    { colour: 1, from: { x: 1, row: 2 }, to: { x: 1, row: 3 } },
    { colour: 0, from: { x: 0, row: 3 }, to: { x: 0, row: 4 } },
    { colour: 1, from: { x: 1, row: 3 }, to: { x: 0, row: 4 } },
  ]);

  const rail = graphRail(layout.laneCount);
  expect(rail).toStrictEqual({ laneGap: 16, offsetX: 14, width: 44, clipped: false });
  const paths = buildGraphPaths(layout, [20, 44, 68, 92, 116], 140, rail);
  expect(paths.length, 'two vertical runs and two diagonal transitions').toBe(4);
  expect(
    paths.filter((path) => path.colour === 0).map((path) => path.d),
    'the primary lane is one unbroken vertical path',
  ).toStrictEqual(['M14 20L14 116']);
  expect(
    paths.filter((path) => path.colour === 1).map((path) => path.d),
    'the branch curves out of the merge and back into the shared root',
  ).toStrictEqual(['M14 20C14 38 30 26 30 44', 'M30 92C30 110 14 98 14 116', 'M30 44L30 92']);
});

test('disjoint histories close a lane at their root without drawing a connector', () => {
  const layout = layoutCommitGraph([
    { hash: 'a', parents: ['b'] },
    { hash: 'b', parents: [] },
    { hash: 'c', parents: ['d'] },
    { hash: 'd', parents: [] },
  ]);
  expect(layout.laneCount).toBe(1);
  expect(layout.vertices.map((vertex) => vertex.x)).toStrictEqual([0, 0, 0, 0]);
  expect(layout.edges).toStrictEqual([
    { colour: 0, from: { x: 0, row: 0 }, to: { x: 0, row: 1 } },
    { colour: 0, from: { x: 0, row: 2 }, to: { x: 0, row: 3 } },
  ]);
  expect(buildGraphPaths(layout, [20, 44, 68, 92], 120, graphRail(1))).toStrictEqual([
    { colour: 0, d: 'M14 20L14 44' },
    { colour: 0, d: 'M14 68L14 92' },
  ]);
});

test('a second branch head takes the next free lane alongside an active branch', () => {
  const layout = layoutCommitGraph([
    { hash: 'a', parents: ['c'] },
    { hash: 'b', parents: ['d'] },
    { hash: 'c', parents: [] },
    { hash: 'd', parents: [] },
  ]);
  expect(layout.laneCount).toBe(2);
  expect(layout.vertices.map((vertex) => vertex.x)).toStrictEqual([0, 1, 0, 1]);
  expect(layout.vertices.map((vertex) => vertex.colour)).toStrictEqual([0, 1, 0, 1]);
  expect(layout.edges).toStrictEqual([
    { colour: 0, from: { x: 0, row: 0 }, to: { x: 0, row: 1 } },
    { colour: 0, from: { x: 0, row: 1 }, to: { x: 0, row: 2 } },
    { colour: 1, from: { x: 1, row: 1 }, to: { x: 1, row: 2 } },
    { colour: 1, from: { x: 1, row: 2 }, to: { x: 1, row: 3 } },
  ]);
});

test('parents beyond the loaded page leave open tails and recomputing with more commits continues them', () => {
  const page = layoutCommitGraph([
    { hash: 'b', parents: ['a'] },
    { hash: 'a', parents: ['missing'] },
  ]);
  expect(page.laneCount).toBe(1);
  expect(page.edges[page.edges.length - 1]).toStrictEqual({
    colour: 0,
    from: { x: 0, row: 1 },
    to: { x: 0, row: 2 },
  });
  expect(buildGraphPaths(page, [20, 44], 90, graphRail(1))).toStrictEqual([{ colour: 0, d: 'M14 20L14 90' }]);

  const firstPage = layoutCommitGraph([
    { hash: 'child', parents: ['parent'] },
    { hash: 'parent', parents: ['root'] },
  ]);
  const extended = layoutCommitGraph([
    { hash: 'child', parents: ['parent'] },
    { hash: 'parent', parents: ['root'] },
    { hash: 'root', parents: [] },
  ]);
  expect(firstPage.vertices).toStrictEqual(extended.vertices.slice(0, 2));
  expect(firstPage.edges[firstPage.edges.length - 1].to.row).toBe(2);
  expect(extended.edges[extended.edges.length - 1].to.row).toBe(2);
  expectTruthy(!extended.edges.some((edge) => edge.to.row === 3), 'a complete root has no tail');
});

test('merge commits keep the primary lane for their first parent and open lanes for the rest', () => {
  const layout = layoutCommitGraph([
    { hash: 'octopus', parents: ['a', 'b', 'c'] },
    { hash: 'a', parents: ['root'] },
    { hash: 'b', parents: ['root'] },
    { hash: 'c', parents: ['root'] },
    { hash: 'root', parents: [] },
  ]);
  expect(layout.laneCount).toBe(3);
  expect(layout.vertices.map((vertex) => vertex.x)).toStrictEqual([0, 0, 1, 2, 0]);
  expect(new Set(layout.vertices.slice(0, 4).map((vertex) => vertex.colour)).size).toBe(3);
  expect(layout.vertices[4].colour, 'the shared root adopts the leftmost lane').toBe(0);

  const outgoing = layout.edges.filter((edge) => edge.from.row === 0 && edge.from.x === 0);
  expect(outgoing.length, 'one line leaves the octopus merge for each parent').toBe(3);
  for (const edge of layout.edges) {
    expect(edge.to.row).toBe(edge.from.row + 1);
    expectTruthy(edge.colour >= 0 && edge.colour < GRAPH_PALETTE_SIZE);
  }
});

test('graphRail tightens lanes for wide graphs and clips at the maximum', () => {
  expect(graphRail(1)).toStrictEqual({ laneGap: 16, offsetX: 14, width: 28, clipped: false });
  expect(graphRail(8)).toStrictEqual({ laneGap: 16, offsetX: 14, width: 140, clipped: false });
  expect(graphRail(9)).toStrictEqual({ laneGap: 12, offsetX: 14, width: 124, clipped: false });
  expect(graphRail(15)).toStrictEqual({ laneGap: 9, offsetX: 14, width: 154, clipped: false });
  const wide = graphRail(20);
  expect(wide.width).toBe(GRAPH_MAX_WIDTH);
  expect(wide.clipped).toBe(true);
  const extreme = graphRail(500);
  expect(extreme.width).toBe(GRAPH_MAX_WIDTH);
  expect(extreme.clipped).toBe(true);
});

test('diagonal transitions keep their curve near the row centres when a row is tall', () => {
  const layout = {
    laneCount: 2,
    vertices: [
      { x: 0, colour: 0 },
      { x: 1, colour: 1 },
    ],
    edges: [{ colour: 1, from: { x: 0, row: 0 }, to: { x: 1, row: 1 } }],
  };
  const paths = buildGraphPaths(layout, [20, 320], 360, graphRail(2));
  expect(paths).toStrictEqual([{ colour: 1, d: 'M14 20C14 38 30 302 30 320' }]);

  const tail = {
    laneCount: 1,
    vertices: [{ x: 0, colour: 0 }],
    edges: [{ colour: 0, from: { x: 0, row: 0 }, to: { x: 0, row: 1 } }],
  };
  expect(buildGraphPaths(tail, [20], 80, graphRail(1))).toStrictEqual([{ colour: 0, d: 'M14 20L14 80' }]);
});

test('generated DAGs keep every lane and edge structurally sound', () => {
  let seed = 0x2f6e2b1;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let round = 0; round < 24; round += 1) {
    const count = 12 + Math.floor(random() * 30);
    const commits: GraphCommit[] = [];
    for (let index = 0; index < count; index += 1) {
      const parents: number[] = [];
      const remaining = count - index - 1;
      if (remaining > 0) {
        if (random() < 0.9) parents.push(index + 1 + Math.floor(random() * remaining));
        if (random() < 0.28 && remaining > 1) {
          const extra = index + 1 + Math.floor(random() * remaining);
          if (!parents.includes(extra)) parents.push(extra);
        }
        if (random() < 0.12 && remaining > 2) {
          const extra = index + 1 + Math.floor(random() * remaining);
          if (!parents.includes(extra)) parents.push(extra);
        }
      }
      commits.push({ hash: `c${index}`, parents: parents.map((parent) => `c${parent}`) });
    }

    const layout = layoutCommitGraph(commits);
    expect(layout.vertices.length).toBe(count);
    expect(new Set(layout.vertices.map((vertex) => vertex.colour)).size <= GRAPH_PALETTE_SIZE).toBe(true);

    for (let row = 0; row < count; row += 1) {
      const vertex = layout.vertices[row];
      expectTruthy(vertex.x >= 0 && vertex.x < layout.laneCount);
      expectTruthy(vertex.colour >= 0 && vertex.colour < GRAPH_PALETTE_SIZE);

      const edges = layout.edges.filter((edge) => edge.from.row === row);
      const outgoing = edges.filter((edge) => edge.from.x === vertex.x);
      expect(outgoing.length, `row ${row} of round ${round} starts one line per parent`).toBe(
        commits[row].parents.length,
      );
      for (const edge of edges) expect(edge.to.row).toBe(row + 1);

      const hasChild = commits.some(
        (candidate, candidateRow) => candidateRow < row && candidate.parents.includes(commits[row].hash),
      );
      const incoming = layout.edges.filter((edge) => edge.to.row === row && edge.to.x === vertex.x);
      expect(incoming.length > 0, `row ${row} of round ${round} has a line from its children only`).toBe(hasChild);
    }

    for (const edge of layout.edges) {
      expectTruthy(edge.colour >= 0 && edge.colour < GRAPH_PALETTE_SIZE);
      expectTruthy(edge.from.x >= 0 && edge.from.x < layout.laneCount);
      expectTruthy(edge.to.x >= 0 && edge.to.x < layout.laneCount);
      expectTruthy(edge.to.row === edge.from.row + 1);
    }
    const tail = layout.edges.filter((edge) => edge.to.row === count);
    expectTruthy(tail.every((edge) => edge.from.row === count - 1));
    if (commits[count - 1].parents.length === 0) {
      expect(tail.filter((edge) => edge.from.x === layout.vertices[count - 1].x).length).toBe(0);
    }
  }
});
