/**
 * Unit tests for the browser half's commit-graph layout.
 *
 * These pin the lane assignment, colouring, pagination tails, and SVG path
 * merging without needing a DOM. A deterministic random DAG checks structural
 * invariants across many branch and merge shapes.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  assert.equal(layout.laneCount, 1);
  assert.deepEqual(layout.vertices, [
    { x: 0, colour: 0 },
    { x: 0, colour: 0 },
    { x: 0, colour: 0 },
    { x: 0, colour: 0 },
  ]);
  assert.equal(layout.edges.length, 3);
  for (let row = 0; row < 3; row += 1) {
    assert.deepEqual(layout.edges[row], {
      colour: 0,
      from: { x: 0, row },
      to: { x: 0, row: row + 1 },
    });
  }

  const rail = graphRail(layout.laneCount);
  assert.deepEqual(rail, { laneGap: 16, offsetX: 14, width: 28, clipped: false });
  assert.deepEqual(buildGraphPaths(layout, [20, 44, 68, 92], 120, rail), [{ colour: 0, d: 'M14 20L14 92' }]);
  assert.deepEqual(layoutCommitGraph([]), { laneCount: 0, vertices: [], edges: [] });
});

test('a branch and merge use separate lanes and converge at the shared root', () => {
  const layout = layoutCommitGraph(MERGE);
  assert.equal(layout.laneCount, 2);
  assert.deepEqual(
    layout.vertices.map((vertex) => vertex.x),
    [0, 0, 0, 1, 0],
  );
  assert.deepEqual(
    layout.vertices.map((vertex) => vertex.colour),
    [0, 0, 0, 1, 0],
  );
  assert.deepEqual(layout.edges, [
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
  assert.deepEqual(rail, { laneGap: 16, offsetX: 14, width: 44, clipped: false });
  const paths = buildGraphPaths(layout, [20, 44, 68, 92, 116], 140, rail);
  assert.equal(paths.length, 4, 'two vertical runs and two diagonal transitions');
  assert.deepEqual(
    paths.filter((path) => path.colour === 0).map((path) => path.d),
    ['M14 20L14 116'],
    'the primary lane is one unbroken vertical path',
  );
  assert.deepEqual(
    paths.filter((path) => path.colour === 1).map((path) => path.d),
    ['M14 20C14 38 30 26 30 44', 'M30 92C30 110 14 98 14 116', 'M30 44L30 92'],
    'the branch curves out of the merge and back into the shared root',
  );
});

test('disjoint histories close a lane at their root without drawing a connector', () => {
  const layout = layoutCommitGraph([
    { hash: 'a', parents: ['b'] },
    { hash: 'b', parents: [] },
    { hash: 'c', parents: ['d'] },
    { hash: 'd', parents: [] },
  ]);
  assert.equal(layout.laneCount, 1);
  assert.deepEqual(
    layout.vertices.map((vertex) => vertex.x),
    [0, 0, 0, 0],
  );
  assert.deepEqual(layout.edges, [
    { colour: 0, from: { x: 0, row: 0 }, to: { x: 0, row: 1 } },
    { colour: 0, from: { x: 0, row: 2 }, to: { x: 0, row: 3 } },
  ]);
  assert.deepEqual(buildGraphPaths(layout, [20, 44, 68, 92], 120, graphRail(1)), [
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
  assert.equal(layout.laneCount, 2);
  assert.deepEqual(
    layout.vertices.map((vertex) => vertex.x),
    [0, 1, 0, 1],
  );
  assert.deepEqual(
    layout.vertices.map((vertex) => vertex.colour),
    [0, 1, 0, 1],
  );
  assert.deepEqual(layout.edges, [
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
  assert.equal(page.laneCount, 1);
  assert.deepEqual(page.edges[page.edges.length - 1], {
    colour: 0,
    from: { x: 0, row: 1 },
    to: { x: 0, row: 2 },
  });
  assert.deepEqual(buildGraphPaths(page, [20, 44], 90, graphRail(1)), [{ colour: 0, d: 'M14 20L14 90' }]);

  const firstPage = layoutCommitGraph([
    { hash: 'child', parents: ['parent'] },
    { hash: 'parent', parents: ['root'] },
  ]);
  const extended = layoutCommitGraph([
    { hash: 'child', parents: ['parent'] },
    { hash: 'parent', parents: ['root'] },
    { hash: 'root', parents: [] },
  ]);
  assert.deepEqual(firstPage.vertices, extended.vertices.slice(0, 2));
  assert.equal(firstPage.edges[firstPage.edges.length - 1].to.row, 2);
  assert.equal(extended.edges[extended.edges.length - 1].to.row, 2);
  assert.ok(!extended.edges.some((edge) => edge.to.row === 3), 'a complete root has no tail');
});

test('merge commits keep the primary lane for their first parent and open lanes for the rest', () => {
  const layout = layoutCommitGraph([
    { hash: 'octopus', parents: ['a', 'b', 'c'] },
    { hash: 'a', parents: ['root'] },
    { hash: 'b', parents: ['root'] },
    { hash: 'c', parents: ['root'] },
    { hash: 'root', parents: [] },
  ]);
  assert.equal(layout.laneCount, 3);
  assert.deepEqual(
    layout.vertices.map((vertex) => vertex.x),
    [0, 0, 1, 2, 0],
  );
  assert.equal(new Set(layout.vertices.slice(0, 4).map((vertex) => vertex.colour)).size, 3);
  assert.equal(layout.vertices[4].colour, 0, 'the shared root adopts the leftmost lane');

  const outgoing = layout.edges.filter((edge) => edge.from.row === 0 && edge.from.x === 0);
  assert.equal(outgoing.length, 3, 'one line leaves the octopus merge for each parent');
  for (const edge of layout.edges) {
    assert.equal(edge.to.row, edge.from.row + 1);
    assert.ok(edge.colour >= 0 && edge.colour < GRAPH_PALETTE_SIZE);
  }
});

test('graphRail tightens lanes for wide graphs and clips at the maximum', () => {
  assert.deepEqual(graphRail(1), { laneGap: 16, offsetX: 14, width: 28, clipped: false });
  assert.deepEqual(graphRail(8), { laneGap: 16, offsetX: 14, width: 140, clipped: false });
  assert.deepEqual(graphRail(9), { laneGap: 12, offsetX: 14, width: 124, clipped: false });
  assert.deepEqual(graphRail(15), { laneGap: 9, offsetX: 14, width: 154, clipped: false });
  const wide = graphRail(20);
  assert.equal(wide.width, GRAPH_MAX_WIDTH);
  assert.equal(wide.clipped, true);
  const extreme = graphRail(500);
  assert.equal(extreme.width, GRAPH_MAX_WIDTH);
  assert.equal(extreme.clipped, true);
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
  assert.deepEqual(paths, [{ colour: 1, d: 'M14 20C14 38 30 302 30 320' }]);

  const tail = {
    laneCount: 1,
    vertices: [{ x: 0, colour: 0 }],
    edges: [{ colour: 0, from: { x: 0, row: 0 }, to: { x: 0, row: 1 } }],
  };
  assert.deepEqual(buildGraphPaths(tail, [20], 80, graphRail(1)), [{ colour: 0, d: 'M14 20L14 80' }]);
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
    assert.equal(layout.vertices.length, count);
    assert.equal(new Set(layout.vertices.map((vertex) => vertex.colour)).size <= GRAPH_PALETTE_SIZE, true);

    for (let row = 0; row < count; row += 1) {
      const vertex = layout.vertices[row];
      assert.ok(vertex.x >= 0 && vertex.x < layout.laneCount);
      assert.ok(vertex.colour >= 0 && vertex.colour < GRAPH_PALETTE_SIZE);

      const edges = layout.edges.filter((edge) => edge.from.row === row);
      const outgoing = edges.filter((edge) => edge.from.x === vertex.x);
      assert.equal(
        outgoing.length,
        commits[row].parents.length,
        `row ${row} of round ${round} starts one line per parent`,
      );
      for (const edge of edges) assert.equal(edge.to.row, row + 1);

      const hasChild = commits.some(
        (candidate, candidateRow) => candidateRow < row && candidate.parents.includes(commits[row].hash),
      );
      const incoming = layout.edges.filter((edge) => edge.to.row === row && edge.to.x === vertex.x);
      assert.equal(incoming.length > 0, hasChild, `row ${row} of round ${round} has a line from its children only`);
    }

    for (const edge of layout.edges) {
      assert.ok(edge.colour >= 0 && edge.colour < GRAPH_PALETTE_SIZE);
      assert.ok(edge.from.x >= 0 && edge.from.x < layout.laneCount);
      assert.ok(edge.to.x >= 0 && edge.to.x < layout.laneCount);
      assert.ok(edge.to.row === edge.from.row + 1);
    }
    const tail = layout.edges.filter((edge) => edge.to.row === count);
    assert.ok(tail.every((edge) => edge.from.row === count - 1));
    if (commits[count - 1].parents.length === 0) {
      assert.equal(tail.filter((edge) => edge.from.x === layout.vertices[count - 1].x).length, 0);
    }
  }
});
