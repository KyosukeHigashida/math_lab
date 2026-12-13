import test from "node:test";
import assert from "node:assert/strict";
import { SIZE, DEFAULT_THRESHOLD, adjacency, cascade, edgeToggle, examples, makeGraph, planStep } from "./model.js";

test("all three graphs are deterministic simple undirected networks on 64 nodes", () => {
  for (const kind of ["communities", "grid", "random"]) {
    const edges = makeGraph(kind);
    assert.deepEqual(edges, makeGraph(kind));
    assert(edges.every(([a, b]) => 0 <= a && a < b && b < SIZE));
    assert.equal(new Set(edges.map(edge => edge.join(":"))).size, edges.length);
    const graph = adjacency(SIZE, edges);
    for (const [a, neighbors] of graph.entries()) for (const b of neighbors) assert(graph[b].includes(a));
  }
  assert.notDeepEqual(makeGraph("random", { seed: 9221 }), makeGraph("random"));
});

test("one old wave lights a new node through equality; a new node affects only the next wave", () => {
  const graph = adjacency(4, [[0, 1], [1, 2]]);
  const initial = new Set([0]);
  const step = planStep(graph, initial, 0.5);
  assert.deepEqual(step.samples, [{ lit: 0, degree: 1 }, { lit: 1, degree: 2 }, { lit: 0, degree: 1 }, { lit: 0, degree: 0 }]);
  assert.deepEqual(step.newlyActive, [1]);
  assert.deepEqual(step.next, new Set([0, 1]));
  assert.deepEqual(initial, new Set([0]));
  assert.deepEqual(planStep(graph, step.next, 0.5).newlyActive, [2]);
  assert.deepEqual(cascade(graph, initial, 0.5), [initial, new Set([0, 1]), new Set([0, 1, 2])]);
  assert.deepEqual(cascade(graph, [3], 0.05), [new Set([3])]);
});

test("empty seeds stay dark and nonempty cascades are irreversible and terminate", () => {
  const graph = adjacency(SIZE, makeGraph("random"));
  for (const threshold of [0.05, 0.30, 0.65, 1]) {
    assert.deepEqual(cascade(graph, [], threshold), [new Set()]);
    const frames = cascade(graph, examples.random.spread, threshold);
    assert(frames.length <= SIZE);
    for (let round = 1; round < frames.length; round++) {
      assert(frames[round - 1].size < frames[round].size);
      for (const id of frames[round - 1]) assert(frames[round].has(id));
    }
    assert.equal(planStep(graph, frames.at(-1), threshold).newlyActive.length, 0);
  }
});

test("fixed equal-count examples give distinct stable sizes and the bridge changes the same onset", () => {
  for (const [kind, smallEnd] of [["communities", 16], ["grid", 12], ["random", 7]]) {
    const { spread, small } = examples[kind];
    assert.equal(spread.length, small.length);
    const graph = adjacency(SIZE, makeGraph(kind));
    assert.equal(cascade(graph, spread, DEFAULT_THRESHOLD).at(-1).size, 64);
    assert.equal(cascade(graph, small, DEFAULT_THRESHOLD).at(-1).size, smallEnd);
  }
  const separated = adjacency(SIZE, makeGraph("communities", { bridges: false }));
  assert.equal(cascade(separated, examples.communities.spread, DEFAULT_THRESHOLD).at(-1).size, 16);
});

test("edge editing toggles the same unordered pair and rejects a self-loop", () => {
  const edges = [[0, 1]];
  const added = edgeToggle(edges, 3, 1);
  assert.deepEqual(added, [[0, 1], [1, 3]]);
  assert.deepEqual(edgeToggle(added, 1, 3), edges);
  assert.equal(edgeToggle(edges, 1, 1), edges);
});

test("the equal-shape onsets produce the documented rounds and bridge fractions", () => {
  const { spread, small } = examples.communities;
  assert.deepEqual(small.map(id => id - 48), spread);
  const graph = adjacency(SIZE, makeGraph("communities"));
  const a = cascade(graph, spread, .30);
  const b = cascade(graph, small, .30);
  assert.deepEqual(a.map(frame => frame.size), [6, 11, 15, 18, 22, 28, 36, 42, 47, 52, 56, 60, 63, 64]);
  const local = [6, 12, 15, 16];
  assert.deepEqual(b.map(frame => frame.size), local);
  assert.deepEqual(planStep(graph, a[2], .30).samples[16], { lit: 1, degree: 3 });
  assert.deepEqual(planStep(graph, b[0], .30).samples[29], { lit: 1, degree: 4 });
  const separated = adjacency(SIZE, makeGraph("communities", { bridges: false }));
  for (const seeds of [spread, small]) assert.deepEqual(cascade(separated, seeds, .30).map(frame => frame.size), local);
});
