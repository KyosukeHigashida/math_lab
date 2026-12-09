import assert from "node:assert/strict";
import test from "node:test";
import { arrowSource, examples, goal, inversionChanges, inversions, neighbors, reading, readingTrace, slide } from "./model.js";

test("隣接するタイルだけが動き、行の左右はつながらない", () => {
  for (const [blank, expected] of [[0, [1, 3]], [2, [1, 5]], [4, [1, 3, 5, 7]], [8, [5, 7]]]) {
    assert.deepEqual(neighbors(blank), expected);
  }
  assert.equal(arrowSource(2, "ArrowRight"), null);
  assert.equal(arrowSource(3, "ArrowLeft"), null);
  assert.equal(arrowSource(4, "ArrowDown"), 7);
  assert.equal(slide(examples[0], 0), null);
  assert.equal(slide(examples[0], 4), null);
});

test("二枚の交換で偶奇が反転し、縦手の反転対が追跡できる", () => {
  const [even, odd] = examples;
  assert.deepEqual(reading(even), [1, 2, 3, 4, 6, 7, 5, 8]);
  assert.deepEqual(inversions(even), [65, 75]);
  assert.deepEqual(inversions(odd), [65, 85, 87]);
  const up = slide(even, 7);
  assert.deepEqual(inversionChanges(even, up), {added: [], removed: [65, 75]});
  assert.deepEqual(inversionChanges(up, even), {added: [65, 75], removed: []});
  assert.deepEqual(inversionChanges(even, slide(even, 3)), {added: [], removed: []});
  assert.deepEqual(inversionChanges(even, slide(even, 1)), {added: [32, 42], removed: []});
  assert.deepEqual(slide(up, 4), even);
  assert.deepEqual(slide(up, 8), goal);
  const mixed = slide([1, 2, 3, 6, 0, 4, 8, 5, 7], 7);
  assert.deepEqual(inversionChanges([1, 2, 3, 6, 0, 4, 8, 5, 7], mixed), {added: [54], removed: [85]});
});

test("空白を右下に戻す四つの手順は、それぞれ三位置の循環", () => {
  for (const [path, affected] of [
    [[5, 4, 7, 8], [5, 6, 8]],
    [[7, 4, 3, 6, 7, 8], [4, 5, 7]],
    [[5, 2, 1, 4, 5, 8], [2, 3, 5]],
    [[7, 4, 1, 0, 3, 4, 7, 8], [1, 2, 4]],
  ]) {
    const after = path.reduce((board, source) => slide(board, source), goal);
    const locations = goal.filter((tile, index) => after[index] !== tile);
    assert.equal(after[8], 0);
    assert.deepEqual(locations, affected);
    assert(affected.every(position => affected.includes(after[position - 1])));
  }
});

test("標準目標から到達できる全配置は偶置換181440個にちょうど一致する", () => {
  const seen = new Set([goal.join("")]), queue = [goal];
  for (let head = 0; head < queue.length; head++) {
    const board = queue[head];
    assert.equal(inversions(board).length % 2, 0);
    const blank = board.indexOf(0);
    for (const source of neighbors(blank)) {
      const after = slide(board, source), id = after.join("");
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(after);
      }
    }
  }
  assert.equal(seen.size, 181440);
  assert(seen.has(examples[0].join("")));
  assert(!seen.has(examples[1].join("")));
});


test("合法な一手だけを、実際の読み順の隣接交換へ分解する", () => {
  const trace = readingTrace(examples[0], 7);
  assert.deepEqual(trace.start, [1, 2, 3, 4, 6, 7, 5, 8]);
  assert.deepEqual(trace.exchanges, [
    { withTile: 7, order: [1, 2, 3, 4, 6, 5, 7, 8], changes: { added: [], removed: [75] } },
    { withTile: 6, order: [1, 2, 3, 4, 5, 6, 7, 8], changes: { added: [], removed: [65] } },
  ]);
  const mixed = readingTrace([1, 3, 6, 4, 0, 2, 7, 5, 8], 7);
  assert.deepEqual(mixed.exchanges.map(step => step.changes), [
    { added: [], removed: [75] }, { added: [52], removed: [] },
  ]);
  assert.deepEqual(readingTrace(examples[0], 3).exchanges, []);
  assert.equal(readingTrace(examples[0], 0), null);
});

