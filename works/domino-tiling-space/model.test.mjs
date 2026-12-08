import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacent, edges, enumerate, flip, flipGraph, key, place, shortestFlipPath, sizes, twoRowPattern } from './model.js';

test('全列挙を独立した完全マッチングの抽出と照合する', () => {
  for (const [rows, columns] of [[1, 4], [4, 1], [2, 2], ...sizes]) {
    const expected = new Set(), possible = edges(rows, columns);
    const count = rows * columns / 2;
    function choose(from, selected, used) {
      if (selected.length === count) { expected.add(key(selected)); return; }
      for (let index = from; index < possible.length; index++) {
        const [a, b] = possible[index];
        const mask = 2 ** a + 2 ** b;
        if (!(used & mask)) choose(index + 1, [...selected, [a, b]], used | mask);
      }
    }
    choose(0, [], 0);
    const actual = enumerate(rows, columns);
    assert.equal(actual.length, expected.size);
    assert.deepEqual(new Set(actual.map(key)), expected);
    for (const arrangement of actual) {
      assert.equal(new Set(arrangement.flat()).size, rows * columns);
      assert(arrangement.every(([a, b]) => adjacent(a, b, rows, columns)));
    }
  }
  assert.deepEqual([[2,2], ...sizes].map(([r,c]) => enumerate(r,c).length), [2,5,11,36]);
});

test('全タイリングの合法フリップは可逆で、2×2以外のタイルを保存する', () => {
  for (const [rows, columns] of sizes) {
    const all = enumerate(rows, columns);
    const index = new Set(all.map(key));
    let transitions = 0;
    for (const source of all) for (let corner = 0; corner < rows * columns; corner++) {
      const next = flip(source, corner, rows, columns);
      if (!next) continue;
      transitions++;
      assert(index.has(key(next)));
      assert.notEqual(key(source), key(next));
      assert.equal(key(flip(next, corner, rows, columns)), key(source));
      const square = new Set([corner, corner + 1, corner + columns, corner + columns + 1]);
      assert.deepEqual(next.filter(pair => pair.every(cell => !square.has(cell))),
        source.filter(pair => pair.every(cell => !square.has(cell))));
    }
    assert(transitions > 0);
  }
});

test('重なり、境界横断、斜め、未完成の2×2は拒む', () => {
  const partial = place([], 0, 1, 3, 4);
  assert.deepEqual(partial, [[0, 1]]);
  assert.equal(place(partial, 1, 5, 3, 4), null);
  assert.equal(place(partial, 3, 4, 3, 4), null);
  assert.equal(place(partial, 0, 5, 3, 4), null);
  assert.equal(flip(partial, 0, 3, 4), null);
  assert.equal(flip(partial, 3, 3, 4), null);
});

test('2×4のグラフは正確に5辺。中央横二枚の配置は行き止まり', () => {
  const boards = enumerate(2, 4);
  const patterns = boards.map(tiles => twoRowPattern(tiles, 4));
  const graph = flipGraph(2, 4, boards);
  const actual = graph.flatMap((moves, start) => moves.filter(move => move.to > start)
    .map(move => [patterns[start], patterns[move.to]].sort().join('-')));
  const expected = [
    ['VVVV', 'HHVV'], ['VVVV', 'VHHV'], ['VVVV', 'VVHH'],
    ['HHVV', 'HHHH'], ['VVHH', 'HHHH'],
  ].map(pair => pair.sort().join('-'));
  assert.deepEqual(actual.sort(), expected.sort());
  const spur = patterns.indexOf('VHHV'), opposite = patterns.indexOf('HHHH');
  assert.equal(graph[spur].length, 1);
  assert.equal(shortestFlipPath(graph, spur, opposite).length - 1, 3);
  assert.equal(shortestFlipPath(graph, opposite, spur).length - 1, 3);
  assert.equal(shortestFlipPath(graph, spur, spur).length - 1, 0);
  assert.equal(shortestFlipPath(graph, spur, -1), null);
});

test('すべての辺とフリップの位置を双方向に、全頂点対の最短路を独立な距離表と照合', () => {
  for (const [rows, columns] of sizes) {
    const boards = enumerate(rows, columns);
    const graph = flipGraph(rows, columns, boards);
    const distances = graph.map((moves, start) => graph.map((_, goal) =>
      goal === start ? 0 : moves.some(move => move.to === goal) ? 1 : Infinity));
    for (let mid = 0; mid < graph.length; mid++) {
      for (let start = 0; start < graph.length; start++) {
        for (let goal = 0; goal < graph.length; goal++) {
          distances[start][goal] = Math.min(distances[start][goal], distances[start][mid] + distances[mid][goal]);
        }
      }
    }
    for (const [start, moves] of graph.entries()) {
      const expected = Array.from({ length: rows * columns }, (_, corner) => [corner, flip(boards[start], corner, rows, columns)])
        .filter(([, next]) => next)
        .map(([corner, next]) => ({ to: boards.findIndex(tiles => key(tiles) === key(next)), corner }));
      assert.deepEqual(moves, expected);
      for (const { to, corner } of moves) assert(graph[to].some(move => move.to === start && move.corner === corner));
      for (const [goal, distance] of distances[start].entries()) {
        const path = shortestFlipPath(graph, start, goal);
        assert.equal(path[0], start);
        assert.equal(path.at(-1), goal);
        assert.equal(path.length - 1, distance);
        assert(path.slice(1).every((vertex, index) => graph[path[index]].some(move => move.to === vertex)));
      }
    }
  }
});