test("確認用の全配置で横手は0回、縦手は2回の交換になり一回ずつ偶奇が反転する", () => {
  const checked = new Set();
  function verify(board, depth) {
    if (!depth || checked.has(board.join(""))) return;
    checked.add(board.join(""));
    const blank = board.indexOf(0);
    for (const source of neighbors(blank)) {
      const trace = readingTrace(board, source);
      assert.equal(trace.exchanges.length, Math.abs(source - blank) === 3 ? 2 : 0);
      let previous = trace.start;
      for (const step of trace.exchanges) {
        const first = previous.indexOf(trace.tile), second = previous.indexOf(step.withTile);
        assert.equal(Math.abs(first - second), 1);
        assert.equal(Math.abs(inversions(previous).length - inversions(step.order).length), 1);
        previous = step.order;
      }
      assert.deepEqual(previous, reading(trace.next));
      verify(trace.next, depth - 1);
    }
  }
  for (const board of examples) verify(board, 8);
  assert(checked.size > 100);
});

import { blankRow, exchange, invariant, opening, standardGoal, stateCount, stateId, world } from './model.js';
import { localGraph, twoCycles, walkSource } from './media/explore.js';
import { distances, lockSteps, solve } from './media/solve.js';

function independentNeighbors(board, width) {
  const blank = board.indexOf(0);
  return board.flatMap((tile, cell) => {
    const distance = Math.abs(Math.floor(cell / width) - Math.floor(blank / width)) + Math.abs(cell % width - blank % width);
    if (distance !== 1) return [];
    return [{ source: cell, board: board.map((value, i) => i === blank ? tile : i === cell ? 0 : value) }];
  });
}
const seed = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('2–6: every legal step and inverse preserve the right invariant, including the blank row', () => {
  const factorials = [24n, 362880n, 20922789888000n, 15511210043330985984000000n, 371993326789901217467999448150835200000000n];
  for (let n = 2; n <= 6; n++) {
    assert.equal(stateCount(n), factorials[n - 2]);
    const goal = standardGoal(n);
    assert.equal(invariant(goal), n % 2 ? 0 : 1);
    for (const [index, board] of opening(n, 39, seed(n)).entries()) {
      assert.equal(world(board), index === 0 ? 'A' : 'B');
      assert.equal(invariant(exchange(board, 1, 2)), 1 - invariant(board));
      assert.equal(exchange(board, 0, 2), null);
      for (const [source, tile] of board.entries()) {
        const expected = independentNeighbors(board, n).find(move => move.source === source);
        assert.deepEqual(slide(board, source), expected?.board ?? null);
        if (!expected) continue;
        const trace = readingTrace(board, source), blank = board.indexOf(0);
        const vertical = Math.abs(source - blank) === n;
        assert.equal(trace.exchanges.length, vertical ? n - 1 : 0, String(tile));
        assert.deepEqual(slide(trace.next, blank), board);
        assert.equal(invariant(trace.next), invariant(board));
        if (vertical && n % 2 === 0) {
          assert.notEqual(blankRow(trace.next) % 2, blankRow(board) % 2);
          assert.notEqual(inversions(trace.next).length % 2, inversions(board).length % 2);
        }
      }
    }
  }
});

test('2×2: all permutations appear exactly once in two cycles with precisely their legal edges', () => {
  const cycles = twoCycles();
  const all = new Set();
  for (const [index, graph] of cycles.entries()) {
    assert.equal(graph.nodes.size, 12);
    assert.equal(graph.edges.size, 12);
    const keys = [...graph.nodes.keys()];
    let board = graph.nodes.get(keys[0]).board;
    let previous = -1;
    const seen = new Set();
    for (let step = 0; step < 12; step++) {
      seen.add(stateId(board));
      const source = walkSource(board, previous, () => 0);
      previous = board.indexOf(0);
      board = slide(board, source);
    }
    assert.equal(stateId(board), keys[0]);
    assert.equal(seen.size, 12);
    for (const [key, node] of graph.nodes) {
      assert(!all.has(key));
      all.add(key);
      assert.equal(world(node.board), index === 0 ? 'A' : 'B');
      const exact = independentNeighbors(node.board, 2).map(move => stateId(move.board)).sort();
      assert.deepEqual([...graph.edges.values()].filter(edge => edge.includes(key))
        .map(edge => edge.find(other => other !== key)).sort(), exact);
    }
  }
  assert.equal(all.size, 24);
});

test('all sizes: independently enumerate the induced two-hop graph at every blank cell', () => {
  for (let n = 2; n <= 6; n++) for (let blank = 0; blank < n ** 2; blank++) {
    const board = standardGoal(n);
    [board[blank], board[n ** 2 - 1]] = [board[n ** 2 - 1], board[blank]];
    const found = localGraph(board);
    const index = new Map([[stateId(board), board]]);
    for (const next of independentNeighbors(board, n)) {
      index.set(stateId(next.board), next.board);
      for (const step of independentNeighbors(next.board, n)) index.set(stateId(step.board), step.board);
    }
    assert.deepEqual(new Set(found.nodes.keys()), new Set(index.keys()));
    assert(found.nodes.size <= 17);
    const edgeSet = new Set([...found.edges.values()].map(edge => edge.toSorted().join(':')));
    const expected = new Set();
    for (const [key, state] of index) {
      assert.deepEqual(found.nodes.get(key).board, state);
      for (const move of independentNeighbors(state, n)) {
        const other = stateId(move.board);
        if (index.has(other)) expected.add([key, other].sort().join(':'));
      }
    }
    assert.deepEqual(edgeSet, expected);
    assert.equal(found.edges.size, expected.size);
  }
});

test('3×3 BFS reaches 181440 positions and guarantees a 31-move optimum', () => {
  const { nextSource, layers } = distances(3);
  assert.equal(nextSource.size, 181440);
  assert.equal(layers.reduce((a, b) => a + b), 181440);
  assert.equal(layers.length - 1, 31);
  assert.equal(layers[31], 2);
  const hardest = [8, 6, 7, 2, 5, 4, 3, 0, 1];
  const path = solve(hardest);
  assert.equal(path.length, 31);
  assert.deepEqual(path.reduce(slide, hardest), goal);
});

test('the constructive solver handles positions obtained by arbitrary transpositions', () => {
  for (let width = 4; width <= 6; width++) {
    const random = seed(width);
    for (let i = 0; i < 30; i++) {
      let [board] = opening(width, 64, random);
      for (let j = 0; j < 7; j++) {
        const a = 1 + Math.floor(random() * (width ** 2 - 1));
        let b = 1 + Math.floor(random() * (width ** 2 - 1));
        if (a === b) b = 1 + b % (width ** 2 - 1);
        board = exchange(board, a, b);
      }
      assert.equal(solve(board), null);
      board = exchange(board, 1, 2);
      const route = solve(board);
      assert(route.length > 0 && route.length < 1500);
      assert.deepEqual(route.reduce((state, source) => {
        const next = independentNeighbors(state, width).find(move => move.source === source);
        assert(next);
        return next.board;
      }, board), standardGoal(width));
    }
  }
});

test('the abstract placement subproblems cover every possible unlocked arrangement', () => {
  for (let n = 4; n <= 6; n++) {
    const free = new Set(standardGoal(n).keys());
    for (const [a, b] of lockSteps(n)) {
      const key = (z, x, y) => [z, x, y].join('.');
      const queue = [...free].filter(z => z !== a && z !== b).map(z => [z, a, b]);
      const visited = new Set(queue.map(triple => key(...triple)));
      for (const [blank, first, second] of queue) for (const next of neighbors(blank, n)) {
        if (!free.has(next)) continue;
        const state = [next, first === next ? blank : first, second === next ? blank : second];
        const id = key(...state);
        if (!visited.has(id)) { visited.add(id); queue.push(state); }
      }
      assert.equal(visited.size, free.size * (free.size - 1) * (b === undefined ? 1 : free.size - 2));
      free.delete(a);
      free.delete(b);
    }
  }
});
